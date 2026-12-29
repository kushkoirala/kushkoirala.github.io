import { mcRun } from './analysis.js';
self.onmessage = ({ data }) => {
  for (let i = data.from; i < data.n; i += data.stride) self.postMessage({ i, r: mcRun(i, data.gains) });
};
