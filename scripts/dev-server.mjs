// Local stand-in for Netlify's 404 behaviour: real files -> 200, anything else -> 404.html with status 404.
// Usage: node scripts/dev-server.mjs [port]
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, normalize, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const port = Number(process.argv[2]) || 8080;
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.png': 'image/png', '.json': 'application/json' };
const BLOCKED = new Set(['scripts', 'docs', 'node_modules', '.git']);

async function find(pathname) {
  let p;
  try { p = decodeURIComponent(pathname); } catch { return null; }
  const rel = normalize(p).replace(/^(\.\.[/\\])+/, '');
  if (BLOCKED.has(rel.split(/[/\\]/).filter(Boolean)[0])) return null;
  const full = join(root, rel);
  if (!full.startsWith(root)) return null;
  for (const c of [full, join(full, 'index.html'), full + '.html']) {
    try { if ((await stat(c)).isFile() && !c.endsWith('404.html')) return c; } catch {}
  }
  return null;
}

createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://x');
  const file = await find(pathname);
  if (file) {
    res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' });
    return res.end(await readFile(file));
  }
  res.writeHead(404, { 'content-type': types['.html'] });
  res.end(await readFile(join(root, '404.html')));
}).listen(port, () => console.log(`http://localhost:${port}`));
