// Appended to pet.js: drawing and alpha hit-testing share this same canvas.
if(window.bridge.onAkiWalk){
 const walkImage=document.createElement('img');walkImage.id='akiWalk';walkImage.alt='';walkImage.style.display='none';elStack.appendChild(walkImage);
 const canvas=document.createElement('canvas');canvas.id='akiWalkCanvas';canvas.width=canvas.height=800;elStack.appendChild(canvas);
 const pose=document.createElement('canvas'),head=document.createElement('canvas');pose.width=pose.height=head.width=head.height=800;
 const ctx=canvas.getContext('2d'),bodyCtx=pose.getContext('2d'),headCtx=head.getContext('2d');
 const styles=new Map();let latest=null,received=0,raf=0,wasWalking=false,fade=0,lastMask=0;
 const smooth=x=>x*x*(3-2*x);
 function mask(context,upper){
   context.globalCompositeOperation='destination-in';const gradient=context.createLinearGradient(0,394,0,454);
   gradient.addColorStop(0,upper?'#fff':'#fff0');gradient.addColorStop(1,upper?'#fff0':'#fff');
   context.fillStyle=gradient;context.fillRect(0,0,800,800);context.globalCompositeOperation='source-over';
 }
 async function load(urls){return Promise.all(urls.map(url=>new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=reject;image.src=url;})));}
 function finish(){
   wasWalking=false;fade=0;globalThis.__akiWalkImage=null;document.body.classList.remove('aki-walking');canvas.style.display='none';
   window.bridge.ready(ID).then(apply);
 }
 function front(context,alpha){
   if(alpha<=0)return;context.save();context.globalAlpha=alpha;
   if(elBody.complete&&elBody.naturalWidth)drawFit(context,elBody,0,0,800,800);
   if(elH1.complete&&elH1.naturalWidth)drawFit(context,elH1,0,0,800,800);context.restore();
 }
 function paint(now){
   raf=0;const state=latest,images=state&&styles.get(state.style);if(!state||!images||!PET||!GEOM)return;
   if(!state.active&&!fade)return;
   const phase=(state.phase+Math.min(.08,(now-received)/1000)*state.velocity/Math.max(1,state.stride))%1;
   const step=phase*4,index=Math.floor(step),part=step-index,mix=smooth(Math.max(0,Math.min(1,(part-.88)/.12)));
   bodyCtx.clearRect(0,0,800,800);bodyCtx.globalAlpha=1-mix;bodyCtx.drawImage(images[index],0,0,800,800);
   bodyCtx.globalCompositeOperation='lighter';bodyCtx.globalAlpha=mix;bodyCtx.drawImage(images[(index+1)%4],0,0,800,800);
   bodyCtx.globalAlpha=1;bodyCtx.globalCompositeOperation='source-over';mask(bodyCtx,false);
   headCtx.clearRect(0,0,800,800);headCtx.drawImage(images[0],0,0,800,800);mask(headCtx,true);
   ctx.clearRect(0,0,800,800);
   const stop=fade?Math.max(0,1-(now-fade)/160):1,turn=state.turn?Math.sin(Math.PI*state.turn)**2:0;
   const side=Math.min(state.blend,stop)*(1-turn);
   front(ctx,1-side);ctx.save();ctx.globalAlpha=side;ctx.drawImage(pose,0,0);
   // The ground line stays fixed. Only the upper body follows weight transfer.
   const amount=Math.min(1,state.velocity/40),bob=Math.cos(phase*Math.PI*4)*1.4*amount;
   ctx.translate(400,430+bob);ctx.rotate(Math.sin(phase*Math.PI*2)*.004*amount);ctx.translate(-400,-430);ctx.drawImage(head,0,0);ctx.restore();
   wasWalking=true;canvas.style.display='block';document.body.classList.add('aki-walking');globalThis.__akiWalkImage=canvas;
   PET=Object.assign({},PET,{flip:state.flip});document.documentElement.style.setProperty('--flip',state.flip?-1:1);
   if(now-lastMask>80){VIS=visibleBounds([canvas]);CORE=VIS;window.bridge.vis(ID,VIS);buildMask(canvas,null,[],[]);lastMask=now;}
   if(fade&&stop<=0){finish();return;}raf=requestAnimationFrame(paint);
 }
 window.bridge.onAkiWalk(async state=>{
   if(state.active){latest=state;received=performance.now();fade=0;}
   if(state.frames){try{const images=await load(state.frames);styles.set(state.style,images);walkImage.src=state.frames[0];}catch(_){return;}}
   if(!state.active){
     if(!wasWalking){latest=null;return;}
     if(state.immediate){latest=null;if(raf)cancelAnimationFrame(raf);raf=0;finish();return;}
     if(latest){latest=Object.assign({},latest,{active:false,velocity:0,turn:0});fade=performance.now();if(!raf)raf=requestAnimationFrame(paint);}return;
   }
   if(latest?.active&&!raf)raf=requestAnimationFrame(paint);
 });
 window.bridge.walkReady();
}
