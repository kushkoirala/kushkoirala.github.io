import { useState, useEffect } from 'react';
import { Linkedin, X, Sun, Moon, Github, ArrowLeft } from 'lucide-react';

function AcademicWork() {
  const [theme, setTheme] = useState('dark');

  useEffect(() => {
    document.title = 'Kushal Koirala - Academic Work';
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  };

  return (
    <div className="min-h-screen bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-300">
      <div className="max-w-4xl mx-auto px-5 sm:px-8 py-6 font-sans academic-shell text-base">

        <header className="mb-6 border-b border-slate-200 dark:border-slate-700 pb-4">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-4">
            <div>
              <p className="mb-3">
                <a
                  href="/"
                  className="inline-flex items-center gap-1 text-sm text-primary-600 dark:text-primary-400 hover:underline"
                >
                  <ArrowLeft size={14} /> Resume
                </a>
              </p>
              <h1 className="text-4xl font-bold text-primary-600 dark:text-primary-400 mb-2">Kushal Koirala</h1>
              <div className="flex flex-wrap gap-3 mt-2">
                <a
                  href="https://linkedin.com/in/kushal-koirala-250125341"
                  target="_blank"
                  rel="noreferrer"
                  className="p-2 bg-primary-100 dark:bg-primary-900 text-primary-600 dark:text-primary-300 rounded-lg hover:bg-primary-200 dark:hover:bg-primary-800 transition"
                  title="LinkedIn"
                >
                  <Linkedin size={16} />
                </a>
                <a
                  href="https://github.com/kushkoirala"
                  target="_blank"
                  rel="noreferrer"
                  className="p-2 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-300 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition"
                  title="GitHub"
                >
                  <Github size={16} />
                </a>
                <a
                  href="https://x.com/kushkoirala"
                  target="_blank"
                  rel="noreferrer"
                  className="p-2 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-300 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition"
                  title="X"
                >
                  <X size={16} />
                </a>
                <a
                  href="mailto:kush.koirala@gmail.com"
                  className="px-3 py-2 bg-red-100 dark:bg-red-900/50 text-red-600 dark:text-red-300 rounded-lg hover:bg-red-200 dark:hover:bg-red-800/50 transition text-sm font-medium"
                  title="Email"
                >
                  kush.koirala@gmail.com
                </a>
              </div>
            </div>
            <div className="flex items-center gap-3 text-left md:text-right mt-4 md:mt-0 text-slate-500 dark:text-slate-400 text-sm">
              <button onClick={toggleTheme} className="p-2 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition print:hidden">
                {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              </button>
              <span>📍 Wichita, KS</span>
            </div>
          </div>
          <h2 className="text-2xl font-bold text-primary-600 dark:text-primary-400 mb-3">Academic work</h2>
          <p className="text-base leading-relaxed text-slate-700 dark:text-slate-400 max-w-3xl">
            I trained in flight dynamics and optimal control, and I now build AI systems and digital twins for physical engineering. These notes cover that coursework and the 2025 AIDA proposal I later built on.
          </p>
        </header>

        <section className="mb-10 academic-project">
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-baseline gap-1 mb-2">
            <h2 className="text-2xl font-bold text-primary-600 dark:text-primary-400">Flight control design</h2>
            <span className="text-sm text-slate-500 dark:text-slate-400 italic">2025</span>
          </div>
          <p className="text-sm leading-relaxed mb-3">
            I stabilized the longitudinal model of an unstable canard fighter from Roskam, which has an open-loop pole at 2.9. I designed an LQR to trim the aircraft in cruise, then a linear quadratic tracker to follow a constant 10 ft/s speed offset. I also set up a finite-time intercept of a 100 ft/s speed change with Pontryagin&apos;s minimum principle.
          </p>
          <p className="text-sm leading-relaxed mb-3">
            <strong>Tools:</strong> MATLAB
          </p>
          <p className="text-sm leading-relaxed mb-4">
            <strong>Key result:</strong> Closed-loop LQR poles all moved into the left half-plane, and the tracker settled within 10 seconds.
          </p>
          <figure className="academic-figure">
            <img
              src="/academic/flight-lqt.png"
              alt="LQT simulation tracking a 10 ft/s velocity reference, with angle of attack, pitch rate, pitch angle, and elevator deflection"
              className="w-full h-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-white"
            />
            <figcaption className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              LQT response tracking a 10 ft/s speed reference.
            </figcaption>
          </figure>
        </section>

        <section className="mb-10 academic-project">
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-baseline gap-1 mb-2">
            <h2 className="text-2xl font-bold text-primary-600 dark:text-primary-400">Mars lander powered descent</h2>
            <span className="text-sm text-slate-500 dark:text-slate-400 italic">2024</span>
          </div>
          <p className="text-sm leading-relaxed mb-3">
            I solved a minimum-fuel powered-descent problem for a Mars lander. I wrote the necessary conditions from Pontryagin&apos;s principle, including bang-bang thrust, then solved the free-final-time problem with trapezoidal collocation and <code className="text-[0.85em]">fmincon</code>. The lander starts at 1,500 m with a wet mass of 1,905 kg, and I constrained altitude to stay at or above zero.
          </p>
          <p className="text-sm leading-relaxed mb-3">
            <strong>Tools:</strong> MATLAB Optimization Toolbox
          </p>
          <p className="text-sm leading-relaxed mb-4">
            <strong>Key result:</strong> The numerical solution landed in 75 s with 46 kg of fuel remaining.
          </p>
          <figure className="academic-figure">
            <img
              src="/academic/mars-trajectory.png"
              alt="Altitude-constrained Mars lander trajectory in the X-Z plane, remaining above zero altitude until touchdown"
              className="w-full h-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-white"
            />
            <figcaption className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Altitude-constrained landing trajectory.
            </figcaption>
          </figure>
        </section>

        <section className="mb-10 academic-project">
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-baseline gap-1 mb-2">
            <h2 className="text-2xl font-bold text-primary-600 dark:text-primary-400">AIDA research proposal</h2>
            <span className="text-sm text-slate-500 dark:text-slate-400 italic">2025</span>
          </div>
          <p className="text-sm leading-relaxed mb-3">
            In 2025 I wrote a research proposal for AIDA, an LLM co-pilot with retrieval against flight manuals and procedures and a rule-based safety layer. I later built{' '}
            <a href="https://github.com/kushkoirala/AIDA" target="_blank" rel="noreferrer" className="text-primary-600 dark:text-primary-400 hover:underline">AIDA</a>
            {' '}as a simulation framework in which a local LLM issues flight commands, Bayesian intent checks those commands, and control barrier functions enforce envelope limits. I also built{' '}
            <a href="https://github.com/kushkoirala/FlightMind" target="_blank" rel="noreferrer" className="text-primary-600 dark:text-primary-400 hover:underline">FlightMind</a>
            , a from-scratch aviation language model.
          </p>
          <p className="text-sm leading-relaxed mb-3">
            <strong>Tools:</strong> Python, CUDA flight dynamics, and a 3D viewer for AIDA; a custom tokenizer, pretraining, and multi-GPU training for FlightMind.
          </p>
          <p className="text-sm leading-relaxed mb-4">
            <strong>Key result:</strong> AIDA completed simulated cross-country flights from SN65 to KHUT.
          </p>
          <figure className="academic-figure">
            <img
              src="/academic/aida-structure.png"
              alt="AIDA conceptual structure: interface, AI, retrieval and validation, decision engine, and flight-control interface"
              className="w-full max-w-xl mx-auto h-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-white"
            />
            <figcaption className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              AIDA proposal structure.
            </figcaption>
          </figure>
        </section>

        <section className="mb-10 academic-project">
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-baseline gap-1 mb-2">
            <h2 className="text-2xl font-bold text-primary-600 dark:text-primary-400">Turbofan takeoff jet noise</h2>
            <span className="text-sm text-slate-500 dark:text-slate-400 italic">M.S. project</span>
          </div>
          <p className="text-sm leading-relaxed mb-3">
            For my M.S. project I reverse-engineered an analytical cycle and jet-noise model for the Garrett TFE731-3 from basic engine specs, because no engineering model of the engine was available. I varied fan pressure ratio and compared the analytical takeoff noise with measured takeoff noise from Garrett&apos;s 1981 test report, Noise Characteristics of the Garrett TFE731-3A. The goal was to see how far my analytical model was from the measured test data.
          </p>
          <p className="text-sm leading-relaxed mb-3">
            <strong>Tools:</strong> Python.{' '}
            <a href="/AcousticsAnalysisTFE731.pdf" target="_blank" rel="noreferrer" className="text-primary-600 dark:text-primary-400 hover:underline">Project PDF</a>
          </p>
          <p className="text-sm leading-relaxed mb-4">
            <strong>Key result:</strong> My model predicted a low of 88.7 dB at a fan pressure ratio of 1.9, against 84 EPNdB measured at takeoff in Garrett&apos;s test report.
          </p>
          <figure className="academic-figure">
            <img
              src="/academic/acoustics-prf.png"
              alt="Bar chart of analytical sound intensity in dB versus fan pressure ratio from 1.5 to 2.0"
              className="w-full h-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-white"
            />
            <figcaption className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Analytical sound intensity versus fan pressure ratio.
            </figcaption>
          </figure>
        </section>

        <p className="text-sm text-slate-500 dark:text-slate-400 border-t border-slate-200 dark:border-slate-700 pt-4 mb-4">
          <a href="/" className="text-primary-600 dark:text-primary-400 hover:underline">Back to resume</a>
        </p>
      </div>
    </div>
  );
}

export default AcademicWork;
