'use strict';
const fs=require('fs'),path=require('path'),gait=require('./gait');
function advance(x,direction,dt,min,max,speed){const next=x+direction*speed*Math.min(.15,Math.max(0,dt));return max<=min?{x:min,direction:1}:next>=max?{x:max,direction:-1}:next<=min?{x:min,direction:1}:{x:next,direction};}
function install(api){
 const {store,pets,screen,placeWin,sendArea,getBusy,ipcMain}=api;
 let motion=null,last=performance.now(),lastSent=0,sentStyle='',previous=false;
 const frames={};
 for(const style of ['short','ponytail'])frames[style]=Array.from({length:4},(_,i)=>'data:image/png;base64,'+fs.readFileSync(path.join(__dirname,'../../assets/aki-walk',`walk_${style}_${i}.png`)).toString('base64'));
 for(const style of ['short','ponytail'])frames[style+'-pink']=Array.from({length:4},(_,i)=>'data:image/png;base64,'+fs.readFileSync(path.join(__dirname,'../../assets/aki-walk/pink',`walk_${style}_${i}.png`)).toString('base64'));
 if(store.data.aki.gaitVersion!==2){store.data.aki.speed=52;store.data.aki.gaitVersion=2;store.save(true);}
 ipcMain.on('aki:walk-ready',()=>{sentStyle='';lastSent=0;});
 function tick(){
   const now=performance.now(),dt=(now-last)/1000;last=now;
   const p=store.list()[0],n=p&&pets.get(p.id);if(!n||n.win.isDestroyed())return;
   const b=n.win.getBounds(),g=n.geom;
   if(!motion)motion=gait.create(b.x);
   // Retain fractional position; rounding each tick discarded slow movement.
   if(Math.abs(motion.x-b.x)>2)motion.x=b.x;
   const paused=!!(p.lock||n.dragging||n.menuOpen||Date.now()<(n.akiPressedUntil||0)||getBusy());
   const area=screen.getDisplayNearestPoint({x:Math.round(b.x+g.side+g.size/2),y:Math.round(b.y+g.bubbleZone+g.size/2)}).workArea;
   gait.step(motion,{min:area.x-g.side-.1*g.size,max:area.x+area.width-g.side-.9*g.size,size:p.size,speed:store.data.aki.speed,enabled:store.data.aki.walk,paused},dt);
   if(paused)motion.x=b.x;
   if(motion.active){
     if(Math.round(motion.x)!==b.x){placeWin(n,motion.x,b.y-(n.lift||0));sendArea(p.id);}
     const style=store.data.aki.hairstyle+(store.data.aki.outfit==='pink'?'-pink':'');
     if(now-lastSent>=32||!previous||style!==sentStyle){
       const message={active:true,phase:motion.phase,velocity:Math.abs(motion.velocity),stride:p.size*gait.tuning.strideRatio,flip:motion.direction<0,blend:motion.blend,turn:motion.mode==='turning'?motion.turn:0,style};
       if(sentStyle!==style){message.frames=frames[style];sentStyle=style;}
       n.win.webContents.send('aki:walk-frame',message);lastSent=now;
     }
   }else if(previous){n.win.webContents.send('aki:walk-frame',{active:false,immediate:paused});sentStyle='';}
   previous=motion.active;
 }
 const timer=setInterval(tick,16);api.app.on('before-quit',()=>clearInterval(timer));
 return{tick,frames,status:()=>({active:!!motion?.active,direction:motion?.direction||1,motion})};
}
module.exports={install,advance};
