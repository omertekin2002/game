#!/usr/bin/env node
// Zero-dependency static file server for local play/dev.
// Usage: node tools/serve.mjs [port]   (default 8080) — serves the repo root.
// Every response says Cache-Control: no-cache (an edit shows on the next reload) with a strong ETag (mtime + size): an
// unchanged file revalidates to 304 Not Modified with no body. Text-like files (JS, CSS, HTML, JSON, SVG, GLB …) are
// sent brotli- or gzip-compressed when the client accepts it, compressed once per file version and kept in memory.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { brotliCompress, gzip, constants as Z } from 'node:zlib';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const port = Number(process.argv[2] || process.env.PORT || 8080);
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream', '.ttf': 'font/ttf', '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.txt': 'text/plain; charset=utf-8', '.wasm': 'application/wasm', '.ktx2': 'image/ktx2',
};
// worth compressing (images, audio and woff2 are compressed already)
const COMPRESS = new Set(['.html', '.js', '.mjs', '.css', '.json', '.webmanifest', '.svg', '.glb', '.gltf', '.bin', '.ttf', '.txt', '.wasm']);
const br = promisify(brotliCompress), gz = promisify(gzip);
const cache = new Map();   // `${file}|${encoding}` → { tag, body }: the compressed copy of one file version
const CACHE_MAX = 256 * 1024 * 1024;
let cached = 0;

/** the encoding to send: br, then gzip, when the client accepts it (q=0 refuses), else null */
function pickEncoding(header) {
  const ok = new Map();
  for (const part of String(header || '').split(',')) {
    const [name, ...params] = part.trim().toLowerCase().split(';');
    const q = params.map((p) => p.trim()).find((p) => p.startsWith('q='));
    if (name) ok.set(name, q ? Number(q.slice(2)) : 1);
  }
  const accepts = (n) => (ok.has(n) ? ok.get(n) > 0 : ok.has('*') && ok.get('*') > 0);
  return accepts('br') ? 'br' : accepts('gzip') ? 'gzip' : null;
}

/** a text file (brotli's text mode tunes its context modelling for UTF-8) */
const textual = (file) => !/\.(glb|bin|wasm|ttf)$/i.test(file);

async function compressed(file, tag, enc, read) {
  const id = file + '|' + enc, hit = cache.get(id);
  if (hit && hit.tag === tag) return hit.body;
  const raw = await read();
  // quality 4 / level 4: a cold first load compresses ~160 files (the JS tree + the GLBs) on demand; at 9 that cost
  // ~0.6 s of server CPU, at 4 it is ~15x faster for files only ~10 % larger (this is a local dev server)
  const body = enc === 'br'
    ? await br(raw, { params: { [Z.BROTLI_PARAM_QUALITY]: 4, [Z.BROTLI_PARAM_MODE]: textual(file) ? Z.BROTLI_MODE_TEXT : Z.BROTLI_MODE_GENERIC, [Z.BROTLI_PARAM_SIZE_HINT]: raw.length } })
    : await gz(raw, { level: 4 });
  if (hit) cached -= hit.body.length;
  if (cached + body.length > CACHE_MAX) { cache.clear(); cached = 0; }
  cache.set(id, { tag, body });
  cached += body.length;
  return body;
}

/** If-None-Match holds the current tag (a list, weak validators and * included) */
function fresh(header, tag) {
  if (!header) return false;
  if (header.trim() === '*') return true;
  return header.split(',').some((t) => t.trim().replace(/^W\//, '') === tag);
}

createServer(async (req, res) => {
  try {
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, { Allow: 'GET, HEAD' }).end(); return; }
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path.endsWith('/')) path += 'index.html';
    const file = normalize(join(root, path));
    if (file !== root && !file.startsWith(root + sep)) { res.writeHead(403).end('forbidden'); return; }
    const info = await stat(file);
    if (info.isDirectory()) { res.writeHead(302, { Location: path + '/' }).end(); return; }
    const ext = extname(file).toLowerCase();
    const tag = `"${Math.floor(info.mtimeMs).toString(36)}-${info.size.toString(36)}"`;
    const enc = COMPRESS.has(ext) && info.size > 1024 ? pickEncoding(req.headers['accept-encoding']) : null;
    // a strong tag names the bytes sent: the compressed copies get their own
    const etag = enc ? tag.slice(0, -1) + '-' + enc + '"' : tag;
    const head = { 'Content-Type': types[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache', ETag: etag };
    if (COMPRESS.has(ext)) head.Vary = 'Accept-Encoding';
    if (fresh(req.headers['if-none-match'], etag)) { res.writeHead(304, head).end(); return; }
    const body = enc ? await compressed(file, tag, enc, () => readFile(file)) : await readFile(file);
    if (enc) head['Content-Encoding'] = enc;
    head['Content-Length'] = body.length;
    res.writeHead(200, head);
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch {
    if (!res.headersSent) res.writeHead(404, { 'Content-Type': 'text/plain' }).end('not found');
    else res.end();
  }
}).listen(port, () => console.log(`Starseed Isle → http://localhost:${port}/`));
