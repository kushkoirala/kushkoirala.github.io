// Dev-only source browser at /gnc-source/, used while SOURCE_REPO is empty.
import { readFileSync, statSync, readdirSync, existsSync } from 'node:fs';
import { resolve, sep, relative } from 'node:path';

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const SKIP = new Set(['build', '__pycache__', 'results', 'node_modules']);
const page = (title, body) => `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(title)}</title>
<style>body{background:#0b1220;color:#dbe4f0;font:14px system-ui;margin:0;padding:16px 24px}a{color:#38bdf8;text-decoration:none}a:hover{text-decoration:underline}
pre{background:#070c17;border:1px solid #263449;border-radius:8px;padding:12px;overflow:auto;font:12.5px/1.5 ui-monospace,Menlo,monospace}
pre span{display:block}pre i{display:inline-block;width:4em;color:#64748b;font-style:normal;user-select:none}li{margin:4px 0;font-family:ui-monospace,monospace}small{color:#8fa0b8}</style>
<p><a href="/academic/gnc/">← GNC demonstrator</a> <small>· local source preview</small></p>${body}`;

export function sourceBrowser(roots) {
  return (req, res, next) => {
    const url = (req.url || '').split('?')[0];
    if (!url.startsWith('/gnc-source/')) return next();
    const send = (code, html) => { res.statusCode = code; res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(html); };
    let parts;
    try { parts = decodeURIComponent(url).slice(12).split('/').filter(Boolean); } catch { return send(400, 'Bad path'); }
    const [key, ...rest] = parts;
    const root = Object.hasOwn(roots, key) ? roots[key] : null;
    if (!root) return send(404, page('Not found', '<p>Not found.</p>'));
    const base = root.dir, file = resolve(base, ...rest);
    const rel = relative(base, file);
    const hidden = rest.some((p) => p.startsWith('.') || SKIP.has(p));
    if (hidden || (file !== base && !file.startsWith(base + sep)) || (root.only && !root.only.some((d) => rel.startsWith(d))) || !existsSync(file))
      return send(404, page('Not found', '<p>Not found.</p>'));
    const href = (n) => '/gnc-source/' + [key, ...rest.slice(0, n)].join('/');
    const crumbs = [root.only ? '' : `<a href="${href(0)}/">${root.name}</a>`, ...rest.map((p, i) => (i === rest.length - 1 || root.only ? esc(p) : `<a href="${href(i + 1)}/">${esc(p)}</a>`))].filter(Boolean).join(' / ');
    const st = statSync(file);
    if (st.isDirectory()) {
      const items = readdirSync(file, { withFileTypes: true }).filter((d) => !d.name.startsWith('.') && !SKIP.has(d.name) && !d.name.endsWith('.egg-info'))
        .sort((a, b) => b.isDirectory() - a.isDirectory() || a.name.localeCompare(b.name))
        .map((d) => `<li><a href="${href(rest.length)}/${encodeURIComponent(d.name)}${d.isDirectory() ? '/' : ''}">${esc(d.name)}${d.isDirectory() ? '/' : ''}</a></li>`);
      return send(200, page(rel || root.name, `<h3>${crumbs}</h3><ul>${items.join('')}</ul>`));
    }
    if (/\.(npz|wasm)$/.test(file) || st.size > 400000) return send(200, page(rel, `<h3>${crumbs}</h3><p>Data file, ${st.size} bytes.</p>`));
    const lines = readFileSync(file, 'utf8').replace(/\n$/, '').split('\n').map((l, i) => `<span><i>${i + 1}</i>${esc(l)}</span>`).join('');
    send(200, page(rel, `<h3>${crumbs}</h3><pre>${lines}</pre>`));
  };
}
