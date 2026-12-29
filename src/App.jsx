import { useState, useEffect } from 'react';
import { Linkedin, X, Sun, Moon, Github } from 'lucide-react';
import UniversalModal from './components/UniversalModal';

function App() {
  const [modalData, setModalData] = useState({ isOpen: false, url: '', title: '' });
  const [theme, setTheme] = useState('dark');

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  };

  // If you host PDFs on GitHub, use the Raw Link.
  // If you put them in the 'public' folder, use the relative path (e.g., window.location.origin + '/report.pdf')
  const openPdf = (e, filename, title) => {
    e.preventDefault();
    // Assuming files are in the public folder
    const fullUrl = `${window.location.origin}/${filename}`;
    setModalData({ isOpen: true, url: fullUrl, title });
  };

  return (
    <div className="min-h-screen bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-300">
      <div className="max-w-4xl mx-auto px-8 py-6 font-sans resume-shell text-base print:max-w-5xl print:px-8 print:pt-8">

      {/* HEADER */}
      <header className="mb-6 border-b border-slate-200 dark:border-slate-700 pb-4">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-4">
          <div>
            <h1 className="text-4xl font-bold text-primary-600 dark:text-primary-400 mb-2">Kushal Koirala</h1>
            {/* Social Media Icons */}
            <div className="flex gap-3 mt-2">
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
        <p className="text-base leading-relaxed text-slate-700 dark:text-slate-400 max-w-2xl">
          <strong>Aerospace Engineer &amp; Global Solution Architect at Dassault Systèmes.</strong> Building virtual twins of Aircrafts, Cars and AI Factories & operating agents inside those twins.
        </p>
        <button onClick={() => window.print()} className="mt-4 px-4 py-2 bg-primary-600 text-white text-sm font-medium rounded hover:bg-primary-700 transition print:hidden">
          Print Resume
        </button>
      </header>

      {/* TECHNICAL SKILLS */}
      <section className="mb-6">
        <div className="flex flex-wrap gap-2 text-sm">
          <span className="px-3 py-1 bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 rounded-full font-medium">LLM Agents</span>
          <span className="px-3 py-1 bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 rounded-full font-medium">RAG / Hybrid Search</span>
          <span className="px-3 py-1 bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 rounded-full font-medium">Edge / Local LLMs</span>
          <span className="px-3 py-1 bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 rounded-full font-medium">PyTorch</span>
          <span className="px-3 py-1 bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 rounded-full font-medium">Python</span>
          <span className="px-3 py-1 bg-purple-100 dark:bg-purple-900/50 text-purple-700 dark:text-purple-300 rounded-full font-medium">CUDA / CuPy</span>
          <span className="px-3 py-1 bg-purple-100 dark:bg-purple-900/50 text-purple-700 dark:text-purple-300 rounded-full font-medium">CFD / FEA</span>
          <span className="px-3 py-1 bg-purple-100 dark:bg-purple-900/50 text-purple-700 dark:text-purple-300 rounded-full font-medium">Flight Control</span>
          <span className="px-3 py-1 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-full font-medium">Digital Twins</span>
        </div>
      </section>

      {/* EXPERIENCE */}
      <section className="mb-8">
        <h2 className="text-2xl font-bold text-primary-600 dark:text-primary-400 border-b border-slate-200 dark:border-slate-700 pb-1 mb-4">Professional Experience</h2>

        {/* Dassault */}
        <div className="mb-6 break-inside-avoid">
          <div className="flex justify-between items-baseline mb-1">
            <div>
              <h3 className="font-bold text-lg">Global Solution Architect <span className="font-normal text-slate-600 dark:text-slate-400 ml-1">@ Dassault Systèmes</span></h3>
            </div>
            <span className="text-sm text-slate-500 dark:text-slate-400 italic">July 2018 – Present</span>
          </div>
          <ul className="list-disc pl-4 space-y-1 text-slate-800 dark:text-slate-300 text-sm">
            <li><strong>Vertiv AI Factory :</strong> Global Architect for the virtual twin of the SmartRun and OneCore AI Factory.</li>
            <li><strong>NVIDIA DSX AI Factory :</strong> Global Architect for the virtual twin of the next-generation DSX Vera Rubin AI Factories.</li>
            <li><strong>Boeing (3 yrs, embedded):</strong> Supported digital transformation through engineering-process modernization, automation, and platform adoption.Compliance and Certification.</li>
            <li><strong>Strategic customers:</strong> Solution architecture across simulation, systems modeling, and enterprise integration for Tesla, Rivian, Textron Aviation, and the U.S. Air Force.</li>
          </ul>
        </div>

        {/* Safran */}
        <div className="mb-6 break-inside-avoid">
          <div className="flex justify-between items-baseline mb-1">
            <div>
              <h3 className="font-bold text-lg">Engineering Drafter → Lead Engineer → Solution Architect <span className="font-normal text-slate-600 dark:text-slate-400 ml-1">@ SAFRAN (Zodiac Aerospace)</span></h3>
            </div>
            <span className="text-sm text-slate-500 dark:text-slate-400 italic">Dec 2012 – July 2018</span>
          </div>
          <ul className="list-disc pl-4 space-y-1 text-slate-800 dark:text-slate-300 text-sm">
            <li><strong>Z300 seats, Lead Engineer:</strong> Started on the Pro/E → CATIA V5 transformation, then led the Zodiac Z300 aircraft seat to engineering release and FAA certification readiness.</li>
            <li><strong>CAD &amp; process automation:</strong> Drove Model-Based Definition (3D PMI + GD&T) and SmarTeam data/process standardization across engineering, advancing to Solution Architect.</li>
          </ul>
        </div>

        {/* Duncan */}
        <div className="mb-6 break-inside-avoid">
          <div className="flex justify-between items-baseline mb-1">
            <div>
              <h3 className="font-bold text-lg">Contract Design Engineer <span className="font-normal text-slate-600 dark:text-slate-400 ml-1">@ Duncan Aviation</span></h3>
            </div>
            <span className="text-sm text-slate-500 dark:text-slate-400 italic">Aug 2012 – Nov 2012</span>
          </div>
          <ul className="list-disc pl-4 space-y-1 text-slate-800 dark:text-slate-300 text-sm">
            <li><strong>VIP cabin design:</strong> Designed Dassault Falcon Jet VIP interior modifications in CATIA V5, managing ECOs and cabin-integration release in SmarTeam.</li>
          </ul>
        </div>

        {/* Early career: Robtronix + Etezazi */}
        <div className="mb-6 break-inside-avoid">
          <div className="flex justify-between items-baseline mb-1">
            <div>
              <h3 className="font-bold text-lg">Co-Founder &amp; IT / Manufacturing Systems <span className="font-normal text-slate-600 dark:text-slate-400 ml-1">@ Robtronix &amp; Etezazi Industries</span></h3>
            </div>
            <span className="text-sm text-slate-500 dark:text-slate-400 italic">2008 – 2012</span>
          </div>
          <ul className="list-disc pl-4 space-y-1 text-slate-800 dark:text-slate-300 text-sm">
            <li>Co-founded <strong>Robtronix</strong> (laptop refurb and IT retail/repair) and ran shop-floor IT at <strong>Etezazi Industries</strong> (networking, JobBOSS ERP, CNC code-loading Wi-Fi, FARO metrology) while completing my B.S.</li>
          </ul>
        </div>
      </section>

      {/* EDUCATION */}
      <section className="mb-8 break-inside-avoid">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-700 pb-1 mb-4">
          <h2 className="text-2xl font-bold text-primary-600 dark:text-primary-400">Education</h2>
          <a
            href="/academic/"
            className="education-academic-link inline-flex items-center gap-1.5 rounded-lg bg-primary-600 px-3 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-primary-700 transition"
          >
            Academic work <span aria-hidden="true">&rarr;</span>
          </a>
        </div>

        <div className="mb-3">
          <div className="flex justify-between items-baseline mb-1">
            <div>
              <h3 className="font-bold text-lg">
                <a href="https://www.wichita.edu" target="_blank" rel="noreferrer" className="hover:text-primary-600 dark:hover:text-primary-400 hover:underline">Wichita State University, Wichita KS</a>
              </h3>
            </div>
          </div>

          <div className="mb-3">
            <h3 className="font-bold text-lg">Doctoral study (PhD), Nonlinear Dynamics and Flight Control (degree not completed)</h3>
            <ul className="list-disc pl-4 mt-1 text-sm text-slate-800 dark:text-slate-300 space-y-1">
              <li><strong>Coursework:</strong> Flight Control Systems Design II, Linear Systems, Optimal Control, Complex/Vector Analysis.</li>
            </ul>
          </div>

          <div className="mb-3">
            <div className="flex justify-between items-baseline mb-1">
              <div>
                <h3 className="font-bold text-lg">M.S. Aerospace Engineering, Flight Dynamics &amp; Control</h3>
              </div>
              <span className="text-sm text-slate-500 dark:text-slate-400">May 2024</span>
            </div>
            <ul className="list-disc pl-4 mt-1 text-sm text-slate-800 dark:text-slate-300 space-y-1">
              <li><strong>Coursework:</strong> Modern Flight Control System Design I, Advanced Flight Dynamics I, Neural Networks Modeling &amp; Control, Applied Jet Propulsion, and Guidance, Navigation &amp; Control.</li>
              <li><strong>Project:</strong> <a href="#" onClick={(e) => openPdf(e, 'AcousticsAnalysisTFE731.pdf', 'Acoustic Analysis')} className="text-primary-600 dark:text-primary-400 hover:underline">Jet noise prediction model</a> (Python/MATLAB) for turbofan takeoff acoustics, validated against lab data.</li>
            </ul>
          </div>

          <div>
            <div className="flex justify-between items-baseline mb-1">
              <div>
                <h3 className="font-bold text-lg">B.S. Aerospace Engineering</h3>
              </div>
              <span className="text-sm text-slate-500 dark:text-slate-400">May 2012</span>
            </div>
            <ul className="list-disc pl-4 mt-1 text-sm text-slate-800 dark:text-slate-300 space-y-1">
              <li><strong>Capstone:</strong> <a href="#" onClick={(e) => openPdf(e, 'Final Report-PropShox.pdf', 'Udaan Aircraft')} className="text-primary-600 dark:text-primary-400 hover:underline">Udaan</a>: designed, built, and flew the aircraft, with wind-tunnel testing and propulsion integration.</li>
            </ul>
          </div>
        </div>
      </section>

      {/* PERSONAL PROJECTS */}
      <section className="mb-8 personal-projects">
        <p className="text-sm text-slate-700 dark:text-slate-300">
          Personal projects:{' '}
          <a href="https://github.com/kushkoirala" target="_blank" rel="noreferrer" className="text-primary-600 dark:text-primary-400 hover:underline">github.com/kushkoirala</a>
          {' '}(
          <a href="https://github.com/kushkoirala/FlightMind" target="_blank" rel="noreferrer" className="text-primary-600 dark:text-primary-400 hover:underline">FlightMind</a>
          {' and '}
          <a href="https://github.com/kushkoirala/AIDA" target="_blank" rel="noreferrer" className="text-primary-600 dark:text-primary-400 hover:underline">AIDA</a>
          )
        </p>
      </section>

      {/* MODAL */}
      <UniversalModal 
        isOpen={modalData.isOpen} 
        url={modalData.url} 
        title={modalData.title}
        onClose={() => setModalData({ ...modalData, isOpen: false })} 
      />
    </div>
  </div>
  );
}

export default App;
