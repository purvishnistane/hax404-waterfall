// The Waterfall: wiring. Reads the missing URL, derives where its message comes into focus,
// and lets the visitor find that setting. Path text only ever reaches the DOM via textContent
// or canvas fillText.

import { cyrb53, normalizePath } from './hash.js';
import { rankRoutes } from './fuzzy.js';
import { LANGS, STRINGS, pickLang } from './i18n.js';
import { buildMessage, targetsFor } from './message.js';
import { createWaterfall, H } from './waterfall.js';
import { createAudio } from './audio.js';

const $ = (id) => document.getElementById(id);
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const round2 = (n) => Math.round(n * 100) / 100;

document.documentElement.classList.remove('no-js');

// ---------- the broken URL -> where its message lives ----------
const slug = normalizePath(location.pathname);
const seed = cyrb53(slug) % 4294967296;
const target = targetsFor(seed);
// start on the far side of both dials so the first thing you see is noise
const start = { gain: target.gain > 0.5 ? 0.05 : 0.95, bandwidth: target.bandwidth > 0.5 ? 0.05 : 0.95 };
const mql = window.matchMedia('(prefers-reduced-motion: reduce)');

const state = {
  lang: pickLang(),
  gain: start.gain,
  bw: start.bandwidth,
  plain: '',
  bucket: -1,
  frozen: mql.matches, // reduced motion starts with a still frame; the visitor can resume
};

const audio = createAudio();
const ui = {
  receiver: $('receiver'),
  scope: $('scope'),
  canvas: $('wf'),
  sr: $('sr'),
  stateLabel: $('state'),
  bar: $('bar'),
  gain: $('gain'),
  bw: $('bw'),
  gainOut: $('gain-out'),
  bwOut: $('bw-out'),
  freeze: $('freeze'),
  detune: $('detune'),
  skip: $('skip'),
  sound: $('sound'),
  cta: $('home'),
  langs: $('langs'),
};
const wf = createWaterfall(ui.canvas, seed, $('bloom'));
const t = (key) => STRINGS[state.lang][key] ?? STRINGS.en[key];

// ---------- how well is it in focus? ----------
function analyse() {
  if (state.gain >= 0.995 && state.bw <= 0.005) return { q: 1, locked: true, secret: true, radius: 0, strength: 1 };
  const dg = state.gain - target.gain;
  const db = Math.abs(state.bw - target.bandwidth);
  const vg = Math.exp(-((dg / 0.16) ** 2)); // message strength vs gain: a narrow peak
  if (vg > 0.9 && db < 0.06) return { q: 1, locked: true, secret: false, radius: 0, strength: 1 };
  const radius = Math.round(clamp(db / 0.5, 0, 1) * 8); // bandwidth off -> smeared horizontally
  const q = clamp(vg * (1 - db / 0.35), 0, 1);
  return { q, locked: false, secret: false, radius, strength: vg };
}

// ---------- rendering ----------
let announceTimer = 0;
let wasLocked = false;

/** One bright scan line sweeps down the display when the message comes into focus. */
function flare() {
  if (mql.matches) return; // reduced motion: no flare
  const t0 = performance.now();
  const step = (now) => {
    const p = (now - t0) / 1100;
    if (p >= 1) return wf.setSweep(-1);
    wf.setSweep(p * (H + 28) - 14);
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function render() {
  const a = analyse();
  const msg = buildMessage(slug, state.lang, seed, a.secret);
  if (msg.plain !== state.plain) {
    state.plain = msg.plain;
    wf.setMessage(msg);
  }
  wf.set({ gain: state.gain, strength: a.strength, radius: a.radius });

  if (a.locked && !a.secret && !wasLocked) flare();
  wasLocked = a.locked && !a.secret;
  $('hud-r').textContent = `GAIN ${Math.round(state.gain * 100)}  BW ${Math.round(state.bw * 100)}  ${a.locked ? 'LOCK' : 'SEARCH'}`;
  ui.gain.value = String(state.gain);
  ui.bw.value = String(state.bw);
  ui.gainOut.textContent = String(Math.round(state.gain * 100));
  ui.bwOut.textContent = String(Math.round(state.bw * 100));
  ui.bar.style.width = `${Math.round(a.q * 100)}%`;
  ui.receiver.dataset.locked = a.locked ? 'true' : 'false';
  ui.cta.classList.toggle('found', a.locked && !a.secret);
  ui.stateLabel.textContent = a.locked ? t('locked') : t('searching');

  const bucket = a.locked ? 3 : a.q > 0.5 ? 2 : a.q > 0.12 ? 1 : 0;
  const text = [t('sig0'), t('sig1'), t('sig2'), t('locked')][bucket];
  ui.gain.setAttribute('aria-valuetext', `${Math.round(state.gain * 100)} percent. ${text}`);
  ui.bw.setAttribute('aria-valuetext', `${Math.round(state.bw * 100)} percent. ${text}`);
  if (bucket !== state.bucket) {
    state.bucket = bucket;
    clearTimeout(announceTimer);
    announceTimer = setTimeout(() => {
      ui.sr.textContent = bucket === 3 ? `${t('lockedLive')} ${state.plain}` : text;
    }, 450);
  }
  ui.scope.classList.toggle('hot', a.locked && !a.secret);
  audio.setSignal(a.q, a.locked);
}

function setSettings(gain, bw) {
  state.gain = round2(clamp(gain, 0, 1));
  state.bw = round2(clamp(bw, 0, 1));
  render();
}

// ---------- language ----------
function applyLang() {
  document.documentElement.lang = state.lang;
  document.querySelectorAll('[data-i18n]').forEach((n) => (n.textContent = t(n.dataset.i18n)));
  ui.langs.setAttribute('aria-label', t('langLabel'));
  ui.langs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === state.lang)));
  syncSound();
  syncFreeze();
  state.plain = '';
  state.bucket = -1;
  render();
}

function buildLangButtons() {
  for (const l of LANGS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.lang = l.code;
    b.lang = l.code;
    b.textContent = l.label;
    b.title = l.name;
    b.setAttribute('aria-label', l.name);
    b.addEventListener('click', () => {
      state.lang = l.code;
      applyLang();
    });
    ui.langs.append(b);
  }
}

// ---------- sound (silent until asked) ----------
function syncSound() {
  if (!audio.supported) {
    ui.sound.textContent = t('soundNA');
    ui.sound.disabled = true;
    return;
  }
  ui.sound.textContent = audio.enabled ? t('soundOn') : t('soundOff');
  ui.sound.setAttribute('aria-pressed', String(audio.enabled));
}
ui.sound.addEventListener('click', async () => {
  await audio.setEnabled(!audio.enabled);
  syncSound();
  render();
});
document.addEventListener('visibilitychange', async () => {
  if (document.hidden && audio.enabled) {
    await audio.setEnabled(false);
    syncSound();
  }
});

// ---------- freeze / resume (pause control for the moving display) ----------
function syncFreeze() {
  ui.freeze.textContent = state.frozen ? t('resume') : t('freeze');
  ui.freeze.setAttribute('aria-pressed', String(state.frozen));
}
ui.freeze.addEventListener('click', () => {
  state.frozen = !state.frozen;
  syncFreeze();
});

// ---------- nearby stations (fuzzy) ----------
function showGuess() {
  const ranked = rankRoutes(slug);
  const best = ranked[0];
  const list = $('station-list');
  const items = new Map([...list.querySelectorAll('a')].map((a) => [a.getAttribute('href'), a.parentElement]));
  ranked.forEach(({ route }) => items.get(route.path) && list.append(items.get(route.path)));
  if (best && best.guess && best.route.path !== '/') {
    $('near-link').href = best.route.path;
    $('near-link').dataset.i18n = best.route.labelKey;
    $('near').hidden = false;
  }
}

// ---------- controls ----------
ui.gain.addEventListener('input', () => setSettings(parseFloat(ui.gain.value), state.bw));
ui.bw.addEventListener('input', () => setSettings(state.gain, parseFloat(ui.bw.value)));
ui.detune.addEventListener('click', () => setSettings(start.gain, start.bandwidth));
ui.skip.addEventListener('click', () => setSettings(target.gain, target.bandwidth));

// the HOME lettering is clickable once the message is in focus (the Home button is always there too)
function onHome(e) {
  const r = ui.canvas.getBoundingClientRect();
  return ui.scope.classList.contains('hot') && wf.hits((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
}
ui.canvas.addEventListener('click', (e) => onHome(e) && (location.href = '/'));
ui.canvas.addEventListener('pointermove', (e) => (ui.canvas.style.cursor = onHome(e) ? 'pointer' : 'default'));

// ---------- time passes down the display ----------
setInterval(() => {
  if (state.frozen || document.hidden) return;
  wf.tick();
}, 90);
mql.addEventListener('change', (e) => {
  document.documentElement.classList.toggle('reduced', e.matches);
  if (e.matches) {
    state.frozen = true;
    syncFreeze();
  }
});
document.documentElement.classList.toggle('reduced', mql.matches);

// ---------- boot ----------
$('asked-path').textContent = '/' + slug;
buildLangButtons();
showGuess();
applyLang();
