'use strict';
const assert=require('node:assert/strict'),{Tracker,energy}=require('./src/listen/tempo');
function simulate(bpm,{quiet=false,syncopated=false,noise=false,dt=.01}={}){
 const tracker=new Tracker(7),period=60/bpm,beats=[];let final=0,locked=0;
 for(let frame=0;frame<20/dt;frame++){
  const time=frame*dt,phase=time%period,off=(time+period*.5)%period;
  const hit=100*Math.exp(-phase/.035)+(syncopated?35*Math.exp(-off/.025):0);
  const random=noise?(Math.sin(frame*7.13)+Math.sin(frame*2.57))*3:0;
  tracker.step(time,Math.max(0,hit+random),quiet?.009:.06);
  const beat=tracker.due(time,.07);if(beat&&time>10)beats.push(time);
  if(time>12&&tracker.locked()){final=60/tracker.period;locked++;}
 }
 return{target:bpm,bpm:final,locked,beats:beats.length,observations:Math.floor(8/dt)};
}
for(const bpm of [60,72,80,90,100,120,140,160,180,200]){
 const result=simulate(bpm);console.log(result);assert(result.locked>500&&Math.abs(result.bpm-bpm)<2,'steady tempo '+bpm);
}
for(const [bpm,options] of [[90,{quiet:true}],[120,{syncopated:true}],[160,{noise:true}],[100,{quiet:true,syncopated:true,noise:true}]]){
 const result=simulate(bpm,options);console.log(result,options);assert(result.locked>450&&Math.abs(result.bpm-bpm)<3,'difficult tempo '+bpm);
}
const silent=new Tracker(7);for(let i=0;i<1600;i++)silent.step(i*.01,0,0);assert(!silent.locked());
for(const bpm of [72,90,120,160,180,200]){
 const result=simulate(bpm,{dt:1/60,noise:true});console.log('60 Hz',result);assert(result.locked>result.observations*.7&&Math.abs(result.bpm-bpm)<3,'60Hz tempo '+bpm);
}
const changing=new Tracker(7);for(let frame=0;frame<3600;frame++){const time=frame*.01,period=time<14?.5:2/3;changing.step(time,100*Math.exp(-(time%period)/.035),.06);changing.due(time,.07);}assert(Math.abs(60/changing.period-90)<3,'tempo change');
const midOnly=new Tracker(8),spectrum=new Uint8Array(1024),hz=48000/2048;
for(let frame=0;frame<1200;frame++){
 const time=frame/60; spectrum.fill(0);
 for(let bin=Math.ceil(400/hz);bin<Math.floor(1200/hz);bin++)spectrum[bin]=Math.round(200*Math.exp(-(time%.5)/.04));
 midOnly.step(time,energy(spectrum,hz),.012);midOnly.due(time,.07);
}
assert(midOnly.locked()&&Math.abs(60/midOnly.period-120)<2,'mid-frequency music without a bass drum');
console.log('PASS 20 tempo cases, mid-only music, tempo change and silence rejection');
