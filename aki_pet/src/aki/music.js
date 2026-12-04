'use strict';
function install({app,ipcMain,store,getWindow}){
 let sample={level:0,bpm:0,locked:false},status={state:'off',detail:''};
 let lastSound=0,lastSample=0,beatAt=0;
 const enabled=()=>store.list().some(p=>p.music);
 function snapshot(){
  const now=Date.now(),fresh=now-lastSample<1500,playing=fresh&&now-lastSound<850;
  const locked=!!sample.locked&&playing;
  return{...status,enabled:enabled(),level:fresh?Number(sample.level)||0:0,
   locked,bpm:locked?Math.round(sample.bpm):0,period:locked?(Number(sample.period)||60/sample.bpm):0,
   active:enabled()&&locked&&!sample.game,beatAt,mode:sample.game?'game':'music',
   state:!enabled()?'off':status.state==='error'?'error':!fresh?(status.state==='starting'?'starting':'listening'):playing?(locked?'locked':'detecting'):'listening'};
 }
 function publish(){
  const data=snapshot(),win=getWindow();
  if(win&&!win.isDestroyed())win.webContents.send('aki:music-status',data);
 }
 const trusted=event=>{try{return /\/listen\/listen\.html(?:[?#]|$)/.test(event.sender.getURL());}catch(_){return false;}};
 ipcMain.on('listen:status',(event,data)=>{if(!trusted(event))return;status={state:data?.state||'off',detail:String(data?.detail||'')};if(['off','error','ended'].includes(status.state)){lastSound=0;lastSample=0;sample={level:0,bpm:0,locked:false};}publish();});
 ipcMain.on('listen:level',(event,data)=>{
  if(!trusted(event)||!data||typeof data!=='object')return;
  sample=data;lastSample=Date.now();if(Number(data.rms??data.level)>.003)lastSound=lastSample;publish();
 });
 ipcMain.on('listen:beat',(event,data)=>{
  if(!trusted(event)||!data?.locked)return;
  beatAt=Date.now()+Math.max(-200,Math.min(400,Number(data.untilBeat)*1000||0));publish();
 });
 const timer=setInterval(publish,250);app.once('will-quit',()=>clearInterval(timer));
 return{snapshot,publish};
}
module.exports={install};
