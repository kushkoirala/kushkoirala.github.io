import { rescreen } from './rescreen.js';
import { determine, forecast } from './od.js';
import { catalogue, screen, leadCovs } from './screen.js';
import { history } from './orbit.js';

let sol = null, fc = null, cat = null;
self.onmessage = ({ data: m }) => {
  try {
    if (m.type === 'od') {
      fc = cat = null;
      sol = determine(m.cfg); fc = forecast(sol); cat = catalogue(sol.T);
      const { rows, nis, nees, used, rej, rms, it, done, cfg } = sol;
      self.postMessage({ type: 'od', id: m.id, sol: { rows, nis, nees, used, rej, rms, it, done, cfg, ahead: fc.rows } });
    } else if (m.type === 'screen') {
      const t = performance.now(), r = screen(fc, cat, m.cfg);
      self.postMessage({ type: 'screen', id: m.id, res: { ...r, ms: performance.now() - t } });
    } else if (m.type === 'repeat') {
      if (!fc || !cat) throw Error('Missing OD forecast');
      const result = rescreen(fc,cat,m.cfg,m.ev,m.lead,m.dv,m.dir);
      self.postMessage({type:'repeat', id:m.id, tag:m.tag, result});
    } else if (m.type === 'event') {
      const hist = history(m.ev.A);
      self.postMessage({ type: 'event', id: m.id, ev: m.ev, hist, covs: leadCovs(hist, sol.rtnEnd, sol.cfg.q, m.leads) });
    }
  } catch (e) { self.postMessage({ type: 'error', id: m.id, what: m.type, msg: String(e) }); }
};
