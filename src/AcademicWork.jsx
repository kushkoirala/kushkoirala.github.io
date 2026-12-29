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
            I trained in flight dynamics and optimal control, and I now build AI systems and digital twins for physical engineering. The notes below are from that coursework and from the research proposal that led to the AIDA and FlightMind work I later built. I wrote these summaries from my own reports. Figures are cropped from those documents.
          </p>
        </header>

        <section className="mb-10 academic-project">
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-baseline gap-1 mb-2">
            <h2 className="text-2xl font-bold text-primary-600 dark:text-primary-400">Flight control design</h2>
            <span className="text-sm text-slate-500 dark:text-slate-400 italic">2025</span>
          </div>
          <p className="text-sm leading-relaxed mb-3">
            I stabilized the longitudinal model of an unstable canard fighter taken from Roskam. The open-loop model has a pole at 2.8993. I designed an LQR to trim the aircraft in cruise. From a 0.1 rad (5.7°) angle-of-attack initial condition, the closed-loop response returned to trim. I then built a linear quadratic tracker so the aircraft could follow a constant 10 ft/s speed offset; the report shows the tracker settling within 10 seconds. I also set up a finite-time intercept of a 100 ft/s speed change with Pontryagin&apos;s minimum principle.
          </p>
          <p className="text-sm leading-relaxed mb-3">
            <strong>Tools:</strong> MATLAB, including the LQR solver for the Riccati equation and the tracking and intercept simulations.
          </p>
          <p className="text-sm leading-relaxed mb-4">
            <strong>Key result:</strong> LQR moved every closed-loop pole into the left half-plane, and the LQT tracked the 10 ft/s reference.
          </p>
          <figure className="academic-figure">
            <img
              src="/academic/flight-lqt.png"
              alt="LQT simulation tracking a 10 ft/s velocity reference, with angle of attack, pitch rate, pitch angle, and elevator deflection"
              className="w-full h-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-white"
            />
            <figcaption className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              LQT response tracking a 10 ft/s speed reference. Cropped from my flight control report.
            </figcaption>
          </figure>
        </section>

        <section className="mb-10 academic-project">
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-baseline gap-1 mb-2">
            <h2 className="text-2xl font-bold text-primary-600 dark:text-primary-400">Mars lander powered descent</h2>
            <span className="text-sm text-slate-500 dark:text-slate-400 italic">2024</span>
          </div>
          <p className="text-sm leading-relaxed mb-3">
            I worked a minimum-fuel powered-descent problem for a Mars lander. I wrote the necessary conditions from Pontryagin&apos;s principle, including the bang-bang thrust structure, then solved the free-final-time problem in MATLAB with trapezoidal collocation and <code className="text-[0.85em]">fmincon</code>. The lander starts at 1,500 m altitude with a wet mass of 1,905 kg. Without an altitude constraint, the trajectory went below the surface. I then required altitude to stay at or above zero.
          </p>
          <p className="text-sm leading-relaxed mb-3">
            <strong>Tools:</strong> MATLAB Optimization Toolbox. For the later glide-slope case I also tried CasADi with IPOPT in Python.
          </p>
          <p className="text-sm leading-relaxed mb-4">
            <strong>Key result:</strong> With the altitude constraint, the numerical solution landed in 75.33 s with 46.35 kg of fuel remaining. I also wrote the optimality conditions for a 4° glide-slope cone; the solvers I tried did not converge on that case.
          </p>
          <figure className="academic-figure">
            <img
              src="/academic/mars-trajectory.png"
              alt="Altitude-constrained Mars lander trajectory in the X-Z plane, remaining above zero altitude until touchdown"
              className="w-full h-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-white"
            />
            <figcaption className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Front view of the altitude-constrained landing trajectory. Cropped from my Mars lander report.
            </figcaption>
          </figure>
        </section>

        <section className="mb-10 academic-project">
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-baseline gap-1 mb-2">
            <h2 className="text-2xl font-bold text-primary-600 dark:text-primary-400">AIDA research proposal</h2>
            <span className="text-sm text-slate-500 dark:text-slate-400 italic">2025</span>
          </div>
          <p className="text-sm leading-relaxed mb-3">
            I wrote a research proposal for AIDA, an LLM co-pilot with retrieval, validation against flight manuals and procedures, and a rule-based safety layer. That document is a concept. It describes an architecture in which a local language model interprets pilot and ATC input, a validation step checks the suggestion against domain knowledge, and a fail-safe can override a high-risk command.
          </p>
          <p className="text-sm leading-relaxed mb-3">
            I later built related systems. The public{' '}
            <a href="https://github.com/kushkoirala/AIDA" target="_blank" rel="noreferrer" className="text-primary-600 dark:text-primary-400 hover:underline">AIDA</a>
            {' '}README describes a simulation framework in which a local xLAM-2-8B model issues flight commands, Bayesian intent checks those commands, and control barrier functions enforce envelope limits. It reports simulated cross-country flights from SN65 to KHUT. The public{' '}
            <a href="https://github.com/kushkoirala/FlightMind" target="_blank" rel="noreferrer" className="text-primary-600 dark:text-primary-400 hover:underline">FlightMind</a>
            {' '}README describes a from-scratch aviation language model trained at 50M and 956M parameters. FlightMind did not go into AIDA, which still runs Llama 8B.
          </p>
          <p className="text-sm leading-relaxed mb-3">
            <strong>Tools:</strong> The proposal is a written architecture. The later AIDA system, as documented in its README, uses Python, a local LLM, CUDA flight dynamics, and a 3D viewer. FlightMind uses a custom tokenizer, pretraining, and multi-GPU training.
          </p>
          <p className="text-sm leading-relaxed mb-4">
            <strong>Key result:</strong> The proposal set the co-pilot-plus-safety-checks idea. The built AIDA README reports a working simulated copilot loop; FlightMind records what I learned from training a domain model, including that the 956M run overfit on a thin corpus.
          </p>
          <figure className="academic-figure">
            <img
              src="/academic/aida-structure.png"
              alt="AIDA conceptual structure: interface, AI, retrieval and validation, decision engine, and flight-control interface"
              className="w-full max-w-xl mx-auto h-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-white"
            />
            <figcaption className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              High-level conceptual structure from the 2025 AIDA proposal.
            </figcaption>
          </figure>
        </section>

        <section className="mb-10 academic-project">
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-baseline gap-1 mb-2">
            <h2 className="text-2xl font-bold text-primary-600 dark:text-primary-400">Turbofan takeoff jet noise</h2>
            <span className="text-sm text-slate-500 dark:text-slate-400 italic">M.S. project</span>
          </div>
          <p className="text-sm leading-relaxed mb-3">
            For my M.S. project I modeled takeoff jet noise for the Garrett TFE731-3. I used a modified Brayton cycle to estimate core and fan exhaust velocities from engine parameters, including 3,700 lb thrust, a 28.2 in fan diameter, and a bypass ratio of 2.8. I then converted those velocities and nozzle areas to sound intensity at a 450 m sideline reference. I varied fan pressure ratio from 1.5 to 2.0.
          </p>
          <p className="text-sm leading-relaxed mb-3">
            <strong>Tools:</strong> Python for the cycle and noise calculation. The slides are in the{' '}
            <a href="/AcousticsAnalysisTFE731.pdf" target="_blank" rel="noreferrer" className="text-primary-600 dark:text-primary-400 hover:underline">project PDF</a>.
          </p>
          <p className="text-sm leading-relaxed mb-4">
            <strong>Key result:</strong> The lowest analytical sound intensity was 88.7150 dB at a fan pressure ratio of 1.9. I compared the analytical dB results with Garrett&apos;s published takeoff value of 84.0 EPNdB for the TFE731-3A in a Learjet 50. dB and EPNdB are different metrics, and the comparison showed a gap between the idealized jet-noise model and the published certification number.
          </p>
          <figure className="academic-figure">
            <img
              src="/academic/acoustics-prf.png"
              alt="Bar chart of analytical sound intensity in dB versus fan pressure ratio from 1.5 to 2.0"
              className="w-full h-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-white"
            />
            <figcaption className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Analytical sound intensity in dB versus fan pressure ratio. The orange line on the original chart marks Garrett&apos;s published takeoff value of 84.0 EPNdB, which is a different metric from the dB bars. Cropped from my acoustics slides.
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
