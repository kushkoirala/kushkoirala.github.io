import assert from 'node:assert/strict';
import {flex,landing,mission} from '../src/gnc/experiments.js';
import {wheelChecks,benchmarks} from '../src/gnc/campaign.js';
import {plan,fly,storedPlan,phases,REFERENCE} from '../src/gnc/descent.js';
import {Sim} from '../src/gnc/sim.js';
import {determine,forecast,OD0} from '../src/gnc/od.js';
import {catalogue,screen,SCR0} from '../src/gnc/screen.js';
import {rescreen} from '../src/gnc/rescreen.js';
import {mcRun,MC} from '../src/gnc/analysis.js';
import {DEFAULT_GAINS} from '../src/gnc/sim.js';

const controlled=new Sim();
controlled.run(1500);
assert.equal(controlled.fsw.mode,'NOMINAL');
assert.deepEqual(controlled.events.filter(e=>e.src==='FSW').reverse().map(e=>e.t),[1070.25,1175]);
const a=mission(), b=mission();
assert.deepEqual(a,b);
assert.equal(a.correct,.5);
assert.equal(a.regained,0);
assert.ok(a.peak<.1);
assert.equal(a.pointing,true);
const sample=a.samples.find(x=>x.t===370);
assert.ok(sample.tracker && sample.iso[1]);
assert.ok(sample.tach.every((h,i)=>Math.abs(h-sample.h[i])<1e-5));
assert.equal(sample.drive[1],0);
assert.ok(mission({kind:'tracker'}).events.some(e=>e.msg.includes('by ground command')));
const good=mission({kind:'control'});assert.equal(good.alarm,false);assert.ok(good.pointing);
assert.ok(mission({offset:40}).correct<=2);
assert.equal(mission({offset:40,kind:'pair'}).end,'SAFE');
assert.ok(benchmarks().every(q=>q.ok));
for(const p of [{freq:.3,r:.8,bw:.32},{freq:1.5,r:.65,bw:.07}]) {
  const f=flex(p);assert.ok(Number.isFinite(f.filtered.max));
  assert.ok(Math.abs(f.filtered.max-flex(p,.005).filtered.max)<.002);
}
assert.ok(landing().ok && !landing({loss:5}).ok);
assert.ok(landing({bias:-8}).last.z>0);
assert.ok(Math.abs(landing({loss:5}).rows[0].thrust/landing().rows[0].thrust-.95)<1e-9);
{
  const live=plan(REFERENCE), old=storedPlan();
  assert.ok(live.ok);
  for(const k of ['t1','t2','tf','fuel']) assert.ok(Math.abs(live[k]-old[k])<.5,k);
  const nominal=fly(REFERENCE,live);
  assert.ok(nominal.ok && nominal.replans===0);
  assert.deepEqual(phases(nominal.rows).map(q=>q.phase),[0,1,2]);
  for(const d of [{wind:5},{loss:5}]){
    const r=fly(REFERENCE,live,d);
    assert.ok(r.ok && r.replans>0 && !fly(REFERENCE,live,{...d,feedback:false}).ok, JSON.stringify(d));
  }
  assert.ok(!fly(REFERENCE,live,{bias:-6}).ok);
  const drop={...REFERENCE,range:0,vh:0,vz:-40}, dp=plan(drop);
  assert.ok(dp.ok && fly(drop,dp).ok);
  assert.equal(plan({...REFERENCE,tmax:7000}).code,2);
  assert.equal(plan({...REFERENCE,alt:100}).code,3);
  const none=plan({...REFERENCE,alt:400,vz:-110});
  assert.ok(!none.ok && none.reason);
  console.log('Live descent: t1',live.t1.toFixed(2),'t2',live.t2.toFixed(2),'tf',live.tf.toFixed(2),'fuel',live.fuel.toFixed(2));
}
const rows=[...wheelChecks()];
assert.equal(rows.length,84);assert.ok(rows.every(row=>row.detection));
assert.equal(rows.filter(row=>!row.ok).length,0);
console.log('84 motor-off tests. All passed.');
// Held-out seeds and offsets after settling, with dispersions and extra latency.
const stress=[{},{noise:2},{inertia:.8},{inertia:1.2},{delay:true}];
for(let k=0;k<20;k++){
  const c=mission({seed:600+k*7,offset:223+k*11,wheel:k%4,...stress[k%5]},false);
  assert.ok(c.pointing && !c.alarm && c.iso===1 && c.correct!==null && c.correct<=2, 'held-out case '+k);
}
console.log('20 held-out post-settling failures passed.');
const sol=determine(OD0),fc=forecast(sol),cat=catalogue(sol.T),r=screen(fc,cat,SCR0);
const e=r.events.find(x=>x.t>21600);
const check=(dv,step)=>rescreen(fc,cat,SCR0,e,21600,dv,'+T',step);
const base=check(0),changed=check(.016),fine=check(.016,5);
assert.deepEqual(base.rows.map(a=>a.id).sort(),r.events.filter(x=>x.t>=base.start).map(x=>x.id).sort());
assert.ok(Math.abs(base.selected.miss-e.miss)<1e-4);
assert.ok(Math.abs(changed.selected.miss-fine.selected.miss)<.1);
assert.ok(Math.abs(changed.selected.miss-base.selected.miss)>100);
assert.throws(()=>rescreen(fc,cat,SCR0,e,e.t+1,.01,'+T'));
console.log('Repeat screen includes all catalogue objects. Zero thrust, step refinement and invalid lead checks passed.');
if(process.argv.includes('--full')){
  const runs = Array.from({length:MC.runs},(_,i)=>mcRun(i,DEFAULT_GAINS));
  assert.ok(runs.every(q=>Number.isFinite(q.hmax)&&Number.isFinite(q.worst)));
  console.log('Commissioning dispersions',runs.filter(q=>q.ok).length,'/',runs.length);
}
