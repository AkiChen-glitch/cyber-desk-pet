'use strict';
const tuning={acceleration:210,deceleration:250,strideRatio:.34,turnSeconds:.34,blendSeconds:.18};
const approach=(v,target,amount)=>v<target?Math.min(target,v+amount):Math.max(target,v-amount);
function create(x=0){return{x,velocity:0,direction:1,phase:0,turn:0,turnFrom:1,blend:0,mode:'idle',active:false};}
function step(state,input,elapsed){
 const dt=Math.max(0,Math.min(.05,elapsed)),{min,max,size=190,enabled=true,paused=false}=input;
 const speed=Math.max(5,Number(input.speed)||52)*size/190;
 const acceleration=tuning.acceleration*size/190,deceleration=tuning.deceleration*size/190;
 const stride=Math.max(12,size*tuning.strideRatio);
 if(paused||max<=min){state.velocity=0;state.mode='idle';state.turn=0;state.blend=0;state.active=false;return state;}
 state.x=Math.max(min,Math.min(max,state.x));
 if(state.mode==='turning'){
   if(!enabled){state.mode='idle';state.active=false;state.blend=0;state.turn=0;return state;}
   state.turn=Math.min(1,state.turn+dt/tuning.turnSeconds);
   state.direction=state.turn<.5?state.turnFrom:-state.turnFrom;
   if(state.turn>=1){state.mode='walking';state.turn=0;}
   state.active=true;return state;
 }
 const distance=state.direction>0?max-state.x:state.x-min;
 const target=enabled?state.direction*Math.min(speed,Math.sqrt(2*deceleration*Math.max(0,distance-1))):0;
 const before=state.velocity;
 state.velocity=approach(before,target,(Math.abs(target)<Math.abs(before)?deceleration:acceleration)*dt);
 const next=Math.max(min,Math.min(max,state.x+(before+state.velocity)*.5*dt));
 state.phase=(state.phase+Math.abs(next-state.x)/stride)%1;state.x=next;
 if(enabled&&distance<1.3&&Math.abs(state.velocity)<3){state.velocity=0;state.mode='turning';state.turn=0;state.turnFrom=state.direction;state.active=true;return state;}
 state.active=enabled||Math.abs(state.velocity)>.01;
 state.mode=enabled?'walking':state.active?'stopping':'idle';
 state.blend=state.active?approach(state.blend,1,dt/tuning.blendSeconds):0;
 return state;
}
module.exports={create,step,tuning};
