// Deterministic hashing + seeded RNG. No Math.random() in anything that decides
// what a given URL "means", so the same broken link always lands on the same frequency.

/** cyrb53: small, fast, well-distributed 53-bit string hash (public domain, by bryc). */
export function cyrb53(str, seed = 0) {
  let h1 = 0xdeadbeef ^ seed;
  let h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}

/** mulberry32: tiny seeded PRNG returning floats in [0, 1). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Turn the requested pathname into a short, safe, comparable slug.
 * Never throws: malformed %-escapes, unicode, huge strings and empty paths all end up as text.
 */
export function normalizePath(pathname) {
  let p = String(pathname || '');
  try {
    p = decodeURIComponent(p);
  } catch (_) {
    /* malformed escape: keep the raw text */
  }
  p = p
    // strip control chars and bidi overrides so the log can't be visually spoofed
    .replace(/[\u0000-\u001f\u007f‎‏‪-‮⁦-⁩]/g, '')
    .toLowerCase()
    .replace(/\/{2,}/g, '/')
    .replace(/^\/+|\/+$/g, '');
  if (!p) return 'nowhere';
  return p.length > 48 ? p.slice(0, 47) + '…' : p;
}
