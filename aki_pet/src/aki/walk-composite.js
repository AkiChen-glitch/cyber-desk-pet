'use strict';
// Keep each walking pose intact. Cutting the neck into two 50%-alpha pieces and
// drawing them with source-over leaves only 75% opacity at the seam.
window.AkiWalkComposite={
 create(target){
   const size=target.width,pose=document.createElement('canvas'),front=document.createElement('canvas');pose.width=pose.height=front.width=front.height=size;
   const output=target.getContext('2d'),poseCtx=pose.getContext('2d'),frontCtx=front.getContext('2d');
   function blend(context,a,b,amount){
     const t=Math.max(0,Math.min(1,amount));context.save();context.clearRect(0,0,size,size);
     context.globalCompositeOperation='source-over';context.globalAlpha=1-t;context.drawImage(a,0,0,size,size);
     // Add premultiplied contributions. The weights sum to one, so common opaque
     // regions keep alpha=255 instead of fading every time poses change.
     context.globalCompositeOperation='lighter';context.globalAlpha=t;context.drawImage(b,0,0,size,size);context.restore();
   }
   function draw({images,phase,side,drawFront}){
     const step=((phase%1)+1)%1*images.length,index=Math.floor(step),fraction=step-index;
     const v=Math.max(0,Math.min(1,(fraction-.88)/.12)),mix=v*v*(3-2*v);
     blend(poseCtx,images[index],images[(index+1)%images.length],mix);
     frontCtx.clearRect(0,0,size,size);frontCtx.save();frontCtx.globalAlpha=1;frontCtx.globalCompositeOperation='source-over';drawFront(frontCtx,size);frontCtx.restore();
     blend(output,front,pose,side);
   }
   return{draw};
 }
};
