// Writes the architecture diagrams as Markdown with Mermaid. Usage: node scripts/architecture-md.mjs > ARCHITECTURE.md
import { DIAGRAMS, isSite } from '../src/gnc/architecture.js';
import { SITE_REPO, SITE_BRANCH } from '../src/gnc/sourceConfig.js';

const SITE = 'https://kushkoirala.github.io/projects/gnc/';
const demo = (v) => { const [k, q] = v.split('?'); return SITE + k + '/' + (q ? '?' + q : ''); };
const src = ([lang, p]) => '[' + lang + ' ' + p.replace('python/src/attitudekit/', '') + '](' + (isSite(p) ? SITE_REPO + '/blob/' + SITE_BRANCH + '/' + p : p) + ')';
const q = (s) => s.replace(/"/g, "'").replace(/</g, '&lt;').replace(/>/g, '&gt;');
const cell = (s) => s.replace(/\|/g, '\\|');

const o = ['# Architecture', '', 'C++ flight software, a Python reference and ground analysis, and a browser front end. `src/gnc/` and `scripts/` paths are in the [site repository](' + SITE_REPO + ').', ''];
for (const d of DIAGRAMS) {
  const all = d.zones.flatMap((z) => z.blocks), name = Object.fromEntries(all.map((b) => [b.id, b.name]));
  o.push('## ' + d.title, '');
  if (d.note) o.push(d.note, '');
  o.push('```mermaid');
  if (d.key === 'modes') {
    o.push('stateDiagram-v2', '  direction LR');
    for (const b of all) o.push('  state "' + b.name + '" as ' + b.id);
    o.push('  [*] --> det');
    for (const [f, t, l] of d.edges) o.push('  ' + f + ' --> ' + t + ': ' + l.replace(/</g, 'below').replace(/>/g, 'above'));
  } else {
    o.push('flowchart LR');
    d.zones.forEach((z, i) => {
      o.push('  subgraph z' + i + '["' + q(z.name) + '"]');
      for (const b of z.blocks) o.push('    ' + b.id + '["' + q(b.name) + '<br/>' + [...new Set(b.src.map((s) => s[0]))].join(' + ') + (b.rate ? ', ' + b.rate : '') + '"]');
      o.push('  end');
    });
    for (const [f, t, l, dash] of d.edges) o.push('  ' + f + (dash ? ' -.->' : ' -->') + (l ? '|"' + q(l) + '"|' : '') + ' ' + t);
    for (const b of all) o.push('  click ' + b.id + ' "' + demo(b.view) + '"');
  }
  o.push('```', '', '| Block | Role | Source | Demo |', '|---|---|---|---|');
  for (const b of all) o.push('| ' + b.name + ' | ' + cell(b.text) + (b.rate ? ' (' + b.rate + ')' : '') + ' | ' + b.src.map(src).join(', ') + ' | [open](' + demo(b.view) + ') |');
  if (d.key === 'modes') { o.push('', '| From | To | Condition |', '|---|---|---|'); for (const [f, t, l] of d.edges) o.push('| ' + name[f] + ' | ' + name[t] + ' | ' + l + ' |'); }
  o.push('');
}
console.log(o.join('\n'));
