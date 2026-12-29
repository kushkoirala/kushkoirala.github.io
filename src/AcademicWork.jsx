import { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import { Linkedin, X, Sun, Moon, Github, ArrowLeft, Menu, ChevronLeft, ChevronRight, ZoomIn } from 'lucide-react';

const GncPage = lazy(() => import('./gnc/GncDemo.jsx'));

/* Wiki-style academic work page. Each view has its own path under /academic/. */

const PAGES = [
  { slug: '', label: 'Overview' },
  { slug: 'flight-control', label: 'Flight control design', year: '2025' },
  { slug: 'mars-lander', label: 'Mars lander powered descent', year: '2024' },
  { slug: 'mars-lander/pioneer', label: 'Pioneer powered landing', year: '2026', parent: 'mars-lander' },
  { slug: 'aida', label: 'AIDA', year: '2025' },
  { slug: 'jet-noise', label: 'Turbofan takeoff jet noise', year: 'M.S. project' },
  { slug: 'gnc/attitude-control', label: 'Attitude control and wheel failure', year: '2026', group: 'GNC demonstrator' },
];

const ORDER = PAGES.map((p) => p.slug);
const hrefFor = (slug) => (slug ? '/academic/' + slug + '/' : '/academic/');

function slugFromLocation() {
  const hash = window.location.hash.replace(/^#\/?/, '').replace(/\/+$/, '');
  if (hash) return hash;
  const path = window.location.pathname.replace(/^\/academic(\.html)?\/?/, '').replace(/\/+$/, '');
  return path === 'index.html' ? '' : path;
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

function Overview({ go }) {
  const cards = [
    { slug: 'flight-control', img: '/academic/flight-lqt.png', text: 'LQR, LQT, and finite-time optimal control of an unstable canard fighter.' },
    { slug: 'mars-lander', img: '/academic/mars-trajectory.png', text: 'Minimum-fuel Mars descent, continued with the Pioneer powered landing.' },
    { slug: 'aida', img: '/academic/aida-structure.png', text: 'LLM co-pilot proposal, the AIDA simulation framework, and FlightMind.' },
    { slug: 'jet-noise', img: '/academic/acoustics-prf.png', text: 'Analytical TFE731-3 noise model compared with measured test data.' },
  ];
  return (
    <section className="academic-project">
      <PageTitle title="Academic work" />
      <p className="text-base leading-relaxed text-slate-700 dark:text-slate-300 mb-6">
        Graduate work in flight dynamics, optimal control, and acoustics.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        {cards.map((c) => {
          const page = PAGES.find((p) => p.slug === c.slug);
          return (
            <a
              key={c.slug}
              href={hrefFor(c.slug)}
              onClick={(e) => go(e, c.slug)}
              className="block rounded-xl border border-slate-200 dark:border-slate-700 p-3 hover:border-primary-400 hover:shadow-sm transition"
            >
              <div className="aspect-[16/9] overflow-hidden rounded-lg bg-white border border-slate-100 dark:border-slate-700 mb-3 flex items-center justify-center">
                <img src={c.img} alt="" className="max-h-full max-w-full object-contain" loading="lazy" />
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <h3 className={'font-semibold ' + linkCls}>{page.label}</h3>
                <span className="text-xs text-slate-500 dark:text-slate-400 italic">{page.year}</span>
              </div>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{c.text}</p>
            </a>
          );
        })}
      </div>
      <p className="mt-8 mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">GNC demonstrator</p>
      <a
        href={hrefFor('gnc/attitude-control')}
        onClick={(e) => go(e, 'gnc/attitude-control')}
        className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-700 p-4 hover:border-primary-400 hover:shadow-sm transition"
      >
        <span>
          <span className={'block font-semibold ' + linkCls}>Attitude control and wheel failure</span>
          <span className="mt-1 block text-sm text-slate-600 dark:text-slate-400">Live closed-loop ADCS simulation: estimation, control, fault isolation and Monte Carlo.</span>
        </span>
        <ChevronRight size={18} className="shrink-0 text-slate-400" />
      </a>
    </section>
  );
}

function FlightControl({ onEnlarge }) {
  return (
    <section className="academic-project">
      <PageTitle title="Flight control design" year="2025" />
      <Figure
        src="/academic/flight-lqt.png"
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
        src="/academic/mars-trajectory.png"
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

function Pioneer({ go, onEnlarge }) {
  return (
    <section className="academic-project">
      <p className="text-sm mb-2">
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
        src="/academic/mars-coursework-resolved.png"
        alt="Three solutions of the coursework minimum-fuel descent: with no path constraint the path dips to −234 m; with altitude at or above zero it stays above the surface; with the 4 degree glide slope it stays inside the glide cone"
        mobileSrc="/academic/mars-coursework-resolved-mobile.png"
        caption="Coursework lander (1,905 kg), re-solved with the 4° glide-slope constraint."
        onEnlarge={onEnlarge}
        className="mb-8"
      />

      <div className="hidden sm:block mb-8">
        <Figure
          src="/academic/pioneer-descent.png"
          alt="Pioneer descent: altitude versus time from 2,000 m to touchdown at 78.9 s, and guidance thrust tilt held within the 12 degree limit, with flown body tilt"
          caption="Pioneer (240 t): 6-DOF descent and landing, with thrust tilt against the 12° guidance limit."
          onEnlarge={onEnlarge}
        />
      </div>
      <div className="sm:hidden space-y-5 mb-8">
        <Figure
          src="/academic/pioneer-altitude-mobile.png"
          alt="Pioneer descent: altitude versus time from 2,000 m to touchdown at 78.9 s"
          caption="Pioneer (240 t): 6-DOF descent and landing."
          onEnlarge={onEnlarge}
        />
        <Figure
          src="/academic/pioneer-tilt-mobile.png"
          alt="Guidance thrust tilt held within the 12 degree limit, with flown body tilt"
          caption="Thrust tilt against the 12° guidance limit."
          onEnlarge={onEnlarge}
        />
      </div>

      <div className="grid gap-6 sm:grid-cols-2 sm:items-start mb-6">
        <Figure
          src="/academic/pioneer-lander.png"
          alt="Pioneer lander with landing legs deployed"
          caption="Pioneer lander."
          onEnlarge={onEnlarge}
          imgClassName="!w-auto !h-[340px] sm:!h-[420px] max-w-full mx-auto object-contain"
        />
        <figure className="academic-figure">
          <video
            className="block h-[340px] sm:h-[420px] w-auto max-w-full mx-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-black"
            src="/academic/pioneer-landing-clip.mp4"
            poster="/academic/pioneer-landing-clip-poster.jpg"
            controls
            muted
            loop
            playsInline
            preload="metadata"
            aria-label="Pioneer powered descent, leg deployment, and touchdown"
          />
          <figcaption className="mt-2 text-sm text-slate-600 dark:text-slate-400 text-center">
            Pioneer descent and touchdown, from the recorded simulation (2.3× speed).
          </figcaption>
        </figure>
      </div>
    </section>
  );
}

function Aida({ onEnlarge }) {
  return (
    <section className="academic-project">
      <PageTitle title="AIDA" year="2025" />
      <Figure
        src="/academic/aida-structure.png"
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
        src="/academic/acoustics-prf.png"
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

function Gnc() {
  return (
    <section className="academic-project">
      <PageTitle title="Attitude control and wheel failure" year="2026" />
      <Suspense fallback={<p className="text-sm text-slate-500">Loading…</p>}>
        <GncPage />
      </Suspense>
    </section>
  );
}

function Sidebar({ slug, go, onNavigate }) {
  const item = (p, nested = false) => {
    const active = slug === p.slug;
    return (
      <li key={p.slug || 'overview'}>
        <a
          href={hrefFor(p.slug)}
          onClick={(e) => { go(e, p.slug); onNavigate && onNavigate(); }}
          aria-current={active ? 'page' : undefined}
          className={
            'block rounded-md py-1.5 pr-2 text-sm transition ' +
            (nested ? 'pl-6 ' : 'pl-3 ') +
            (active
              ? 'bg-primary-50 dark:bg-primary-900/40 font-semibold text-primary-700 dark:text-primary-300 border-l-2 border-primary-500'
              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border-l-2 border-transparent')
          }
        >
          {p.label}
        </a>
      </li>
    );
  };
  const top = PAGES.filter((p) => !p.parent && !p.group);
  const groups = [...new Set(PAGES.filter((p) => p.group).map((p) => p.group))];
  return (
    <nav aria-label="Academic projects">
      <p className="px-3 mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Projects</p>
      <ul className="space-y-0.5">
        {top.map((p) => (
          <li key={p.slug || 'overview'}>
            <ul className="space-y-0.5">
              {item(p)}
              {PAGES.filter((c) => c.parent === p.slug).map((c) => item(c, true))}
            </ul>
          </li>
        ))}
      </ul>
      {groups.map((g) => (
        <div key={g} className="mt-6">
          <p className="px-3 mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{g}</p>
          <ul className="space-y-0.5">{PAGES.filter((p) => p.group === g).map((p) => item(p))}</ul>
        </div>
      ))}
    </nav>
  );
}

function AcademicWork() {
  const [theme, setTheme] = useState('dark');
  const [slug, setSlug] = useState(() => slugFromLocation());
  const [menuOpen, setMenuOpen] = useState(false);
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
    document.title = page && page.slug ? page.label + ' - Academic Work - Kushal Koirala' : 'Kushal Koirala - Academic Work';
  }, [page]);

  useEffect(() => {
    if (!lightbox) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setLightbox(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightbox]);

  const go = useCallback((e, next) => {
    if (e && (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1)) return;
    if (e) e.preventDefault();
    window.history.pushState({}, '', hrefFor(next));
    setSlug(next);
    setMenuOpen(false);
    window.scrollTo({ top: 0 });
  }, []);

  const idx = ORDER.indexOf(slug);
  const prev = idx > 0 ? PAGES[idx - 1] : null;
  const next = idx >= 0 && idx < ORDER.length - 1 ? PAGES[idx + 1] : null;
  const onEnlarge = (item) => setLightbox(item);

  let body;
  if (!known) {
    body = (
      <section>
        <PageTitle title="Page not found" />
        <p className="text-base"><a href="/academic/" onClick={(e) => go(e, '')} className={linkCls}>Back to academic work</a></p>
      </section>
    );
  } else if (slug === '') body = <Overview go={go} />;
  else if (slug === 'flight-control') body = <FlightControl onEnlarge={onEnlarge} />;
  else if (slug === 'mars-lander') body = <MarsLander go={go} onEnlarge={onEnlarge} />;
  else if (slug === 'mars-lander/pioneer') body = <Pioneer go={go} onEnlarge={onEnlarge} />;
  else if (slug === 'aida') body = <Aida onEnlarge={onEnlarge} />;
  else if (slug === 'gnc/attitude-control') body = <Gnc />;
  else body = <JetNoise onEnlarge={onEnlarge} />;
  const wide = slug === 'gnc/attitude-control';

  return (
    <div className="min-h-screen bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-300">
      <div className={(wide ? 'max-w-[1600px]' : 'max-w-6xl') + ' mx-auto px-4 sm:px-8 py-5 font-sans academic-shell text-base'}>

        <header className="mb-6 border-b border-slate-200 dark:border-slate-700 pb-4">
          <div className="flex items-center justify-between gap-3 mb-3">
            <a
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-600 px-3 py-1.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              <ArrowLeft size={15} /> Resume
            </a>
            <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 text-sm">
              <a href="https://linkedin.com/in/kushal-koirala-250125341" target="_blank" rel="noreferrer" className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800" title="LinkedIn"><Linkedin size={16} /></a>
              <a href="https://github.com/kushkoirala" target="_blank" rel="noreferrer" className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800" title="GitHub"><Github size={16} /></a>
              <a href="https://x.com/kushkoirala" target="_blank" rel="noreferrer" className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800" title="X"><X size={16} /></a>
              <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} className="p-2 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition print:hidden" aria-label="Toggle theme">
                {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              </button>
            </div>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-primary-600 dark:text-primary-400">Kushal Koirala</h1>
          <p className="text-base text-slate-600 dark:text-slate-400 mt-1">
            <a href="/academic/" onClick={(e) => go(e, '')} className="hover:underline">Academic work</a>
            {page && page.slug && <span> / {page.parent ? 'Mars lander powered descent / ' : ''}{page.label}</span>}
          </p>
        </header>

        <div className="lg:hidden mb-5 print:hidden">
          <button
            type="button"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-expanded={menuOpen}
            className="flex w-full items-center justify-between rounded-lg border border-slate-300 dark:border-slate-600 px-3 py-2 text-sm font-medium"
          >
            <span className="inline-flex items-center gap-2"><Menu size={16} /> {page ? page.label : 'Projects'}</span>
            <span className="text-slate-500">{menuOpen ? 'Hide' : 'All projects'}</span>
          </button>
          {menuOpen && (
            <div className="mt-2 rounded-lg border border-slate-200 dark:border-slate-700 p-2">
              <Sidebar slug={slug} go={go} />
            </div>
          )}
        </div>

        <div className={wide ? '' : 'lg:grid lg:grid-cols-[230px_minmax(0,1fr)] lg:gap-10'}>
          <aside className={wide ? 'hidden' : 'hidden lg:block print:hidden'}>
            <div className="sticky top-6">
              <Sidebar slug={slug} go={go} />
            </div>
          </aside>

          <main className="min-w-0">
            {body}

            {known && (prev || next) && (
              <nav className="mt-10 pt-4 border-t border-slate-200 dark:border-slate-700 flex items-stretch justify-between gap-3 print:hidden" aria-label="Previous and next project">
                {prev ? (
                  <a href={hrefFor(prev.slug)} onClick={(e) => go(e, prev.slug)} className="flex items-center gap-2 rounded-lg px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-800">
                    <ChevronLeft size={18} className="text-slate-400" />
                    <span><span className="block text-xs text-slate-500">Previous</span><span className={'text-sm font-medium ' + linkCls}>{prev.label}</span></span>
                  </a>
                ) : <span />}
                {next ? (
                  <a href={hrefFor(next.slug)} onClick={(e) => go(e, next.slug)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-right hover:bg-slate-100 dark:hover:bg-slate-800">
                    <span><span className="block text-xs text-slate-500">Next</span><span className={'text-sm font-medium ' + linkCls}>{next.label}</span></span>
                    <ChevronRight size={18} className="text-slate-400" />
                  </a>
                ) : <span />}
              </nav>
            )}

            <p className="mt-6 text-sm text-slate-500 dark:text-slate-400">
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
