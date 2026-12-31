import { useState, useEffect, useCallback, useRef, lazy, Suspense } from 'react';
import { X, Sun, Moon, Github, ArrowLeft, Menu, ChevronLeft, ChevronRight, ZoomIn, Home, PanelLeftClose } from 'lucide-react';

import { rooms, route } from './gnc/routes.js';
import { designs } from './orbital/designs.js';
const Laboratory = lazy(() => import('./gnc/Laboratory.jsx'));
const Design = lazy(() => import('./orbital/Design.jsx'));

/* Wiki-style academic work page. Each view has its own path under /projects/. */

const PROJECTS = [
  { slug: 'flight-control', nav: 'Flight control', label: 'Flight control design', year: '2025', img: '/projects/flight-lqt.png', text: 'LQR, LQT, and finite-time optimal control of an unstable canard fighter.' },
  { slug: 'mars-lander', nav: 'Mars descent', label: 'Mars lander powered descent', year: '2024', img: '/projects/mars-trajectory.png', text: 'Minimum-fuel Mars descent, solved with trapezoidal collocation.' },
  { slug: 'mars-lander/pioneer', nav: 'Pioneer landing', label: 'Pioneer powered landing', year: '2026', img: '/projects/pioneer-landing-full-poster.jpg', text: 'Continuation of the Mars descent: constrained guidance flown in a 6-DOF simulation.' },
  { slug: 'aida', nav: 'AIDA', label: 'AIDA', year: '2025', img: '/projects/aida-structure.png', text: 'LLM co-pilot proposal, the AIDA simulation framework, and FlightMind.' },
  { slug: 'jet-noise', nav: 'Jet noise', label: 'Turbofan takeoff jet noise', year: 'M.S. project', img: '/projects/acoustics-prf.png', text: 'Analytical TFE731-3 noise model compared with measured test data.' },
].map((p) => ({ ...p, section: 'projects' }));
const GNC = rooms.map(([, nav, label, text, group], i) => ({ slug: route(i), nav, label, text, group, year: '2026', section: 'gnc-demonstrator' }));
const ORBITAL = designs.map((d) => ({ ...d, section: 'orbital-compute', fill: true }));

// One structure drives the sidebar, the breadcrumb, the overview and previous/next.
const SECTIONS = [
  { id: 'orbital-compute', label: 'Orbital compute', groups: [{ label: '', pages: ORBITAL }] },
  { id: 'gnc-demonstrator', label: 'GNC demonstrator', groups: [...new Set(GNC.map((p) => p.group))].map((g) => ({ label: g, pages: GNC.filter((p) => p.group === g) })) },
  { id: 'projects', label: 'Academic projects', groups: [{ label: '', pages: PROJECTS }] },
];
const PAGES = [{ slug: '', nav: 'Overview', label: 'Overview' }, ...ORBITAL, ...GNC, ...PROJECTS];

const ORDER = PAGES.map((p) => p.slug);
const hrefFor = (slug) => (slug ? '/projects/' + slug + '/' : '/projects/');

function slugFromLocation() {
  const hash = window.location.hash.replace(/^#\/?/, '').replace(/\/+$/, '');
  const path = window.location.pathname.replace(/^\/projects(\.html)?\/?/, '').replace(/\/+$/, '');
  const slug = path === 'index.html' ? '' : path;
  // Legacy hash routes; other hashes are anchors within the page.
  return !slug && hash && ORDER.includes(hash) ? hash : slug;
}

const linkCls = 'text-primary-600 dark:text-primary-400 hover:underline';
const imgCls = 'w-full h-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-white';

function Figure({ src, mobileSrc, alt, caption, onEnlarge, className = '', imgClassName = '' }) {
  return (
    <figure className={'academic-figure ' + className}>
      <button
        type="button"
        onClick={() => onEnlarge({ src, mobileSrc, alt, caption })}
        className="group relative block w-full cursor-zoom-in rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
        aria-label={'Enlarge: ' + (caption || alt)}
      >
        {mobileSrc ? (
          <picture>
            <source media="(max-width: 640px)" srcSet={mobileSrc} />
            <img src={src} alt={alt} className={imgCls + ' ' + imgClassName} loading="lazy" />
          </picture>
        ) : (
          <img src={src} alt={alt} className={imgCls + ' ' + imgClassName} loading="lazy" />
        )}
        <span className="absolute right-2 top-2 rounded-md bg-slate-900/70 p-1.5 text-white opacity-80 group-hover:opacity-100 print:hidden">
          <ZoomIn size={14} />
        </span>
      </button>
      {caption && (
        <figcaption className="mt-2 text-sm text-slate-600 dark:text-slate-400">{caption}</figcaption>
      )}
    </figure>
  );
}

function PageTitle({ title, year }) {
  return (
    <div className="flex flex-col sm:flex-row sm:justify-between sm:items-baseline gap-1 mb-4">
      <h2 className="text-2xl sm:text-3xl font-bold text-primary-600 dark:text-primary-400">{title}</h2>
      {year && <span className="text-sm text-slate-500 dark:text-slate-400 italic">{year}</span>}
    </div>
  );
}

const cardCls = 'rounded-xl border border-slate-200 dark:border-slate-700 hover:border-primary-400 hover:shadow-sm transition';

function Overview({ go }) {
  const [orbital, gnc, projects] = SECTIONS;
  const cards = (pages) => (
      <div className="grid gap-4 sm:grid-cols-2 mb-10">
        {pages.map((p, i, all) => {
            const last = i === all.length - 1 && all.length % 2 === 1;
            return (
          <a key={p.slug} href={hrefFor(p.slug)} onClick={(e) => go(e, p.slug)} className={'block p-3 ' + cardCls + (last ? ' sm:col-span-2 sm:grid sm:grid-cols-2 sm:items-center sm:gap-10' : '')}>
            <div className={'aspect-[16/9] overflow-hidden rounded-lg ' + (p.fill ? 'bg-slate-900' : 'bg-white') + ' border border-slate-100 dark:border-slate-700 mb-3 flex items-center justify-center' + (last ? ' sm:mb-0' : '')}>
              <img src={p.img} alt="" className={p.fill ? 'h-full w-full object-cover' : 'max-h-full max-w-full object-contain'} loading="lazy" />
            </div>
            <div>
            <div className="flex items-baseline justify-between gap-2">
              <h4 className={'font-semibold ' + linkCls}>{p.label}</h4>
              <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400 italic">{p.year}</span>
            </div>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{p.text}</p>
            </div>
          </a>
            );
          })}
      </div>
  );
  const heading = (s) => <h3 id={s.id} className="scroll-mt-6 mb-4 text-xl font-semibold text-slate-800 dark:text-slate-100">{s.label}</h3>;
  return (
    <section className="academic-project">
      <PageTitle title="Research &amp; Projects" />
      <div className="mt-6" />
      {heading(orbital)}
      <p className="-mt-2 mb-4 text-sm text-slate-500 dark:text-slate-400">Built in a personal experimental tool.</p>
      {cards(orbital.groups[0].pages)}
      {heading(gnc)}
      <div className="space-y-5">
        {gnc.groups.map((g) => (
          <div key={g.label} className="sm:grid sm:grid-cols-[120px_minmax(0,1fr)] sm:gap-4">
            <h4 className="mb-2 sm:mb-0 sm:pt-3 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{g.label}</h4>
            <div className="grid gap-3 sm:grid-cols-2">
              {g.pages.map((p) => (
                <a key={p.slug} href={hrefFor(p.slug)} onClick={(e) => go(e, p.slug)} className={'flex items-center justify-between gap-3 px-4 py-3 ' + cardCls + (g.pages.length === 1 ? ' sm:col-span-2' : '')}>
                  <span>
                    <span className={'block font-semibold ' + linkCls}>{p.nav}</span>
                    <span className="mt-0.5 block text-sm text-slate-600 dark:text-slate-400">{p.text}</span>
                  </span>
                  <ChevronRight size={18} className="shrink-0 text-slate-400" />
                </a>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-10">
        {heading(projects)}
        <p className="-mt-2 mb-4 text-base leading-relaxed text-slate-700 dark:text-slate-300">Graduate work in flight dynamics, optimal control, and acoustics.</p>
        {cards(projects.groups[0].pages)}
      </div>
    </section>
  );
}

function FlightControl({ onEnlarge }) {
  return (
    <section className="academic-project">
      <PageTitle title="Flight control design" year="2025" />
      <Figure
        src="/projects/flight-lqt.png"
        alt="LQT simulation tracking a 10 ft/s velocity reference, with angle of attack, pitch rate, pitch angle, and elevator deflection"
        caption="LQT tracking response."
        onEnlarge={onEnlarge}
        className="mb-5"
      />

      <p className="text-base leading-relaxed mb-3">
        LQR stabilization, LQT tracking, and finite-time optimal control of an unstable canard fighter model.
      </p>
      <p className="text-base leading-relaxed mb-3">
        <strong>Tools:</strong> MATLAB
      </p>
      <p className="text-base leading-relaxed mb-5">
        <strong>Key result:</strong> Stabilized an open-loop pole at 2.9; the tracker settled on a 10 ft/s speed reference within 10 s.
      </p>
    </section>
  );
}

function MarsLander({ go, onEnlarge }) {
  return (
    <section className="academic-project">
      <PageTitle title="Mars lander powered descent" year="2024" />
      <Figure
        src="/projects/mars-trajectory.png"
        alt="Altitude-constrained Mars lander trajectory in the X-Z plane; the path reaches the surface before the landing site and ends at the target"
        caption="Altitude-constrained trajectory without glide-slope or thrust-pointing limits; the path reaches the surface before the landing site."
        onEnlarge={onEnlarge}
        className="mb-5"
      />
      <p className="text-base leading-relaxed mb-3">
        Minimum-fuel descent from 1,500 m, formulated with Pontryagin&apos;s principle and solved with trapezoidal collocation.
      </p>
      <p className="text-base leading-relaxed mb-3">
        <strong>Tools:</strong> MATLAB Optimization Toolbox
      </p>
      <p className="text-base leading-relaxed mb-6">
        <strong>Key result:</strong> Landed in 75 s with 46 kg of fuel remaining.
      </p>
      <a
        href={hrefFor('mars-lander/pioneer')}
        onClick={(e) => go(e, 'mars-lander/pioneer')}
        className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-700 p-4 hover:border-primary-400 transition"
      >
        <span>
          <span className="block text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">Continued in</span>
          <span className={'font-semibold ' + linkCls}>Pioneer powered landing</span>
        </span>
        <ChevronRight size={18} className="text-slate-400" />
      </a>
    </section>
  );
}

function PioneerVideo() {
  const videoRef = useRef(null);
  const [data, setData] = useState(null);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const media = window.matchMedia('(max-width: 639px)');
    const controller = new AbortController();
    let loaded = false;
    const load = () => {
      if (!media.matches || loaded) return;
      loaded = true;
      fetch('/projects/pioneer-landing-full-telemetry.json', { signal: controller.signal })
        .then((r) => {
          if (!r.ok) throw new Error('Pioneer telemetry unavailable');
          return r.json();
        })
        .then((d) => setData(d))
        .catch(() => { loaded = false; });
    };
    load();
    media.addEventListener('change', load);
    return () => {
      controller.abort();
      media.removeEventListener('change', load);
    };
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !data) return undefined;
    let frame = 0;
    const update = () => {
      setIndex(Math.min(data.rows.length - 1, Math.max(0, Math.floor(video.currentTime * data.fps + 1e-4))));
    };
    const tick = () => {
      update();
      frame = requestAnimationFrame(tick);
    };
    const start = () => {
      cancelAnimationFrame(frame);
      tick();
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      update();
    };
    const events = ['timeupdate', 'seeked', 'loadedmetadata'];
    events.forEach((e) => video.addEventListener(e, update));
    video.addEventListener('play', start);
    video.addEventListener('pause', stop);
    video.addEventListener('ended', stop);
    update();
    if (!video.paused) start();
    return () => {
      cancelAnimationFrame(frame);
      events.forEach((e) => video.removeEventListener(e, update));
      video.removeEventListener('play', start);
      video.removeEventListener('pause', stop);
      video.removeEventListener('ended', stop);
    };
  }, [data]);

  const row = data?.rows[index];
  let items = [];
  let status = '';
  if (row) {
    const [t, altitude, vertical, horizontal, thrust, throttle, fuel, mass, guidanceTilt, bodyTilt, rate] = row;
    const phase = data.phases.reduce((current, entry) => (entry[0] <= index ? entry[1] : current), 0);
    status = data.phaseNames[phase] + ' · ' + (rate === 1 ? '1× real time' : rate + '× speed');
    items = [
      ['Simulation time', t.toFixed(1) + ' s'],
      ['Altitude', altitude.toLocaleString('en-US', { maximumFractionDigits: altitude >= 10 ? 0 : 2, minimumFractionDigits: altitude >= 10 ? 0 : 2 }) + ' m'],
      ['Vertical speed', Math.abs(vertical).toFixed(Math.abs(vertical) < 10 ? 2 : 1) + ' m/s ' + (vertical < -0.005 ? 'down' : vertical > 0.005 ? 'up' : '')],
      ['Horizontal speed', horizontal.toFixed(horizontal < 10 ? 2 : 1) + ' m/s'],
      ['Thrust / throttle', Math.round(thrust).toLocaleString('en-US') + ' kN / ' + Math.round(throttle) + '%'],
      ['Propellant used', fuel.toFixed(1) + ' t (mass ' + mass.toFixed(1) + ' t)'],
      ['Guidance thrust tilt', guidanceTilt === null ? 'Guidance ended' : guidanceTilt.toFixed(1) + '° (limit 12°)'],
      ['Vehicle body tilt', bodyTilt.toFixed(1) + '°'],
    ];
  }

  return (
    <>
      <video
        ref={videoRef}
        className="block w-full h-auto aspect-video rounded-lg border border-slate-200 dark:border-slate-700 bg-black"
        src="/projects/pioneer-landing-full.mp4"
        poster="/projects/pioneer-landing-full-poster.jpg"
        width="1920"
        height="1080"
        controls
        muted
        playsInline
        preload="metadata"
        aria-label="Pioneer full powered descent, leg deployment, and touchdown, with synchronized telemetry"
      />
      {row && (
        <div className="sm:hidden mt-2 rounded-lg border border-slate-200 dark:border-slate-700 p-3 text-slate-800 dark:text-slate-100" data-testid="pioneer-mobile-telemetry">
          <div className="text-sm font-semibold mb-2">{status}</div>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-2">
            {items.map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs text-slate-600 dark:text-slate-400">{label}</dt>
                <dd className="text-sm font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </>
  );
}

function Pioneer({ go, onEnlarge }) {
  return (
    <section className="academic-project">
      <p className="text-sm mb-2">
        Continues{' '}
        <a href={hrefFor('mars-lander')} onClick={(e) => go(e, 'mars-lander')} className={linkCls}>
          Mars lander powered descent
        </a>
        <span className="text-slate-400"> / continuation</span>
      </p>
      <PageTitle title="Pioneer powered landing" year="2026" />

      <ul className="list-disc pl-5 space-y-1.5 text-base leading-relaxed mb-4">
        <li>Guidance adds ground clearance, a 4° glide slope, thrust tilt within 12°, and limits on thrust slew and direction rate.</li>
        <li>A 6-DOF simulation flies the guidance with three gimballed engines and lands on six legs.</li>
      </ul>
      <p className="text-base leading-relaxed mb-3">
        <strong>Tools:</strong> The Agentic Operating System, a personal demonstrator
      </p>
      <p className="text-base leading-relaxed mb-8">
        <strong>Key result:</strong> Touchdown at 78.9 s, 0.37 m from the target; all landing criteria met.
      </p>

      <Figure
        src="/projects/mars-coursework-resolved.png"
        alt="Three solutions of the coursework minimum-fuel descent: with no path constraint the path dips to −234 m; with altitude at or above zero it stays above the surface; with the 4 degree glide slope it stays inside the glide cone"
        mobileSrc="/projects/mars-coursework-resolved-mobile.png"
        caption="Coursework lander (1,905 kg), re-solved with the 4° glide-slope constraint."
        onEnlarge={onEnlarge}
        className="mb-8"
      />

      <div className="hidden sm:block mb-8">
        <Figure
          src="/projects/pioneer-descent.png"
          alt="Pioneer descent: altitude versus time from 2,000 m to touchdown at 78.9 s, and guidance thrust tilt held within the 12 degree limit, with flown body tilt"
          caption="Pioneer (240 t): 6-DOF descent and landing, with thrust tilt against the 12° guidance limit."
          onEnlarge={onEnlarge}
        />
      </div>
      <div className="sm:hidden space-y-5 mb-8">
        <Figure
          src="/projects/pioneer-altitude-mobile.png"
          alt="Pioneer descent: altitude versus time from 2,000 m to touchdown at 78.9 s"
          caption="Pioneer (240 t): 6-DOF descent and landing."
          onEnlarge={onEnlarge}
        />
        <Figure
          src="/projects/pioneer-tilt-mobile.png"
          alt="Guidance thrust tilt held within the 12 degree limit, with flown body tilt"
          caption="Thrust tilt against the 12° guidance limit."
          onEnlarge={onEnlarge}
        />
      </div>

      <div className="space-y-8 mb-6">
        <Figure
          src="/projects/pioneer-lander.png"
          alt="Pioneer lander with landing legs deployed"
          caption="Pioneer lander."
          onEnlarge={onEnlarge}
          className="w-fit max-w-full mx-auto text-center"
          imgClassName="!w-auto !h-[340px] sm:!h-[420px] max-w-full mx-auto object-contain"
        />
        <figure className="academic-figure w-full">
          <PioneerVideo />
          <figcaption className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Full Pioneer descent from 2,000 m to touchdown at 78.9 s, with recorded telemetry. Playback varies between 1× (real time) and 4×, as shown on screen.
          </figcaption>
        </figure>
      </div>
      <a
        href={hrefFor('gnc/landing')}
        onClick={(e) => go(e, 'gnc/landing')}
        className="mt-8 flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-700 p-4 hover:border-primary-400 transition"
      >
        <span>
          <span className="block text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">GNC demonstrator</span>
          <span className={'font-semibold ' + linkCls}>Powered descent guidance</span>
        </span>
        <ChevronRight size={18} className="text-slate-400" />
      </a>
    </section>
  );
}

function Aida({ onEnlarge }) {
  return (
    <section className="academic-project">
      <PageTitle title="AIDA" year="2025" />
      <Figure
        src="/projects/aida-structure.png"
        alt="AIDA conceptual structure: interface, AI, retrieval and validation, decision engine, and flight-control interface"
        caption="AIDA proposal architecture."
        onEnlarge={onEnlarge}
        className="mb-6 max-w-xl mx-auto"
      />


      <p className="text-base leading-relaxed mb-3">
        Proposed an LLM co-pilot with a safety layer, then built{' '}
        <a href="https://github.com/kushkoirala/AIDA" target="_blank" rel="noreferrer" className={linkCls}>AIDA</a>
        {' '}as a simulation framework. Separately built{' '}
        <a href="https://github.com/kushkoirala/FlightMind" target="_blank" rel="noreferrer" className={linkCls}>FlightMind</a>
        , an aviation language model trained from scratch.
      </p>
      <p className="text-base leading-relaxed mb-3">
        <strong>Tools:</strong> Python, CUDA
      </p>
      <p className="text-base leading-relaxed">
        <strong>Key result:</strong> Completed simulated cross-country flights from SN65 to KHUT.
      </p>
    </section>
  );
}

function JetNoise({ onEnlarge }) {
  return (
    <section className="academic-project">
      <PageTitle title="Turbofan takeoff jet noise" year="M.S. project" />
      <Figure
        src="/projects/acoustics-prf.png"
        alt="Bar chart of analytical sound intensity in dB versus fan pressure ratio from 1.5 to 2.0"
        caption="Predicted noise versus fan pressure ratio."
        onEnlarge={onEnlarge}
        className="mb-5"
      />


      <p className="text-base leading-relaxed mb-3">
        Reverse-engineered an analytical cycle and noise model of the Garrett TFE731-3 and compared it with measured data from Garrett&apos;s 1981 test report.
      </p>
      <p className="text-base leading-relaxed mb-3">
        <strong>Tools:</strong> Python{' '}
        <a href="/AcousticsAnalysisTFE731.pdf" target="_blank" rel="noreferrer" className={linkCls}>Project PDF</a>
      </p>
      <p className="text-base leading-relaxed">
        <strong>Key result:</strong> 88.7 dB predicted at a fan pressure ratio of 1.9, versus 84 EPNdB measured.
      </p>
    </section>
  );
}

function Sidebar({ slug, go }) {
  const current = PAGES.find((p) => p.slug === slug)?.section;
  // On a page, only its own section starts open.
  const [toggled, setToggled] = useState({});
  const isOpen = (id) => toggled[current + id] ?? (!current || current === id);
  const item = (p, icon) => {
    const active = slug === p.slug;
    return (
      <a
        key={p.slug || 'home'}
        href={hrefFor(p.slug)}
        onClick={(e) => go(e, p.slug)}
        aria-current={active ? 'page' : undefined}
        className={
          'flex items-center gap-2 rounded-md border-l-2 py-1.5 pl-2.5 pr-2 text-sm transition ' +
          (active
            ? 'bg-primary-50 dark:bg-primary-900/40 font-semibold text-primary-700 dark:text-primary-300 border-primary-500'
            : (icon ? 'font-medium ' : '') + 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border-transparent')
        }
      >
        {icon}{p.nav}
      </a>
    );
  };
  return (
    <nav aria-label="Research &amp; Projects">
      {item(PAGES[0], <Home size={15} className="shrink-0" />)}
      {SECTIONS.map((s) => {
        const open = isOpen(s.id);
        return (
          <div key={s.id} className="mt-4">
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setToggled({ ...toggled, [current + s.id]: !open })}
              className="flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronRight size={14} className={'shrink-0 transition-transform ' + (open ? 'rotate-90' : '')} />
              {s.label}
            </button>
            {open && (
              <div className="ml-3.5 mt-1 border-l border-slate-200 dark:border-slate-700 pl-2 space-y-2.5">
                {s.groups.map((g) => (
                  <div key={g.label || s.id} role={g.label ? 'group' : undefined} aria-label={g.label || undefined}>
                    {g.label && g.pages.length > 1 && <p className="pl-1 pb-0.5 text-xs font-semibold text-slate-500 dark:text-slate-400">{g.label}</p>}
                    <ul className={'space-y-0.5' + (g.label ? ' pl-1.5' : '')}>{g.pages.map((p) => <li key={p.slug}>{item(p)}</li>)}</ul>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}

function AcademicWork() {
  const [theme, setTheme] = useState('dark');
  const [slug, setSlug] = useState(() => slugFromLocation());
  const [menuOpen, setMenuOpen] = useState(false);
  const [treeHidden, setTreeHidden] = useState(false);
  const [lightbox, setLightbox] = useState(null);

  useEffect(() => {
    if (theme === 'dark') document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
  }, [theme]);

  useEffect(() => {
    const onPop = () => setSlug(slugFromLocation());
    window.addEventListener('popstate', onPop);
    window.addEventListener('hashchange', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('hashchange', onPop);
    };
  }, []);

  const known = ORDER.includes(slug);
  const page = PAGES.find((p) => p.slug === slug);

  useEffect(() => {
    document.title = page && page.slug ? page.label + ' - Research & Projects - Kushal Koirala' : 'Kushal Koirala - Research & Projects';
  }, [page]);

  useEffect(() => {
    if (!lightbox) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setLightbox(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightbox]);

  const [jump, setJump] = useState(() => ({ anchor: window.location.hash.slice(1) }));

  const go = useCallback((e, next, anchor = '') => {
    if (e && (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1)) return;
    if (e) e.preventDefault();
    window.history.pushState({}, '', hrefFor(next) + (anchor ? '#' + anchor : ''));
    setSlug(next);
    setMenuOpen(false);
    if (anchor) setJump({ anchor });
    else window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    if (SECTIONS.some((s) => s.id === jump.anchor)) document.getElementById(jump.anchor)?.scrollIntoView();
  }, [jump]);

  const idx = ORDER.indexOf(slug);
  const prev = idx > 0 ? PAGES[idx - 1] : null;
  const next = idx >= 0 && idx < ORDER.length - 1 ? PAGES[idx + 1] : null;
  const onEnlarge = (item) => setLightbox(item);

  let body;
  if (!known) {
    body = (
      <section>
        <PageTitle title="Page not found" />
        <p className="text-base"><a href="/projects/" onClick={(e) => go(e, '')} className={linkCls}>Back to Research &amp; Projects</a></p>
      </section>
    );
  } else if (slug === '') body = <Overview go={go} />;
  else if (slug === 'flight-control') body = <FlightControl onEnlarge={onEnlarge} />;
  else if (slug === 'mars-lander') body = <MarsLander go={go} onEnlarge={onEnlarge} />;
  else if (slug === 'mars-lander/pioneer') body = <Pioneer go={go} onEnlarge={onEnlarge} />;
  else if (slug === 'aida') body = <Aida onEnlarge={onEnlarge} />;
  else if (page.section === 'gnc-demonstrator') body = (
    <section className="academic-project">
      <PageTitle title={page.label} year={page.year} />
      <Suspense fallback={<p className="text-sm text-slate-500">Loading…</p>}>
        <Laboratory slug={slug} />
      </Suspense>
    </section>
  );
  else if (page.section === 'orbital-compute') body = (
    <section className="academic-project">
      <PageTitle title={page.label} year={page.year} />
      <Suspense fallback={<p className="text-sm text-slate-500">Loading…</p>}>
        <Design key={slug} design={page} />
      </Suspense>
    </section>
  );
  else body = <JetNoise onEnlarge={onEnlarge} />;
  const wide = Boolean(page && (page.section === 'gnc-demonstrator' || page.section === 'orbital-compute'));
  const section = page && SECTIONS.find((s) => s.id === page.section);
  const docked = !(wide && treeHidden);
  const chip = 'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-sm font-medium transition whitespace-nowrap ';
  const chipPlain = chip + 'border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800';
  const chipHome = chip + 'border-primary-300 dark:border-primary-700 bg-primary-50 dark:bg-primary-900/40 text-primary-700 dark:text-primary-300 hover:bg-primary-100 dark:hover:bg-primary-900/70';
  const sep = <span aria-hidden="true" className="text-slate-400 dark:text-slate-500">/</span>;

  return (
    <div className="min-h-screen bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-300">
      <div className={(wide ? 'max-w-[1760px]' : 'max-w-6xl') + ' mx-auto px-4 sm:px-8 py-5 font-sans academic-shell text-base'}>

        <header className="mb-5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-3 border-b border-slate-200 dark:border-slate-700 pb-4">
            <nav aria-label="Breadcrumb" className="order-3 col-span-2 min-w-0 text-sm lg:order-1 lg:col-span-1">
              <ol className={'flex flex-wrap items-center gap-x-2 gap-y-2' + (section ? " max-sm:after:basis-full max-sm:after:-mt-2 max-sm:after:content-['']" : '')}>
                <li><a href="/" className={chipPlain}><ArrowLeft size={15} /> Resume</a></li>
                <li className="flex items-center gap-2">
                  {sep}
                  <a href="/projects/" onClick={(e) => go(e, '')} aria-current={slug === '' ? 'page' : undefined} className={chipHome}><Home size={15} /> Research &amp; Projects</a>
                </li>
                {section && (
                  <li className="flex items-center gap-2 max-sm:order-1">
                    <span className="hidden sm:inline">{sep}</span>
                    <a href={'/projects/#' + section.id} onClick={(e) => go(e, '', section.id)} className={'font-medium whitespace-nowrap ' + linkCls}>{section.label}</a>
                  </li>
                )}
                {slug !== '' && (
                  <li className="flex items-center gap-2 min-w-0 max-sm:order-2">
                    {sep}
                    <span aria-current="page" className="text-slate-600 dark:text-slate-300">{page ? page.nav : 'Page not found'}</span>
                  </li>
                )}
              </ol>
            </nav>
            <div className="order-2 flex items-center gap-0 sm:gap-2 -mr-2 sm:mr-0 text-slate-500 dark:text-slate-400 text-sm">
              <a href="https://github.com/kushkoirala" target="_blank" rel="noreferrer" className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800" title="GitHub"><Github size={16} /></a>
              <a href="https://x.com/kushkoirala" target="_blank" rel="noreferrer" className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800" title="X"><X size={16} /></a>
              <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} className="p-2 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition print:hidden" aria-label="Toggle theme">
                {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              </button>
            </div>
          <h1 className="order-1 lg:order-3 lg:col-span-2 text-2xl sm:text-4xl font-bold text-primary-600 dark:text-primary-400">Kushal Koirala</h1>
        </header>

        <div className={(wide ? (docked ? 'xl:hidden ' : '') : 'lg:hidden ') + 'mb-5 print:hidden'}>
          <button
            type="button"
            onClick={() => { if (wide && !docked && window.matchMedia('(min-width: 1280px)').matches) setTreeHidden(false); else setMenuOpen(!menuOpen); }}
            aria-expanded={menuOpen}
            className={'flex w-full items-center justify-between gap-3 rounded-lg border border-slate-300 dark:border-slate-600 px-3 py-2 text-sm font-medium' + (docked ? '' : ' xl:w-auto')}
          >
            <span className="inline-flex items-center gap-2"><Menu size={16} /> {menuOpen ? 'Hide contents' : 'Contents'}</span>
            <span className="truncate font-normal text-slate-500 dark:text-slate-400">{page ? page.nav : ''}</span>
          </button>
          {menuOpen && (
            <div className="mt-2 rounded-lg border border-slate-200 dark:border-slate-700 p-2">
              <Sidebar slug={slug} go={go} />
            </div>
          )}
        </div>

        <div className={wide ? (docked ? 'xl:grid xl:grid-cols-[200px_minmax(0,1fr)] xl:gap-6' : '') : 'lg:grid lg:grid-cols-[230px_minmax(0,1fr)] lg:gap-10'}>
          <aside className={(wide ? (docked ? 'hidden xl:block' : 'hidden') : 'hidden lg:block') + ' print:hidden'}>
            <div className="sticky top-6 max-h-[calc(100vh-3rem)] overflow-y-auto">
              <Sidebar slug={slug} go={go} />
              {wide && (
                <button type="button" onClick={() => setTreeHidden(true)} className="mt-5 inline-flex items-center gap-1.5 px-3 py-1 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200">
                  <PanelLeftClose size={14} /> Hide sidebar
                </button>
              )}
            </div>
          </aside>

          <main className="min-w-0">
            {body}

            {known && (prev || next) && (
              <nav className="mt-10 pt-4 border-t border-slate-200 dark:border-slate-700 flex items-stretch justify-between gap-3 print:hidden" aria-label="Previous and next project">
                {prev ? (
                  <a href={hrefFor(prev.slug)} onClick={(e) => go(e, prev.slug)} className="flex items-center gap-2 rounded-lg px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-800">
                    <ChevronLeft size={18} className="text-slate-400" />
                    <span><span className="block text-xs text-slate-500">Previous</span><span className={'text-sm font-medium ' + linkCls}>{prev.nav}</span></span>
                  </a>
                ) : <span />}
                {next ? (
                  <a href={hrefFor(next.slug)} onClick={(e) => go(e, next.slug)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-right hover:bg-slate-100 dark:hover:bg-slate-800">
                    <span><span className="block text-xs text-slate-500">Next</span><span className={'text-sm font-medium ' + linkCls}>{next.nav}</span></span>
                    <ChevronRight size={18} className="text-slate-400" />
                  </a>
                ) : <span />}
              </nav>
            )}

            <p className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-500 dark:text-slate-400 print:hidden">
              {slug !== '' && <a href="/projects/" onClick={(e) => go(e, '')} className={linkCls}>Back to Research &amp; Projects</a>}
              <a href="/" className={linkCls}>Back to resume</a>
            </p>
          </main>
        </div>
      </div>

      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-8 print:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={lightbox.caption || lightbox.alt}
          onClick={() => setLightbox(null)}
        >
          <button
            type="button"
            onClick={() => setLightbox(null)}
            className="absolute right-3 top-3 rounded-lg bg-white/10 p-2 text-white hover:bg-white/20"
            aria-label="Close"
          >
            <X size={20} />
          </button>
          {lightbox.mobileSrc ? (
          <picture className="flex max-h-full max-w-full items-center justify-center">
            <source media="(max-width: 640px)" srcSet={lightbox.mobileSrc} />
            <img src={lightbox.src} alt={lightbox.alt} className="max-h-[92vh] max-w-full object-contain rounded-md bg-white" />
          </picture>
        ) : (
          <img src={lightbox.src} alt={lightbox.alt} className="max-h-[92vh] max-w-full object-contain rounded-md bg-white" />
        )}
        </div>
      )}
    </div>
  );
}

export default AcademicWork;
