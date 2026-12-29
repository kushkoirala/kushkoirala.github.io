import {wheelChecks,benchmarks} from './campaign.js';
import {mcRun,MC} from './analysis.js';
import {DEFAULT_GAINS} from './sim.js';
self.onmessage=({data})=>{
  if(data==='mc'){
    for(let i=0;i<MC.runs;i++){
      const {tip,noise,tDet,tNom,worst,hmax,nees,ok}=mcRun(i,DEFAULT_GAINS);
      self.postMessage({row:{case:i+1,tip,noise,tDet,tNom,worst,hmax,nees,ok}});
    }
  }else{
    for(const row of wheelChecks())self.postMessage({row});
  }
  self.postMessage({checks:benchmarks()});
};
