'use strict';
// Common registration and synchronized breathing prevent the torso seam from
// opening. Scaling both layers around the feet keeps the floor line stationary.
window.AkiLayerMotion={
 joint(joint){
   const valid=joint&&Number.isFinite(joint.x)&&Number.isFinite(joint.y);
   this.currentJoint=valid?joint:null;
   document.documentElement.style.setProperty('--aki-joint-x',(valid?joint.x:50)+'%');
   document.documentElement.style.setProperty('--aki-joint-y',(valid?joint.y:68)+'%');
 },
 origin(fallback){const j=this.currentJoint;return j?j.x+'% '+j.y+'%':'50% '+(100*fallback).toFixed(1)+'%';},
 breathe({amp,duration,lite,resting}){
   const amount=Math.max(0,Number(amp)||0)/1000*.6;
   const targets=[document.getElementById('bob'),document.getElementById('body'),document.getElementById('body2')].filter(Boolean);
   const frames=[{scale:'1 1'},{scale:'1 '+(1+amount).toFixed(5)},{scale:'1 1'}];
   const animations=targets.map(target=>{target.style.transformOrigin='50% 100%';return target.animate(frames,{duration:Math.max(600,duration),iterations:Infinity,easing:lite?'steps(12, end)':'ease-in-out'});});
   const group={cancel:()=>animations.forEach(a=>a.cancel()),pause:()=>animations.forEach(a=>a.pause()),play:()=>animations.forEach(a=>a.play())};
   if(resting)group.pause();return group;
 }
};
