import {mission,flex,landing} from './experiments.js';
import {plan,REFERENCE} from './descent.js';

export const offsets = [0,10,40,80,120,180,240];
export function* wheelChecks(){
  for (const seed of [7,8,9]) for(const offset of offsets) for(let wheel=0;wheel<4;wheel++){
    const r=mission({seed,offset,wheel},false);
    const detection=!r.alarm && r.iso===1 && r.correct!==null && r.correct<=30;
    yield {seed,offset,wheel:wheel+1,detected:r.correct,peak:r.peak,regained:r.regained,settle:r.settle,momentum:r.mom,
      detection,pointing:r.pointing,ok:detection && r.pointing && r.settle<=400 && r.end==='NOMINAL' && r.mom<100};
  }
}
export function benchmarks(){
  const z=flex({r:0}), a=flex(), b=flex({},.005), l=landing();
  const t=mission({kind:'tracker'}), double=mission({kind:'pair',offset:40},false);
  const entry=t.samples.find(s=>s.mode==='SAFE');
  const safeThroughCommand=entry && entry.t>=t.t0 && entry.t<=t.t0+121 &&
    t.samples.filter(s=>s.t>=entry.t && s.t<t.t0+155).every(s=>s.mode==='SAFE') &&
    t.samples.find(s=>s.t===t.t0+155)?.mode==='NOMINAL';
  return [
    ['Decoupled wing stays at rest', z.raw.max, 1e-10, '°'],
    ['Half-step change in peak bending', Math.abs(a.filtered.max-b.filtered.max), .0005,'°'],
    ['Reintegrated descent position error', Math.hypot(l.last.range,l.last.z), .001,'m'],
    ['Descent propellant vs reference solution',Math.abs(l.fuel-361.00532191773164), .001,'kg'],
    ['Live descent solver propellant vs stored solution',Math.abs(plan(REFERENCE).fuel-361.00532191773164), .5,'kg'],
    ['SAFE held until recovery command', Number(!safeThroughCommand || t.end!=='NOMINAL'),0,''],
    ['Two wheel losses enter safe mode',Number(double.end!=='SAFE'||double.iso!==2),0,'']
  ].map(([name,err,tol,unit])=>({name,err,tol,unit,ok:err<=tol}));
}
