// "It knows the way back": guess what the visitor meant from the broken URL.

/** Real pages on this site. Keep in sync with the files on disk. */
export const ROUTES = [
  { path: '/', labelKey: 'routeHome', names: ['home', 'index', 'main', 'start'], freq: 88.0 },
  { path: '/about/', labelKey: 'routeAbout', names: ['about', 'aboutus', 'team', 'contact'], freq: 94.5 },
  { path: '/errors/', labelKey: 'routeErrors', names: ['errors', 'error', 'explain', 'help', 'docs', '404', 'status'], freq: 103.5 },
];

/** Classic Levenshtein distance (two-row version). */
export function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

/** Returns routes ranked best-first; `guess` is true when the match looks intentional. */
export function rankRoutes(slug) {
  const tokens = slug
    .replace(/\.[a-z0-9]{1,5}$/i, '') // /abuot.html -> /abuot
    .split(/[^a-z0-9]+/i)
    .filter(Boolean)
    .map((t) => t.toLowerCase());
  return ROUTES.map((route) => {
    let best = Infinity;
    for (const t of tokens) {
      for (const n of route.names) {
        let d = levenshtein(t, n);
        // prefix / containment counts as close ("abou" -> "about")
        if (t.length >= 3 && (n.startsWith(t) || t.startsWith(n))) d = Math.min(d, 1);
        // short words tolerate fewer typos
        const limit = n.length <= 4 ? 1 : 2;
        if (d <= limit) best = Math.min(best, d);
      }
    }
    return { route, score: best, guess: best !== Infinity };
  }).sort((a, b) => a.score - b.score);
}
