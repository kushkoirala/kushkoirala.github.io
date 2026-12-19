import { matchCase, select, practices, examples } from './knowledge.js'
// A turn selects a known model or a documented experience, never executable text.
const topics = [
  /\b(orbit\w*|satellites?|spacecraft|space|radiators?)\b/i,
  /\b(racks?|data\s*cent[er]{2}s?|coolant|water|cold plates?|ai factor\w*|dsx|servers?)\b/i,
  /\b(turns?|turning|aircraft turn|flight|autopilot|aida|bank angle|cessna|knots?|kts?)\b/i,
  /\b(manufactur\w*|factory floor|shop floor|release|cnc|revision\w*|safran|seats?|bom|supplier\w*)\b/i,
  /\b(plm|mbse|sysml|boeing|team\w*|deployment|enterprise|integration|vendors?|3dexperience|certification)\b/i,
  /\b(packscale|agents?|cad|cfd|fea|simulation|solvers?|software|python|openfoam)\b/i
]

const questions = [
  ['What waste heat must the radiator reject in kW?', 'What radiator surface temperature can the hardware tolerate in kelvin?'],
  ['How many kW reach the water loop per rack?', 'What temperature rise across the water loop is acceptable in °C?'],
  ['What true airspeed should we simulate in knots?', 'What bank angle should the simulator use in degrees?']
]
const methods = [
  ['Trace one revision from the design model to the machine. Which instruction could still point to the old part?', 'Choose a released part, change its revision and check the drawing, work instructions and machine program against the same baseline.', 'Pilot the release check on one part family. Assign an owner for each handoff before rolling it out to other suppliers.'],
  ['Pick one engineering change and identify the system that owns each requirement, part and test result. Where does someone re-enter information today?', 'Replay a change across two tools. Can a reviewer recover the exact requirement, configuration and test evidence without asking the author?', 'Start with one program and agree on identifiers, approval rights and rollback criteria. Use that pilot to measure rework before onboarding a second team.'],
  ['Take one repeated analysis. Separate the engineering decision from the steps a tool can execute. What output would an engineer accept as evidence?', 'Run a reference case with fixed geometry, solver version and boundary conditions. Compare the result against an independently checked baseline.', 'Package the validated run with a versioned input schema, tolerances and an approval step. Track failures and reruns across teams.']
]
const units = [
  [/(?:^|\s)([+-]?(?:\d*\.?\d+))\s*kw\b/i, /(?:^|\s)([+-]?(?:\d*\.?\d+))\s*k(?:elvin)?\b/i],
  [/(?:^|\s)([+-]?(?:\d*\.?\d+))\s*kw\b/i, /(?:^|\s)([+-]?(?:\d*\.?\d+))\s*°?\s*(?:c|celsius|deg(?:rees?)? c)\b/i],
  [/(?:^|\s)([+-]?(?:\d*\.?\d+))\s*(?:kts?|knots?)\b/i, /(?:^|\s)([+-]?(?:\d*\.?\d+))\s*(?:°|deg(?:rees?)?\b)/i]
]

export function turn(text, context, models) {
  const {topic, values, known, pending} = context
  const hits = topics.flatMap((pattern,i)=>pattern.test(text)?[i]:[])
  const quantity = Number(text.match(/\b(\d{1,5})\s+(?:racks|satellites|spacecraft)\b/i)?.[1])
  const stage = quantity>1 || /\b(scale|scaling|fleet|rollout|roll out|deploy|replicate|production)\b/i.test(text)?2:
    /\b(check|test\w*|verif\w*|validat\w*|prove|evidence)\b/i.test(text)?1:0
  const asksForWork = /\b(experience|background|worked|built|portfolio|projects?|credentials)\b/i.test(text)
  const direct = matchCase(text)
  const method = practices.find(m=>m.label.toLowerCase()===text.toLowerCase())
  const profile = /methodology|approach a problem|engineering process|how (does kushal|do you) think/i.test(text)
  const focus = method ? examples(method.id)[0].id : profile ? 'ocs1' :
    direct && !/\d+(?:\.\d+)?\s*(?:kw|kt|knots?|°|kelvin|racks|satellites)\b/i.test(text) ? direct.id :
    context.focus && !hits.length && (stage || asksForWork || /what next|how so|why|more detail/i.test(text)) ? context.focus : null
  if(focus){
    const proof=select(null,stage,focus,method?.id || (profile?'frame':undefined))
    const practice = stage===2 ? practices.find(p=>p.id==='scale') : stage===1 ? practices.find(p=>p.id==='prove') : proof.method
    const starter=['Reject 40 kW in orbit','Cool a 60 kW rack','Simulate a turn at 100 kt'][proof.demo?.index]
    return {values,known,stage,topic:null,focus,proof,reply:practice.action+' '+practice.question,
      prompts:['How would you verify this?', 'How would you scale it?',...(starter?[starter]:[]),...proof.related.slice(0,2).map(x=>x.label)]}
  }
  const clarify = reply=>({reply, topic:null, evidence:null, stage:0, values, known})
  if (hits.filter(i=>i<3).length>1)
    return clarify('Let’s isolate one system first. Which should we size first, the orbital radiator, the rack loop or the simulated turn? Include the inputs for that system.')
  const continuation = stage || asksForWork || /\d|\b(same|instead|why|next|design|that|this|it)\b/i.test(text)
  const id = hits[0] ?? (continuation ? topic : null)
  if (id==null && /\b(heat|cooling|cool|kw)\b/i.test(text)) return clarify('Where does the heat go? Try “rack” for a water loop or “orbit” for a radiator, with the heat load in kW.')
  if (id==null) return clarify('Which decision is blocking you? I can size orbital radiators, rack cooling or simulated turns, or walk through manufacturing release, enterprise integration and simulation automation. For other problems, take the question directly to Kushal.')
  const state = {topic:id, stage, values, known, proof:select(id,asksForWork?0:stage)}
  if (id>=3) return {...state,reply:asksForWork?'Here’s the closest experience in Kushal’s portfolio. Which part of that work would you like to apply to your own problem?':methods[id-3][stage], prompts:['How would you verify this?', 'How would you scale it?']}
  const m = models[id]
  const nums = units[id].map(pattern=>text.match(pattern)?.[1])
  if (pending!=null && id===topic && /^[+-]?\d*\.?\d+$/.test(text)) nums[pending]=text
  const updates = nums.map(x=>x==null?null:Number(x))
  const fail = reply=>({...state,reply, pending:id===topic?pending:null, unavailable:true})
  if (/\d[\d.]*\s*(?:mw|gw|w|mph|km\/h|m\/s|°f|fahrenheit)\b/i.test(text) || (/\d/.test(text) && nums.every(x=>x==null) && !stage))
    return fail('I couldn’t map those units to the model. Please use '+m.controls.map(x=>x[1]).join(' and ')+'. The sliders still show the previous example.')
  if (units[id].some(re=>[...text.matchAll(new RegExp(re,'gi'))].length>1))
    return fail('I found multiple values for one input. Choose one operating point first.')
  for (let i=0;i<2;i++) {
    const [name,unit,min,max,step] = m.controls[i]
    const x = updates[i]
    if (x!=null && (x<min || x>max || (x-min)%step!==0))
      return fail(name+' is outside the demo settings. Use '+min+'–'+max+' '+unit+' in steps of '+step+'. I left the model unchanged.')
  }
  const next = values.map(row=>[...row])
  const flags = known.map(row=>[...row])
  updates.forEach((x,i)=>{
    if (x==null) return
    next[id][i]=x
    flags[id][i]=true
    if (i===0 && id<2) {next[1-id][0]=x;flags[1-id][0]=true}
  })
  const missing=flags[id].indexOf(false)
  const result=m.solve(...next[id])
  const count=quantity || (id===topic?context.count:null)
  const base = m.result+' at '+next[id].map((x,i)=>x+' '+m.controls[i][1]).join(' and ')+' is '+result.toFixed(1)+' '+m.unit+'. '
  const need = missing>=0 ? questions[id][missing] : ''
  const scale = id<2 && count>0 ? 'For '+count+' identical units, that totals '+(result*count).toFixed(1)+' '+m.unit+'. ' : ''
  const reply = (missing>=0?'Illustrative defaults included. ':'')+base+
    (asksForWork?'Here’s the related work from Kushal’s portfolio.':stage===1?m.verify:stage===2?scale+m.scale:missing>=0?'':m.decisions[Number(result>m.limit)])+' '+need
  const prompts = missing>=0 ? ['Use '+m.controls[missing][5]+' '+m.controls[missing][1]] :
    ['How would you verify it?',id===1?'Scale to 100 racks':id===0?'Scale to 100 satellites':'How would you scale it?',...(id===2?['Show AIDA experience']:[id===0?'Same load in a rack':'Same load in orbit'])]
  return {...state,count,values:next,known:flags,pending:missing<0?null:missing,reply,prompts}
}
