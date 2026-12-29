import { SOURCE_REPO, SOURCE_BRANCH, SITE_REPO, SITE_BRANCH } from './sourceConfig.js';

const PY = 'python/src/attitudekit/';
const cpp = (label, f) => ({ lang: 'C++', label, path: 'cpp/' + f });
const py = (label, f) => ({ lang: 'Python', label, path: f.startsWith('python/') ? f : PY + f });
const js = (label, f) => ({ lang: 'JS', label, path: 'src/gnc/' + f, site: true });

const SUP = cpp('supervisor', 'src/supervisor.cpp'), CTL = cpp('controller', 'src/controller.cpp'), KF = cpp('MEKF', 'src/mekf.cpp');
const SIM = js('plant and sensors', 'sim.js'), EXP = js('scenarios', 'experiments.js');

/** Source behind each view. 'site' entries are the JavaScript in this site's repository. */
export const SOURCES = {
  '': { links: [SUP, CTL, KF, SIM, EXP] },
  'attitude-control': { links: [KF, CTL, SUP, py('reference', 'gnc/algorithms/'), SIM], note: 'Python is the reference model.' },
  orbit: { links: [py('raising', 'flightdyn/raising.py'), py('OD', 'flightdyn/determination.py'), py('screening', 'flightdyn/screening.py'), py('Pc', 'flightdyn/probability.py'), py('avoidance', 'flightdyn/avoidance.py'), js('live model', 'orbit.js')], note: 'Live model in JavaScript, checked against the Python reference.' },
  computer: { links: [SUP, CTL, KF, cpp('C interface', 'include/fsw/capi.h'), js('bridge', 'fsw.js')] },
  faults: { links: [SUP, CTL, SIM, EXP] },
  flex: { links: [js('flex()', 'experiments.js')], note: 'JavaScript only; no C++ or Python version.' },
  landing: { links: [cpp('solver', 'src/descent.cpp'), py('reference', 'flightdyn/descent.py'), js('closed loop', 'descent.js'), js('stored solution', 'descent.json')], note: 'Python is the reference model.' },
  architecture: { links: [{ lang: 'Doc', label: 'ARCHITECTURE.md', path: 'ARCHITECTURE.md' }, cpp('flight software', 'src/'), py('reference', '')] },
  verification: { links: [cpp('tests', 'tests/'), py('tests', 'python/tests/'), py('SIL', 'python/validation/fsw_sil.py'), py('validation', 'python/validation/'), js('campaigns', 'campaign.js')] },
};

export const sourcesAvailable = (dev) => Boolean(SOURCE_REPO) || dev;

export function sourceUrl(path = '', site = false) {
  if (!SOURCE_REPO) return '/gnc-source/' + (site ? 'site/' : 'repo/') + path;
  const base = (site ? SITE_REPO : SOURCE_REPO).replace(/\/+$/, ''), br = site ? SITE_BRANCH : SOURCE_BRANCH;
  if (!path) return base;
  return path.endsWith('/') ? `${base}/tree/${br}/${path.slice(0, -1)}` : `${base}/blob/${br}/${path}`;
}
