import { plan, fly } from './descent.js';

let key = '', full = null;
self.onmessage = ({ data: { id, s, options } }) => {
  const k = JSON.stringify(s);
  if (k !== key) { key = k; full = plan(s); }
  self.postMessage({ id, s, full, result: full.ok ? fly(s, full, options) : null });
};
