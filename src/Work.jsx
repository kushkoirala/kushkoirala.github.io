import { useState } from 'react'
import { ArrowUpRight, Download, RotateCcw, Satellite, Server, Plane, Github, Linkedin, Mail } from 'lucide-react'
import './work.css'
import { practices, examples } from './knowledge.js'
import { turn } from './guide.js'

const email = 'kush.koirala@gmail.com'
const cases = [
  {
    name: 'Orbital compute', Icon: Satellite, question: 'How large must the radiator be?',
    controls: [['Waste heat', 'kW', 10, 100, 5, 40], ['Radiator temperature', 'K', 280, 360, 5, 320]],
    result: 'Emitting area', unit: 'm²', limit: 80, budget: '80 m² available',
    solve: (q, t) => 1000*q/(0.9*5.670374419e-8*t**4),
    model: 'A = Q / (εσT⁴). One emitting face, ε = 0.90, uniform temperature and a clear view of deep space. Absorbed sunlight, Earth radiation and thermal losses are excluded. The result is an optimistic lower bound.',
    decisions: ['The radiator fits on paper. I’d check the worst sun angle before committing to the panel layout.', 'The radiator exceeds the area budget. I’d check the electronics temperature limit before raising the loop temperature.'],
    verify: 'I’d take the panel geometry into a thermal model, add Earth and solar loads over an orbit, then compare predicted temperatures with a thermal-vacuum test.',
    scale: 'For a fleet, I’d give every compute module a heat budget and a defined coolant interface. A payload change would trigger a new orbital thermal analysis for each affected configuration.',
    evidence: 'My independent orbital computing study brought together spacecraft geometry, power, cooling and mission architecture. This example isolates one decision from that work.',
    prompt: 'How would you trade heat rejection against available power?'
  },
  {
    name: 'AI infrastructure', Icon: Server, question: 'Can the loop cool the rack?',
    controls: [['Heat to water', 'kW', 10, 100, 5, 40], ['Water temperature rise', '°C', 4, 20, 1, 10]],
    result: 'Water flow', unit: 'L/min', limit: 60, budget: '60 L/min available',
    solve: (q, dt) => 60*q/(4.18*dt),
    model: 'Flow = 60Q / (ρcₚΔT). Steady water flow, density 1 kg/L and heat capacity 4.18 kJ/(kg·K). This energy balance excludes pressure loss, pump curves and local hot spots.',
    decisions: ['The loop has enough nominal flow. I’d check the hottest cold plate and the pressure drop through its branch.', 'The rack needs more flow than the loop can supply. I’d compare parallel branches with a higher return temperature.'],
    verify: 'I’d instrument the inlet, outlet and individual branches. Compare measured heat removal with electrical load, then use CFD to investigate any hot spots that the bulk balance misses.',
    scale: 'At hall scale, I’d combine rack demand at the manifold, model a pump outage and make the flow and pressure limits part of the acceptance test for every rack supplier.',
    evidence: 'At Dassault Systèmes I lead virtual twin architecture for NVIDIA DSX AI infrastructure using CATIA Magic. This simplified example uses illustrative inputs.',
    prompt: 'What changes when the next rack generation doubles the heat load?'
  },
  {
    name: 'Flight controls', Icon: Plane, question: 'Will the turn fit the corridor?',
    controls: [['True airspeed', 'kt', 70, 150, 5, 100], ['Bank angle', '°', 10, 40, 1, 25]],
    result: 'Turn radius', unit: 'm', limit: 600, budget: '600 m radius limit',
    solve: (v, b) => (v*1852/3600)**2/(9.80665*Math.tan(b*Math.PI/180)),
    model: 'R = V² / (g tan φ). Ideal coordinated level turn in still air, constant speed and instantaneous roll-in. This teaching model omits aircraft limits, terrain and wind. For simulation only.',
    decisions: ['The ideal arc fits. I’d replay it with roll delay and a crosswind to measure how far the track moves.', 'The ideal arc crosses the boundary. I’d ask the planner for a different path and test how it handles an infeasible command.'],
    verify: 'I’d compare commanded and actual tracks in simulation, inject late commands and wind, and record the maximum cross-track error and any envelope violations.',
    scale: 'I’d turn each failure into a replayable test. Every controller or language-model update would run against the same scenarios before the team reviews the differences.',
    evidence: 'In AIDA, my independent flight simulation project, a language model translated instructions for a 17-phase autopilot. A simulated Cessna 172 flew 31 nautical miles from SN65 to KHUT.',
    prompt: 'Where would you draw the line between pilot intent and autopilot authority?'
  }
]

const series = n => Array.from({ length: n }, (_, i) => i)
function Drawing({ id, ratio, inputs }) {
  const length = ratio <= 1 ? 65 + 115 * ratio : 180 + 27 * (1 - 1/ratio)
  const r = 100 * (ratio <= 1 ? ratio : 1 + .42 * (1 - 1/ratio))
  return <svg className="drawing" viewBox="0 0 620 350" role="img" aria-label={['Orbital computer with two variable radiator wings','Server racks with a circulating water loop','Overhead turn path against a dashed radius limit'][id]}>
    <defs>
      <pattern id="cells" width="22" height="16" patternUnits="userSpaceOnUse"><rect width="22" height="16" fill="#1e455b" stroke="#87b4c6" strokeWidth=".65"/><path d="M0 8h22M11 0v16" stroke="#6793a8" strokeWidth=".45"/></pattern>
      <pattern id="fins" width="9" height="9" patternUnits="userSpaceOnUse"><rect width="9" height="9" fill="#b64c28"/><path d="M2 0v9M5 0v9" stroke="#ffb173" strokeWidth="1.4"/></pattern>
      <linearGradient id="metal"><stop stopColor="#f5faf8"/><stop offset=".5" stopColor="#a9c1d1"/><stop offset="1" stopColor="#6d8fa6"/></linearGradient>
    </defs>
    {id===0 && <g transform="translate(310 175) rotate(-17)" stroke="#d7e6ec" fill="none">
      <g transform="skewX(25) scale(1 .76)">
        {[-1,1].map(s=><g key={s} transform={'scale('+s+' '+s+')'}>
          <path d="M0 0H80M0 0V75" strokeWidth="9" stroke="#7194ac"/>
          <rect x="-54" y="66" width="108" height="112" fill="url(#cells)" strokeWidth="2"/>
          <path d="M0 66V178M-54 122H54" strokeWidth="2"/>
          <rect x="65" y="-48" width={length} height="96" fill="url(#fins)" stroke="#ffb581" strokeWidth="2"/>
          {series(4).map(i=><path key={i} d={'M'+(65+length*i/4)+' -48v96'} stroke="#ffd4a1" strokeWidth="2"/>)}
          <path d={'M65 -42h'+(length-6)+'v84H65M65 0h'+length} stroke="#ffe1bd" strokeWidth="2"/>
          <path d={'M65 -61h'+length+'m0 -5v10M65 -66v10'} stroke="#fb9a65"/>
        </g>)}
        <path d="M-48 -56H48V56H-48Z" fill="#517389"/>
        <path d="M-48 -56l-12 -18H36l12 18M-48 -56l-12 -18V38l12 18" fill="#87a9be"/>
        {series(7).map(i=><rect key={i} x="-39" y={-48+i*14} width="78" height="10" fill="url(#metal)"/>)}
      </g>
      <path d="M-12 -15L-41 -55" strokeWidth="7"/><ellipse cx="-43" cy="-59" rx="32" ry="14" fill="url(#metal)" transform="rotate(-28 -43 -59)"/><path d="M-70 -46L-54 -83L-16 -72M-43 -59L-54 -83"/><circle cx="-54" cy="-83" r="4" fill="white"/>
    </g>}
    {id===1 && <g stroke="#94bbcf">
      {series(4).map(i=><g key={i} transform={'translate('+(100+i*99)+' 78)'}>
        <path d="M0 0l26 -18h79L79 0Z" fill="#85a7ba"/><path d="M79 0l26 -18v180l-26 18Z" fill="#30516a"/>
        <rect width="79" height="180" fill="#17374b"/>
        {series(12).map(j=><g key={j}><rect x="6" y={6+j*14} width="66" height="10" fill="url(#cells)"/><circle cx="64" cy={11+j*14} r="2" fill={j<Math.ceil(inputs[0]*.12)?'#ff8b51':'#87becd'} stroke="none"/></g>)}
        <path d="M18 277V175H9V8" transform="translate(0 0) scale(1 .8)" stroke="#60d7ff" fill="none" strokeWidth="3"/><path d="M70 177V-32" stroke="#ff9565" strokeWidth="3"/>
      </g>)}
      <path d="M118 300H537V46H170" fill="none" stroke="#789aaa" strokeWidth="8"/><path className="flow" style={{animationDuration:1/ratio+'s'}} d="M118 300H537V46H170" fill="none" stroke="#fff" strokeDasharray="8 22" strokeWidth="3"/>
    </g>}
    {id===2 && <g transform="translate(310 175)" fill="none">
      <circle r="100" stroke="#b4d0dd" strokeDasharray="5 6"/>
      <circle r={r} stroke="#ff925a" strokeWidth="3"/>
      <path d={'M0 0H'+r+'M-7 0h14M0 -7v14'} stroke="white"/>
      <path transform={'translate('+r+' 0)'} d="M0 -27Q5 -26 4 -6L30 4V9L4 5L3 19L11 23V26L0 24L-11 26V23L-3 19L-4 5L-30 9V4L-4 -6Q-5 -26 0 -27" fill="white"/>
    </g>}
  </svg>
}

const links = [
  ['01', 'From the shop floor to aircraft release', 'Etezazi Industries · Duncan Aviation · Safran', 'I ran shop-floor IT connecting ERP and CNC equipment, designed Falcon cabin modifications, then led the Z300 aircraft seat through engineering release and FAA certification readiness. That sequence shapes my first question about any design change. How will the person building the part know they have the right revision?'],
  ['02', 'From a customer problem to a deployment', 'Dassault Systèmes · Global Solution Architect', 'I’ve managed teams of 10 solution architects and helped close enterprise software deals. Three years embedded at Boeing taught me to follow a change across engineering, compliance and certification. My work with Textron Aviation, Tesla, Rivian and NVIDIA spans different products, tools and release processes.'],
  ['03', 'From a prototype to a repeatable workflow', 'PackScale · Independent project', 'I built PackScale to explore how agents can work with requirements, geometry and simulation. It connects a React and Three.js interface to Python services and solvers including OpenFOAM, CalculiX and OpenModelica. The question I keep coming back to is whether another engineer can reproduce the result.'],
  ['04', 'From pilot intent to a flight path', 'AIDA · Independent simulation', cases[2].evidence]
]
const defaults = c => c.controls.map(row=>row[5])
const blank = () => cases.map(()=>[false,false])
const starters = ['Engineering methodology', 'OCS-002', 'Cool a 60 kW rack', 'Reject 40 kW in orbit', 'Simulate a turn at 100 kt', 'Trace a manufacturing revision']
function Guide({session, ask, clear}) {
  const [draft,setDraft]=useState('')
  const {history, response}=session
  const entry=history.at(-1)
  const proof=response?.proof
  function submit(text) {
    if(!text.trim()) return
    ask(text.trim())
    setDraft('')
  }
  return <section className="guide" aria-label="Engineering conversation">
    <div className="row"><h2>What are you trying to build?</h2>
      {entry && <button onClick={()=>{clear();setDraft('')}}>Start over</button>}</div>
    <p className="local">Interactive guide · Local rules, no AI service. Use illustrative inputs only.</p>
    <details className="practice"><summary>Explore eight engineering decisions</summary>
      <p className="local">A working interpretation of Kushal’s approach. Choose a decision to see the work behind it.</p>
      <div className="prompts">{practices.map(m=><button key={m.id} onClick={e=>{e.currentTarget.closest('details').open=false;submit(m.label)}}>{m.label} · {examples(m.id).length}</button>)}</div>
    </details>
    {history.length>1 && <details><summary>Earlier turns ({history.length-1})</summary>{history.slice(0,-1).map(([q,a],i)=><div key={i}><b>{q}</b><p>{a}</p></div>)}</details>}
    <div aria-live="polite">{entry && <div className="exchange">
      <div><b>{entry[0]}</b><p>{entry[1]}</p>
      {response.topic!=null && response.topic<3 && !response.unavailable && <a href="#choices">Inspect the model ↓</a>}</div>
      {proof && <aside><div className="eyebrow">{proof.item.status}</div>
        <b>{proof.item.label}</b><p>{proof.item.fact}</p>
        <small>{proof.item.limit}</small>
        {proof.item.id==='aida' && <a href="https://github.com/kushkoirala/AIDA">Explore AIDA ↗</a>}
        <details key={proof.item.id+proof.method.id}><summary>Why this example?</summary>
          <p><b>{proof.method.label}</b>{proof.method.question}</p>
          <p>Decision record · {proof.method.exit}</p>
          <div className="prompts">{proof.related.map(n=><button key={n.id} onClick={()=>submit(n.label)}>{n.label} ↗</button>)}</div>
        </details>
      </aside>}
    </div>}</div>
    <form onSubmit={e=>{e.preventDefault();submit(draft)}}>
      <input aria-label="Engineering challenge or follow-up" maxLength={500} autoComplete="off" placeholder={entry?'Add a constraint or ask a follow-up…':'Describe a challenge or try an example below…'} value={draft} onChange={e=>setDraft(e.target.value)}/>
      <button disabled={!draft.trim()}>{entry?'Reply':'Explore'} →</button>
    </form>
    <div className="prompts">{(response?.prompts || starters).map(p=><button key={p} onClick={()=>submit(p)}>{p}</button>)}</div>
    {entry && <a className="handoff" href={'mailto:'+email+'?subject=Engineering%20challenge&body='+encodeURIComponent('Hi Kushal,\n\n'+history.slice(-3).map(([q,a])=>q+'\nGuide: '+a).join('\n\n'))}>Draft an email to Kushal with up to three recent turns ↗</a>}
  </section>
}

function Work() {
  const [session,setSession]=useState({history:[],known:blank()})
  const [id, setId] = useState(0)
  const [values, setValues] = useState(()=>cases.map(defaults))
  const [stage, setStage] = useState(0)
  const c = cases[id], inputs = values[id]
  const units = session.response?.topic===id && session.response?.count || 100
  const result = c.solve(...inputs), ratio = result/c.limit
  const fmt = n => n.toFixed(1)
  const summary = c.controls.map(([name,unit],i)=>name+' '+inputs[i]+' '+unit).join(', ')+' → '+fmt(result)+' '+c.unit
  const mail = 'mailto:'+email+'?subject='+encodeURIComponent('Engineering discussion — '+c.name)+'&body='+encodeURIComponent('Hi Kushal,\n\nI tried the '+c.name+' example. '+summary+'.\n\n'+c.prompt+'\n\nHere’s the challenge I’m working on…')
  function ask(text) {
    const response=turn(text,{...session.response, values, known:session.known},cases)
    setSession({response,known:response.known,history:[...session.history,[text,response.reply]].slice(-12)})
    setValues(response.values)
    if(response.topic!=null && response.topic<3 && !response.unavailable){
      setId(response.topic)
      setStage(response.stage)
    }
  }
  function clear(){
    setSession({history:[],known:blank()})
    setId(0)
    setStage(0)
    setValues(cases.map(defaults))
  }
  function change(index, value) {
    setSession(s=>({...s,known:s.known.map((row,i)=>row.map((v,j)=> v || ((i===id || (i<2 && id<2 && index===0)) && j===index))),response:s.response?{...s.response,topic:id,focus:null,pending:null,count:null,prompts:null}:null}))
    setValues(previous=>previous.map((row,i)=>row.map((x,j)=> (i===id || (i<2 && id<2 && index===0)) && j===index ? value : x)))
  }
  return <main className="work print:hidden">
    <nav><a className="identity" href="#top"><span>KK</span>Kushal Koirala</a>
      <a className="history" href="#experience">Experience</a>
      <button onClick={()=>window.print()}><Download size={16}/>Export PDF</button>
      <a className="contact" href={'mailto:'+email}>Let’s talk <ArrowUpRight size={16}/></a>
    </nav>
    <div className="intro" id="top">
      <div><div className="eyebrow">Aerospace engineer  /  Global Solution Architect</div>
      <h1>Engineering generalist<span>.</span></h1></div>
      <p>I take a problem from the first calculation to the software, tests and teams it takes to deploy it. Try a design decision with me.</p>
    </div>
    <Guide session={session} ask={ask} clear={clear}/>
    <div id="choices" className="choices" role="group" aria-label="Engineering challenges">
      {cases.map((item,i)=><button key={item.name} aria-pressed={i===id} onClick={()=>{setId(i); setStage(0); setSession(s=>({...s,response:{...s.response,topic:i,focus:null,pending:null,count:null,prompts:null}}))}}><item.Icon size={20}/>{item.name}</button>)}
    </div>
    <div className="bench">
      <div className="blueprint">
        <div className="caption"><span>FIG. 0{id+1}  /  {['Radiator layout','Rack cooling','Turn geometry'][id]}</span><span>Not to scale</span></div>
        <Drawing id={id} ratio={ratio} inputs={inputs}/>
        <div className="caption bottom"><span>● {['Radiators','Warm return','Flight path'][id]}</span><span>{['Solar arrays','Cold supply','Radius limit'][id]}</span></div>
      </div>
      <section className="panel">
        <div className="row"><span className="eyebrow">Change the inputs</span><button onClick={()=>c.controls.forEach((row,i)=>change(i,row[5]))}><RotateCcw size={14}/>Reset</button></div>
        <h2>{c.question}</h2>
        {c.controls.map(([name,unit,min,max,step],i)=><label key={name}><span className="row">{name}<b>{inputs[i]} {unit}</b></span>
          <input type="range" min={min} max={max} step={step} value={inputs[i]} aria-label={name} aria-valuetext={inputs[i]+' '+unit} onChange={e=>change(i,+e.target.value)}/></label>)}
        <div className="answer" aria-live="polite"><div className="row">{c.result}<strong>{fmt(result)} <small>{c.unit}</small></strong></div>
        <div className="row">{c.budget}<b style={{color:ratio>1?'#ae3814':'#17604c'}}>{fmt(Math.abs(result-c.limit))} {c.unit} {ratio>1?'over':'spare'}</b></div></div>
        <details key={id}><summary>Equation and assumptions</summary><p>{c.model} All budgets are illustrative.</p></details>
        {id<2 && <button className="compare" onClick={()=>{
          setSession(s=>({...s,response:{...s.response,topic:1-id,focus:null,pending:null,count:null,prompts:null}}))
          setId(1-id)
          setStage(0)
          document.getElementById('choices').scrollIntoView({block:'nearest'})
        }}>Try {inputs[0]} kW {id===0?'in a data center':'in orbit'} →</button>}
      </section>
    </div>
    <section className="reason">
      <div><h2>How I’d approach it</h2><div className="stages">{['Design','Verify','Scale'].map((s,i)=><button key={s} aria-pressed={i===stage} onClick={()=>setStage(i)}>{s}</button>)}</div></div>
      <div><p>{[c.decisions[Number(ratio>1)],c.verify,(id===0 ? "Across "+units+" identical spacecraft, that’s "+fmt(result*units)+" m² of emitting surface. " : id===1 ? "For "+units+" racks at this load, the total is "+fmt(result*units)+" L/min. " : "")+c.scale][stage]}</p>
      <p className="proof">{c.evidence}</p>
      <a href={mail}>Discuss this scenario <ArrowUpRight size={17}/></a></div>
    </section>
    <section id="experience">
      <div className="eyebrow">Experience  /  Wichita, Kansas</div>
      <h2>Where I learned to connect the pieces</h2>
      {links.map(([n,title,org,body])=><details key={n}><summary><span>{n}</span><b>{title}</b><small>{org}</small></summary><p>{body}</p>
      {n==='04' && <div className="sources"><a href="https://www.youtube.com/watch?v=NKPKqAlc9Z4">Watch the flight ↗</a><a href="https://github.com/kushkoirala/AIDA">Read the code ↗</a></div>}</details>)}
      <details><summary><span>05</span><b>Aerospace engineering</b><small>Wichita State University · M.S. 2024 · B.S. 2012</small></summary>
      <div className="sources"><a href="https://kushkoirala.github.io/AcousticsAnalysisTFE731.pdf">Turbofan acoustics ↗</a><a href="https://kushkoirala.github.io/Final%20Report-PropShox.pdf">Udaan aircraft design ↗</a></div></details>
    </section>
    <footer><h2>What are you trying to build?</h2><div className="sources"><a href={'mailto:'+email}><Mail size={18}/>{email}</a><a href="https://github.com/kushkoirala"><Github size={18}/>GitHub</a><a href="https://linkedin.com/in/kushal-koirala-250125341"><Linkedin size={18}/>LinkedIn</a></div></footer>
  </main>
}
export default Work
