// The hidden message. Same URL -> same wording, same gain/bandwidth setting, on every device.
// Arrays are index-aligned across languages so the meaning of each pick is identical.
// A line holding "|" is split into two display lines.

import { mulberry32 } from './hash.js';

const SETS = {
  en: {
    head: 'WKLR 404 · 03:17',
    mid: ['{p}|WAS NEVER ON AIR.', 'NOBODY ANSWERS AT|{p}', '{p}|IS ONLY STATIC.', 'NO TOWER STANDS AT|{p}'],
    close: ['THE DOOR IS STILL AT /', 'WALK BACK TO / · LIGHTS ON'],
    final: 'HOME →',
    secret: ['4 0 4 · 4 0 4 · 0 0 0', 'YOU PUSHED IT TO THE STOP.|NOBODY DOES.', 'THE DOOR IS STILL AT /'],
  },
  hi: {
    head: 'WKLR 404 · 03:17',
    mid: ['{p}|कभी प्रसारित नहीं हुआ।', '{p} पर|कोई जवाब नहीं देता।', '{p}|सिर्फ़ शोर है।', '{p} पर|कोई टावर नहीं है।'],
    close: ['दरवाज़ा अब भी / पर है।', '/ पर लौटिए · रोशनी जलेगी'],
    final: 'होम →',
    secret: ['4 0 4 · 4 0 4 · 0 0 0', 'आपने इसे आख़िर तक घुमा दिया।|कोई ऐसा नहीं करता।', 'दरवाज़ा अब भी / पर है।'],
  },
  es: {
    head: 'WKLR 404 · 03:17',
    mid: ['{p}|NUNCA SALIÓ AL AIRE.', 'NADIE RESPONDE EN|{p}', '{p}|ES SOLO ESTÁTICA.', 'NO HAY TORRE EN|{p}'],
    close: ['LA PUERTA SIGUE EN /', 'VUELVE A / · SE ENCIENDE LA LUZ'],
    final: 'INICIO →',
    secret: ['4 0 4 · 4 0 4 · 0 0 0', 'LO LLEVASTE AL TOPE.|NADIE LO HACE.', 'LA PUERTA SIGUE EN /'],
  },
};

/**
 * @returns {{ head:string, body:string[], close:string, final:string, plain:string }}
 * `body` is a flat list of display lines (already split on "|").
 */
export function buildMessage(slug, lang, seed, secret = false) {
  const set = SETS[lang] || SETS.en;
  if (secret) {
    const body = [set.secret[0], ...set.secret[1].split('|')];
    return { head: set.head, body, close: set.secret[2], final: set.final, plain: [set.head, ...body, set.secret[2], set.final].join(' ') };
  }
  const rng = mulberry32(seed ^ 0x9e3779b9);
  const m = Math.floor(rng() * set.mid.length);
  const c = Math.floor(rng() * set.close.length);
  const path = ('/' + slug).toUpperCase();
  const body = set.mid[m].replace('{p}', path).split('|');
  const close = set.close[c];
  return { head: set.head, body, close, final: set.final, plain: [set.head, ...body, close, set.final].join(' ') };
}

/** The two settings that bring this URL's message into focus (both 0..1). */
export function targetsFor(seed) {
  const rng = mulberry32(seed ^ 0x51ed270b);
  const round2 = (n) => Math.round(n * 100) / 100;
  return { gain: round2(0.2 + rng() * 0.6), bandwidth: round2(0.2 + rng() * 0.6) };
}
