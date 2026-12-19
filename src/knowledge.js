// Public portfolio facts and inferred decision rules. No raw conversation retrieval.
const methods = [
  ['frame','Define the decision','What outcome is essential, and what fallback would still make the project worthwhile?', 'Write down the preferred outcome, the hard limit and the variable the team can trade. If a target fails, test the fallback before changing the mission.', 'A measurable requirement with an explicit fallback.'],
  ['bound','Test feasibility','Which physical constraint could rule out the design first?', 'Calculate the simplest useful bound. Mark assumptions and units, then identify the omitted effect most likely to consume the margin.', 'A budget and the conditions under which it fails.'],
  ['trace','Follow one change','Which revision is authoritative, and who consumes it next?', 'Follow a real change through the model, analysis, release and shop floor. Identify lost links and stale outputs at every handoff.', 'One traceable change with named owners.'],
  ['reuse','Choose what to reuse','Which capability already exists, and where does it fail the acceptance test?', 'Benchmark an existing tool on one representative case. Preserve useful geometry, solvers and interfaces. Replace only the pieces that fail the engineering criteria.', 'A comparison on matched inputs with the remaining gap recorded.'],
  ['authority','Separate intent from execution','What can software execute automatically, and which decision requires an engineer?', 'Use a known procedure when one exists. For new work, have the model propose a plan. Validate inputs and permissions in software and reserve consequential approvals for the accountable person.', 'An executable procedure with rejection and recovery paths.'],
  ['prove','Test a failure case','Which plausible failure would a successful nominal run conceal?', 'Reproduce the baseline, vary the suspect assumption and compare against an independent check. Record the configuration and the limits of the evidence.', 'A reproducible comparison with an acceptance criterion.'],
  ['revise','Revise the architecture','Which assumption broke, and what can survive the redesign?', 'Trace the discrepancy to a component or interface. Keep unaffected work, change the architecture where necessary and reopen dependent verification.', 'A change rationale and list of evidence to regenerate.'],
  ['scale','Scale through a real handoff','Can a second team repeat this without relying on the original author?', 'Pilot one end-to-end workflow. Agree on interface ownership, failure handling, training and rollback. Measure rework before extending to more teams or configurations.', 'A repeatable deployment with an owner and measurable acceptance criteria.']
].map(([id,label,question,action,exit])=>({id,label,question,action,exit,type:'method',status:'Inferred practice'}))

const work = [
  ['ocs1','OCS-001','Independent concept','Kushal took an assumed 50 kW compute payload through spacecraft sizing, radiator design, drawings and a verification plan. The web calculator is a simpler example.', 'Concept sizing is not flight performance.','frame bound prove','orbital computing|ocs-001|ocs-1|satellite design'],
  ['hinge','Radiator deployment','Simulation study','In the OCS-001 model, damping only the root let the tip open first. Kushal studied damping at each fold and compared latch loads in warm and cold cases.', 'Simulated deployment only.','prove revise','hinge|latch|damper|fold line|deployment mechanism'],
  ['ocs2','OCS-002','Successor concept','Conduction and view factors exposed a heat-rejection shortfall. Asymmetric mass also affected thrust alignment. Kushal retained the compute vault concept and proposed four distributed radiator banks with a more balanced layout.', 'The successor needs its own thermal and deployment checks.','revise reuse bound','ocs-002|ocs-2|redesign|changed the design|change your mind|changed your mind|view factor|tradeoff|trade-off'],
  ['dsx','NVIDIA DSX','Professional architecture','At Dassault Systèmes, Kushal leads virtual twin architecture for AI infrastructure using model-based systems engineering in CATIA Magic.', 'The cooling demo uses illustrative inputs, independent of customer data.','frame bound scale','nvidia|dsx|catia magic|ai factory'],
  ['aida','AIDA','Independent simulation','A language model translated instructions for a 17-phase autopilot. A simulated Cessna 172 completed a 31-nautical-mile route from SN65 to KHUT.', 'This is a simulation demonstration. No flight qualification is claimed.','authority prove frame','aida|autopilot|flight control|cessna'],
  ['pack','PackScale','Independent demonstrator','Kushal defined the architecture, directed agent-assisted implementation and reviewed results. The prototype connects versioned engineering records to geometry and simulation workers.', 'A completed tool run alone cannot establish engineering acceptance.','authority reuse trace prove','packscale|engineering agent|openfoam|calculix|ai agent|ai agents|solver|cad kernel'],
  ['evidence','Configuration and analysis','Independent demonstrator','In PackScale, material changes can flag dependent evidence as stale. A preserved-input mismatch blocks a replay.', 'A replay check establishes input consistency. Physical validity requires separate review.','trace prove revise','stale|provenance|wrong revision|replay|configuration control'],
  ['boeing','Boeing engagement','Professional deployment','Kushal spent three years embedded at Boeing supporting engineering workflow automation, platform adoption and certification-related work for Dassault Systèmes.', 'The work supported engineering processes. Approval authority remains with the responsible organizations.','scale trace','boeing|platform adoption|enterprise deployment'],
  ['safran','Safran / Zodiac Z300','Professional product development','Kushal contributed to a Pro/E to CATIA V5 transition and led Z300 seat engineering through release and FAA certification readiness.', 'The documented milestone is certification readiness.','trace reuse prove','z300|safran|zodiac|certification readiness|seat design'],
  ['duncan','Duncan Aviation','Professional design','Kushal designed Falcon cabin modifications in CATIA V5 and managed change orders and release in SmarTeam.', 'Scope is cabin integration.','trace frame','duncan|falcon|cabin|smarteam'],
  ['shop','Etezazi Industries','Manufacturing systems','Kushal ran shop-floor IT spanning JobBOSS ERP, networked CNC program loading and FARO metrology.', 'This is manufacturing systems experience.','trace scale','etezazi|jobboss|cnc|shop floor|metrology'],
  ['lead','Solution architecture teams','Professional leadership','At Dassault Systèmes, Kushal managed teams of 10 solution architects and contributed to technical sales and customer agreements.', 'Team size describes management scope.','scale frame','leadership|managed|sales|team size|hiring|solution architects'],
  ['acoustics','Turbofan acoustics','Graduate project','At Wichita State, Kushal developed a turbofan takeoff noise prediction model in Python and MATLAB and compared its predictions with published noise data.', 'The intensity level in dB and the reported EPNdB are different metrics. The comparison cannot establish prediction accuracy.','prove bound','turbofan|acoustics|noise|tfe731'],
  ['udaan','Udaan','Academic team project','The capstone team designed, built and flew an aircraft, including wind-tunnel testing and propulsion integration.', 'A student team project.','frame prove','udaan|wind tunnel|capstone']
].map(([id,label,status,fact,limit,rules,terms])=>({id,label,status,fact,limit,rules:rules.split(' '),terms:terms.split('|'),type:'experience'}))

const routes = [
  ['orbit','Orbital compute','ocs1 hinge lead','bound prove scale'],
  ['rack','AI infrastructure','dsx pack lead','bound prove scale'],
  ['flight','Flight controls','aida aida lead','authority prove scale'],
  ['release','Manufacturing release','shop safran shop','trace prove scale'],
  ['systems','Enterprise integration','boeing evidence lead','trace prove scale'],
  ['automation','Engineering automation','pack evidence lead','authority prove scale']
].map(([id,label,examples,rules],index)=>({id,label,index,type:index<3?'demo':'discussion',examples:examples.split(' '),rules:rules.split(' ')}))

export const graph = {
  version:'0.1',
  nodes:[{id:'kk',type:'person',label:'Kushal Koirala'},...methods,...work.map(({id,label,status,fact,limit,type,terms})=>({id,label,status,fact,limit,type,terms})),...routes.map(({id,label,type,index})=>({id,label,type,index}))],
  edges:[
    ...work.flatMap(w=>[{from:'kk',rel:'experience',to:w.id},...w.rules.map(to=>({from:w.id,rel:'illustrates',to}))]),
    ...routes.flatMap(r=>r.examples.map((to,i)=>({from:r.id,rel:['design','verify','scale'][i],to,method:r.rules[i]}))),
    ...['ocs1','ocs2','hinge'].map(from=>({from,rel:'explore',to:'orbit'})),
    {from:'aida',rel:'explore',to:'flight'},{from:'dsx',rel:'explore',to:'rack'},
    {from:'ocs2',rel:'revises',to:'ocs1'},{from:'hinge',rel:'partOf',to:'ocs1'},{from:'evidence',rel:'partOf',to:'pack'}
  ]
}

const byId = new Map(graph.nodes.map(n=>[n.id,n]))
export const practices = methods
export function examples(method) {
  return graph.edges.filter(e=>e.rel==='illustrates' && e.to===method).map(e=>byId.get(e.from))
}
export function matchCase(text) {
  const q=text.toLowerCase()
  return work.find(w=>w.label.toLowerCase()===q) || work.find(w=>w.terms.some(t=>new RegExp('\\b'+t+'\\b').test(q)))
}
export function select(id,stage,focus,rule) {
  const edge=graph.edges.find(e=>e.from===routes[id]?.id && e.rel===['design','verify','scale'][stage])
  const item=byId.get(focus || edge?.to)
  if(!item) return null
  const choices=graph.edges.filter(e=>e.from===item.id && e.rel==='illustrates').map(e=>e.to)
  const preferred=rule || (focus ? [null,'prove','scale'][stage] : edge.method)
  const method=byId.get(choices.includes(preferred)?preferred:choices[0])
  const demo=byId.get(graph.edges.find(e=>e.from===item.id && e.rel==='explore')?.to)
  return {item,method,demo,related:examples(method.id).filter(n=>n.id!==item.id)}
}
