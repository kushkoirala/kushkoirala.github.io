import descent from './descent.json' with {type:'json'};
import { Sim, CFG, D2R } from './sim.js';
import { norm } from './math.js';

// All quantities use SI until a named display conversion. Keep the hidden
// failure on the plant side. Only the evaluator can score against truth.
export function mission({seed=7,wheel=1,offset=240,kind='wheel',noise=1,inertia=1,delay=false}={},detail=true) {
  const s=new Sim({seed,noise,jScale:[inertia,inertia,inertia],start:'nominal'});
  const samples=[], t0=125+offset;
  let peak=0, mom=0, hold=0, settle=null, lastOutside=null, alarm=false, correct=null;
  let previous=null;
  if(delay) {
    const sense=s.sense.bind(s);
    s.sense=(...args)=>{
      const p=sense(...args), stale=previous??p;
      previous=p;
      return {...stale,t:p.t};
    };
  }
  while(s.t<Math.max(650,t0+180)) {
    const t=s.t;
    if(t===125) s.fsw.setTarget('nadir',t);
    if(t===t0) {
      if(kind==='wheel'||kind==='pair') s.failWheel(wheel);
      if(kind==='tracker') s.toggleTracker();
      if(kind==='kick') s.kick(.3);
    }
    if(kind==='pair' && t===t0+20) s.failWheel((wheel+1)%4);
    if(kind==='tracker' && t===t0+135) s.toggleTracker();
    if(kind==='tracker' && t===t0+155) s.fsw.recover(t);
    // Log truth at sensor sample time. The new plant state is one frame later.
    const h=s.h, rate=norm(s.w)/D2R;
    s.step();
    const f=s.fsw, err=s.evalErr/D2R;
    if (f.iso.some((v,i)=>v&&!s.failed[i])) alarm=true;
    if (correct===null && f.iso[wheel] && s.failed[wheel]) correct=t-t0;
    if(t>=125 && f.mode==='NOMINAL') {
      hold=err<=.1 ? hold+CFG.dt : 0;
      if(settle===null && hold>=10) settle=t+CFG.dt-10-125;
      if(settle!==null) peak=Math.max(peak,err);
    } else hold=0;
    if(t>=t0 && (!f.cmd || err>.1)) lastOutside=t;
    const load=100*Math.max(...h.map(Math.abs))/CFG.hmax;
    if(t>=120) mom=Math.max(mom,load);
    if(detail && t>=120) samples.push({t,q:s.qEval,cmd:f.cmd,mode:f.mode,iso:[...f.iso],drive:f.uPrev,res:f.res,
      h,rate,gyro:s.packet.gyro,tach:s.packet.h,tracker:!!s.packet.st,field:s.packet.B,torque:f.T,gyroBias:f.kf.b,age:f.stAge,err,load,tracked:!!f.cmd,
      sigma:Math.max(...f.kf.sig.slice(0,3))*3/D2R, estimate:f.kf.q, nis:f.nisAvg, dipole:f.m});
  }
  const regained=lastOutside===null?0:(hold>=10 ? lastOutside+CFG.dt-t0 : null);
  return {samples,events:s.events.slice().reverse(),seed,offset,wheel,t0,correct,peak,mom,alarm,settle,regained,
    end:s.fsw.mode,iso:s.fsw.iso.filter(Boolean).length,pointing:settle!==null && peak<=.1};
}

// Coupled linear spacecraft and one generalized bending coordinate.
// M/J = [[1,r],[r,1]]. The plant's undamped free mode is w/sqrt(1-r²).
export function flex({freq=.72,r=.55,damping=.008,bw=.16,notch=1,angle=5}={},h=.01) {
  const w=2*Math.PI*freq, wn=2*Math.PI*bw, free=freq/Math.sqrt(1-r*r);
  const center=2*Math.PI*free*notch, zp=.22, zz=.012;
  const run=(filtered)=>{
    const trace=[];
    let y=[0,0,0,0,0,0],max=0,tail=0,last=0;
    function rhs([a,v,q,d,x,dx]) {
      const u=wn*wn*(angle-a)-1.5*wn*v;
      const ddx=u-2*zp*center*dx-center*center*x;
      const torque=u+(filtered?2*(zz-zp)*center*dx:0);
      const modal=-w*w*q-2*damping*w*d;
      const acc=(torque-r*modal)/(1-r*r);
      return [v,acc,d,modal-r*acc,dx,ddx];
    }
    for(let i=0;i<=Math.round(30/h);i++){
      const t=i*h;
      if(i%Math.max(1,Math.round(.05/h))===0) trace.push({t,a:y[0],q:y[2],error:angle-y[0]});
      max=Math.max(max,Math.abs(y[2]));
      if(t>=20) tail=Math.max(tail,Math.abs(y[2]));
      if(Math.abs(angle-y[0])>.02*angle) last=t;
      const at=(k,f)=>y.map((v,j)=>v+h*f*k[j]);
      const k1=rhs(y),k2=rhs(at(k1,.5)),k3=rhs(at(k2,.5)),k4=rhs(at(k3,1));
      y=y.map((v,j)=>v+h*(k1[j]+2*k2[j]+2*k3[j]+k4[j])/6);
    }
    return {trace,max,tail,settling:last>=30-h?null:last+h};
  };
  const response=Array.from({length:600},(_,i)=>{
    const f=.02*Math.pow(200,i/599), p=2*Math.PI*f;
    const plant=Math.hypot(w*w-p*p,2*damping*w*p)/Math.hypot(w*w-(1-r*r)*p*p,2*damping*w*p);
    const filter=Math.hypot(center*center-p*p,2*zz*center*p)/Math.hypot(center*center-p*p,2*zp*center*p);
    return {t:Math.log10(f),raw:20*Math.log10(plant),filtered:20*Math.log10(filter*plant)};
  });
  return {free,center:center/(2*Math.PI),response,raw:run(false),filtered:run(true)};
}

const slope=Math.tan(4*D2R);
const mag=(u)=>Math.hypot(...u);
// Exact constant-vector thrust segment with linearly decreasing mass.
// Expansion avoids cancellation in the second integral at short event steps.
export function propagate(y,force,h){
  const m=y[6], x=descent.alpha*mag(force)*h/m;
  const I=h/m*(x<1e-5?1+x/2+x*x/3:-Math.log1p(-x)/x);
  const K=h*h/m*(x<1e-3?.5+x/6+x*x/12+x**3/20:(x+(1-x)*Math.log1p(-x))/(x*x));
  const p=y.slice();
  for(let j=0;j<3;j++){
    const g=j===2?descent.g:0;
    p[j]+=y[j+3]*h+force[j]*K-.5*g*h*h;
    p[j+3]+=force[j]*I-g*h;
  }
  p[6]=m*(1-x);
  return p;
}
export function landing({loss=0,wind=0,bias=0,feedback=true}={},sub=4){
  const dt=descent.seconds/descent.program.length/sub;
  let ref=descent.initial.slice(),y=ref.slice(),t=0,minimum=Infinity,status='End of burn';
  let disturbed=false,limited=0;
  const rows=[];
  function record(u) {
    const range=Math.hypot(y[0],y[1]), margin=y[2]-range*slope;
    minimum=Math.min(margin,minimum);
    rows.push({t,e:y[0],n:y[1],z:y[2],range,vz:y[5],vx:y[3],vy:y[4],mass:y[6],thrust:mag(u),
      speed:mag(y.slice(3,6)),margin,refZ:ref[2],refRange:Math.hypot(ref[0],ref[1]),tilt:Math.atan2(Math.hypot(u[0],u[1]),u[2])/D2R});
  }
  record(descent.program[0]);
  outer:for(const u of descent.program) for(let j=0;j<sub;j++){
    if(!disturbed && t>=30){ y[3]+=wind;disturbed=true; }
    let command=u.slice();
    if(feedback) command=command.map((a,i)=>a+y[6]*(.15*(ref[i]-y[i]-(i===2?bias:0))+.75*(ref[i+3]-y[i+3])));
    const a=mag(command);
    const bounded=Math.min(descent.max,Math.max(descent.min,a));
    if(a!==bounded) limited++;
    const thrust=command.map(x=>x*bounded/(a||1)*(1-loss/100));
    if(t===0){ rows[0].thrust=mag(thrust); rows[0].tilt=Math.atan2(Math.hypot(thrust[0],thrust[1]),thrust[2])/D2R; }
    const dryTime=(y[6]-descent.dry)/(descent.alpha*mag(thrust));
    let h=Math.min(dt,dryTime);
    if(h<dt) status='Fuel exhausted';
    if(propagate(y,thrust,h)[2]<0) {
      let lo=0,hi=h;
      for(let k=0;k<40;k++) {
        const mid=.5*(lo+hi);
        if(propagate(y,thrust,mid)[2]>0)lo=mid;else hi=mid;
      }
      h=hi;status='Surface contact';
    }
    ref=propagate(ref,u,h);y=propagate(y,thrust,h);t+=h;record(thrust);
    if(h<dt)break outer;
  }
  const last=rows.at(-1);
  if(last.z<=1e-5 && status==='End of burn')status='Surface contact';
  const ok=status==='Surface contact' && last.range<5 && last.speed<2 && minimum>=-.001;
  return {rows,last,status,minimum,limited,ok, fuel:descent.initial[6]-last.mass};
}
