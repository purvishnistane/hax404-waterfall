// The Waterfall: a scrolling spectrum display with a message hidden in the noise.
// Pure canvas 2D. The message is drawn once to an offscreen canvas, turned into a 0..1 mask, and
// composited over scrolling noise at a strength set by the visitor's Gain and Bandwidth.

import { mulberry32 } from './hash.js';

export const W = 480;
export const H = 270;
const FONT = 'ui-monospace, Menlo, Consolas, "Liberation Mono", "Noto Sans Devanagari", "Nirmala UI", sans-serif';

// luminance 0..1 -> RGB: cabinet black -> dim phosphor -> bright phosphor -> bone
const STOPS = [
  [0, [18, 9, 12]],
  [0.45, [61, 107, 50]],
  [0.8, [157, 255, 122]],
  [1, [241, 230, 214]],
];
const LUT = new Uint8ClampedArray(256 * 3);
for (let i = 0; i < 256; i++) {
  const l = i / 255;
  let k = 0;
  while (k < STOPS.length - 2 && l > STOPS[k + 1][0]) k++;
  const [l0, c0] = STOPS[k];
  const [l1, c1] = STOPS[k + 1];
  const f = Math.min(1, Math.max(0, (l - l0) / (l1 - l0)));
  for (let c = 0; c < 3; c++) LUT[i * 3 + c] = c0[c] + (c1[c] - c0[c]) * f;
}

/** Break text into lines no wider than maxW (by words; very long words by characters). */
function wrap(ctx, text, maxW) {
  const out = [];
  let line = '';
  for (const word of text.split(' ')) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width <= maxW) {
      line = trial;
      continue;
    }
    if (line) out.push(line);
    line = '';
    let chunk = '';
    for (const ch of word) {
      if (ctx.measureText(chunk + ch).width > maxW) (out.push(chunk), (chunk = ch));
      else chunk += ch;
    }
    line = chunk;
  }
  if (line) out.push(line);
  return out;
}

export function createWaterfall(canvas, seed, bloomCanvas) {
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  let bctx = null;
  if (bloomCanvas) {
    bloomCanvas.width = W;
    bloomCanvas.height = H;
    bctx = bloomCanvas.getContext('2d');
  }
  let sweepY = -1; // one-time scan-line flare when the message locks in
  const img = ctx.createImageData(W, H);
  const noise = new Float32Array(W * H);
  const mask = new Float32Array(W * H);
  const blurred = new Float32Array(W * H);
  const tmp = new Float32Array(W * H);
  const off = document.createElement('canvas');
  off.width = W;
  off.height = H;
  const octx = off.getContext('2d', { willReadFrequently: true });

  // a few narrow carriers that drift slowly sideways, like real signals on a waterfall
  const carrierRng = mulberry32(seed ^ 0xc0ffee);
  const carriers = Array.from({ length: 7 }, () => ({ x: carrierRng() * W, w: 1 + carrierRng() * 1.6, p: carrierRng() * 6.28, a: 0.18 + carrierRng() * 0.22 }));
  let t = 0;
  let hotspot = { x: 0, y: 0, w: 0, h: 0 };
  let blurR = -1;
  let state = { gain: 0.5, strength: 0, radius: 0 };

  function newRow(y) {
    const base = y * W;
    for (let x = 0; x < W; x++) noise[base + x] = Math.random();
    for (const c of carriers) {
      const cx = c.x + Math.sin(t * 0.05 + c.p) * 6; // slow carrier drift
      for (let x = Math.max(0, Math.floor(cx - 4)); x < Math.min(W, cx + 5); x++) {
        noise[base + x] += c.a * Math.exp(-(((x - cx) / c.w) ** 2));
      }
    }
  }
  for (let y = H - 1; y >= 0; y--) (t++, newRow(y));

  /** Lay the message out and bake it into `mask`. Returns nothing; sets hotspot. */
  function setMessage(msg) {
    octx.clearRect(0, 0, W, H);
    octx.fillStyle = '#fff';
    octx.textAlign = 'center';
    octx.textBaseline = 'top';
    const maxW = W - 40;
    const items = [{ text: msg.head, size: 20, gap: 14 }];
    for (const line of msg.body) {
      octx.font = `700 30px ${FONT}`;
      for (const part of wrap(octx, line, maxW)) items.push({ text: part, size: 30, gap: 6 });
    }
    octx.font = `700 20px ${FONT}`;
    for (const part of wrap(octx, msg.close, maxW)) items.push({ text: part, size: 20, gap: 14 });
    items.push({ text: msg.final, size: 54, gap: 0, final: true });
    const total = items.reduce((s, it) => s + it.size * 1.2 + it.gap, 0);
    let y = Math.max(26, (H - total) / 2);
    for (const it of items) {
      octx.font = `700 ${it.size}px ${FONT}`;
      octx.fillText(it.text, W / 2, y);
      if (it.final) {
        const w = octx.measureText(it.text).width;
        hotspot = { x: (W - w) / 2 - 12, y: y - 6, w: w + 24, h: it.size * 1.2 + 12 };
      }
      y += it.size * 1.2 + it.gap;
    }
    const d = octx.getImageData(0, 0, W, H).data;
    for (let i = 0; i < W * H; i++) mask[i] = d[i * 4 + 3] / 255;
    blurR = -1; // force re-blur
    applyBlur(state.radius);
  }

  /** Separable box blur of the mask: an out-of-focus message when Bandwidth is off. */
  function applyBlur(r) {
    if (r === blurR) return;
    blurR = r;
    if (r === 0) {
      blurred.set(mask);
      return;
    }
    const n = 2 * r + 1;
    for (let y = 0; y < H; y++) {
      let sum = 0;
      const row = y * W;
      for (let x = -r; x <= r; x++) sum += mask[row + Math.min(W - 1, Math.max(0, x))];
      for (let x = 0; x < W; x++) {
        tmp[row + x] = sum / n;
        sum += mask[row + Math.min(W - 1, x + r + 1)] - mask[row + Math.max(0, x - r)];
      }
    }
    for (let x = 0; x < W; x++) {
      let sum = 0;
      for (let y = -r; y <= r; y++) sum += tmp[Math.min(H - 1, Math.max(0, y)) * W + x];
      for (let y = 0; y < H; y++) {
        blurred[y * W + x] = sum / n;
        sum += tmp[Math.min(H - 1, y + r + 1) * W + x] - tmp[Math.max(0, y - r) * W + x];
      }
    }
  }

  function draw() {
    const noiseAmp = 0.3 + 0.7 * state.gain;
    // a faint ghost of the message is always there: something is hiding in this noise
    const strength = Math.max(state.strength, 0.11);
    const d = img.data;
    for (let i = 0, p = 0; i < W * H; i++, p += 4) {
      let l = 0.04 + 0.4 * Math.min(1, noise[i] * noiseAmp);
      l += blurred[i] * strength * (0.92 - l * 0.4);
      if (sweepY >= 0) {
        const dy = Math.abs(((i / W) | 0) - sweepY);
        if (dy < 14) l += (0.3 + 0.5 * blurred[i]) * (1 - dy / 14);
      }
      const k = Math.min(255, (l * 255) | 0) * 3;
      d[p] = LUT[k];
      d[p + 1] = LUT[k + 1];
      d[p + 2] = LUT[k + 2];
      d[p + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    if (bctx) bctx.drawImage(canvas, 0, 0);
  }

  return {
    setMessage,
    /** y in canvas rows, or -1 to switch the flare off */
    setSweep(y) {
      sweepY = y;
      draw();
    },
    /** gain 0..1, strength 0..1 (message visibility), radius 0..8 (blur px) */
    set(next) {
      state = next;
      applyBlur(next.radius);
      draw();
    },
    /** Scroll one row (time moves down the display). */
    tick() {
      noise.copyWithin(W, 0, W * (H - 1));
      t++;
      newRow(0);
      draw();
    },
    /** Is canvas-space point (0..1 fractions) on the HOME lettering? */
    hits(fx, fy) {
      const x = fx * W;
      const y = fy * H;
      return x >= hotspot.x && x <= hotspot.x + hotspot.w && y >= hotspot.y && y <= hotspot.y + hotspot.h;
    },
  };
}
