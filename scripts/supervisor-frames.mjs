// Emit the packets actually used by the WebAssembly mission supervisor.
// The recorder exists only in this test process. The simulation owns its clock.
import { CFG, DEFAULT_GAINS, FlightSoftware, Sim } from '../src/gnc/sim.js';
import { makeController } from '../src/gnc/fsw.js';
import { mission } from '../src/gnc/experiments.js';

const emit = (kind, data) => process.stdout.write(JSON.stringify([kind, ...data])+'\n');
makeController({buf:{set:cfg=>emit('configure',cfg)},call:()=>{}}, {
  ...CFG, ...DEFAULT_GAINS, maxRate:CFG.slew,
});

const record = FlightSoftware.prototype.step;
const seen = new WeakSet();
FlightSoftware.prototype.step = function(sample) {
  const {core,mode} = this;
  if (!seen.has(core)) {
    seen.add(core);
    emit('action',[Number(mode==='NOMINAL')]);
    const {call,action,buf} = core;
    core.call = name=>{
      if(name!=='sup_step')return call(name);
      const input=Array.from(buf.subarray(0,30));
      call(name);
      emit('step',[...input,...buf.subarray(0,26)]);
    };
    core.action = id=>{
      emit('action',[id,...buf.subarray(0,4)]);
      return action(id);
    };
  }
  return record.call(this,sample);
};
new Sim().run(1500);
for (const kind of ['control','wheel','tracker','pair']) mission({kind},false);
