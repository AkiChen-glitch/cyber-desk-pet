(function(root){
 'use strict';
 const Beat=typeof module==='object'&&module.exports?require('./beat'):root.Beat;
 const Original=Beat.Tracker;
 // Keep the proven capture/onset path; estimate tempo over 60–200 BPM using
 // normalized correlation so changes in volume do not change the tempo.
 class Tracker extends Original{
  grid(time){
   const g=new Float32Array(800),t0=time-8,samples=this.env;let index=0,sum=0;
   for(let i=0;i<g.length;i++){
    const t=t0+i*.01;
    while(index+1<samples.length&&samples[index+1][0]<=t)index++;
    const a=samples[index],b=samples[index+1];
    if(!a||t<a[0]||!b)continue;
    const fraction=Math.max(0,Math.min(1,(t-a[0])/Math.max(1e-6,b[0]-a[0])));
    g[i]=a[1]+(b[1]-a[1])*fraction;sum+=g[i];
   }
   const mean=sum/g.length;for(let i=0;i<g.length;i++)g[i]=Math.max(0,g[i]-mean);
   return{g,t0};
  }
  estimate(time){
   const {g,t0}=this.grid(time),signal=new Float32Array(g.length);
   for(let i=1;i<g.length-1;i++)signal[i]=.25*g[i-1]+.5*g[i]+.25*g[i+1];
   const corr=lag=>{
    let dot=0,a=0,b=0;
    for(let i=lag;i<signal.length;i++){const x=signal[i],y=signal[i-lag];dot+=x*y;a+=x*x;b+=y*y;}
    return dot/Math.max(1e-9,Math.sqrt(a*b));
   };
   const scores=[];
   for(let lag=30;lag<=100;lag++){
    const a=corr(lag),b=Math.max(corr(lag*2-1),corr(lag*2),corr(lag*2+1)),c=Math.max(corr(lag*3-1),corr(lag*3),corr(lag*3+1));
    scores.push({lag,score:(a+.45*b+.15*c)/1.6,peak:a});
   }
   const best=Math.max(...scores.map(p=>p.score));
   // Prefer the fundamental pulse to an equally strong half-speed harmonic.
   const gaps=this.det.gaps.slice().sort((a,b)=>a-b),onsetPeriod=gaps.length>=4?gaps[Math.floor(gaps.length/2)]:0;
   const strongest=Math.max(...scores.map(p=>p.peak));
   const peaks=scores.filter((p,i)=>p.peak>Math.max(.30,strongest*.70)&&p.score>=best*(onsetPeriod&&Math.abs(p.lag*.01-onsetPeriod)<.035?.68:.80)&&p.score>=(scores[i-1]?.score??-1)&&p.score>=(scores[i+1]?.score??-1));
   const chosen=peaks[0];if(!chosen||best<.22)return;
   const lag=chosen.lag,l=corr(lag-1),m=corr(lag),r=corr(lag+1),den=l-2*m+r;
   const period=(lag+(den?Math.max(-.5,Math.min(.5,.5*(l-r)/den)):0))*.01;
   const confidence=1+chosen.score*2.5;
   if(this.period&&Math.abs(period-this.period)/this.period<.07){
    this.period=.85*this.period+.15*period;this.conf=.7*this.conf+.3*confidence;this.cand=0;this.tempoVotes=0;
   }else if(this.period){
    if(this.cand&&Math.abs(this.cand-period)/period<.06)this.tempoVotes=(this.tempoVotes||0)+1;
    else{this.cand=period;this.tempoVotes=1;}
    if(this.tempoVotes>=3&&confidence>this.lockAt)this.lock(period,confidence,signal,t0);
   }else if(confidence>this.lockAt+.05)this.lock(period,confidence,signal,t0);
  }
  due(time,latency){
   if(!this.locked()||this.lastOnset<0||time-this.lastOnset>Math.max(3*this.period,1.2))return null;
   const fast=this.period<.42,interval=fast?2*this.period:this.period;
   const lead=Math.max(-.2,Math.min(.4,latency||0))+.3*Math.max(.14,Math.min(.32,.5*interval));
   if(time<this.next-lead)return null;
   const untilBeat=this.next-time;this.next+=this.period;this.count++;
   if(fast&&this.count%2)return null;
   return{strength:(this.count%4===0?1:.8)*this.gain,interval,bpm:60/this.period,locked:true,untilBeat};
  }
 }
 function energy(bins,hz){return .55*Beat.bandEnergy(bins,hz,40,180)+.30*Beat.bandEnergy(bins,hz,180,1600)+.15*Beat.bandEnergy(bins,hz,1600,6000);}
 if(typeof module==='object'&&module.exports)module.exports={Tracker,energy};
 else{Beat.Tracker=Tracker;Beat.musicEnergy=energy;}
})(typeof window!=='undefined'?window:globalThis);
