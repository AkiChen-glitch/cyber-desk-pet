'use strict';
function start({api,action,music,open,getWindow}){
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 setTimeout(async()=>{
  const {app,fs,path,store,pets,BrowserWindow}=api,out=process.env.AKI_TEST_OUTPUT,results=[];
  const check=(name,ok,detail)=>{results.push({name,ok:!!ok,detail});if(!ok)throw Error(name);};
  const js=code=>getWindow().webContents.executeJavaScript(code);
  let listener=null;
  try{
   if(store.data.aki.walk)await action('walk');
   if(!store.list()[0].music)await action('music');
   store.update(store.list()[0].id,{typing:false});api.pushPet(store.list()[0].id);
   for(let i=0;i<50;i++){
    listener=BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().includes('/listen/listen.html'));
    if(listener&&await listener.webContents.executeJavaScript('!!stream?.getAudioTracks().length'))break;
    await wait(200);
   }
   const live=listener?await listener.webContents.executeJavaScript(`({tracks:stream?.getAudioTracks().length||0,context:ctx?.state||'',improved:typeof Beat.musicEnergy==='function'})`):null;
   results.push({name:'live system audio capture observation',ok:!!live?.tracks,detail:{live,status:music.snapshot()}});
   check('tempo analyzer loaded in capture window',!!listener&&live.improved);
   await listener.webContents.executeJavaScript(`window.__stop();window.__akiFeed=setInterval(()=>{window.listen.level({level:.04,rms:.03,locked:true,bpm:120,period:.5,confidence:3,gain:1});if(!window.__akiLastBeat||performance.now()-window.__akiLastBeat>=500){window.__akiLastBeat=performance.now();window.listen.beat({strength:.8,locked:true,bpm:120,interval:.5,untilBeat:.05});}},50)`);
   open('settings');await wait(900);
   check('BPM appears live in workspace',await js(`document.getElementById('music-bpm').textContent==='120 BPM'`));
   check('status shows locked rhythm',await js(`document.getElementById('music-status').textContent==='节拍已锁定'`));
   const node=pets.get(store.list()[0].id),samples=[];
   await node.win.webContents.executeJavaScript(`window.__nativeBeats=[];const originalBeat=reactor.beat;reactor.beat=(...args)=>{window.__nativeBeats.push(args);return originalBeat(...args);};void 0;`);
   for(let i=0;i<14;i++){samples.push(await node.win.webContents.executeJavaScript(`({transform:getComputedStyle(elNod).transform,native:elNod.getAnimations().some(a=>a.playState==='running')})`));await wait(80);}
   check('locked beats use the original animation engine',await node.win.webContents.executeJavaScript(`window.__nativeBeats.length>=2&&typeof window.AkiMusicMotion==='undefined'`));
   check('original head animation moves',new Set(samples.map(s=>s.transform)).size>2&&samples.some(s=>s.native),samples);
   fs.writeFileSync(path.join(out,'head-nod.png'),(await node.win.webContents.capturePage({x:Math.round(node.geom.side-10),y:Math.round(node.geom.bubbleZone-(node.lift||0)-10),width:node.geom.size+20,height:node.geom.size+20})).toPNG());
   check('replacement motion controls removed',await js(`!document.getElementById('music-motion-form')`));
   fs.writeFileSync(path.join(out,'music-settings.png'),(await getWindow().webContents.capturePage()).toPNG());
   await listener.webContents.executeJavaScript('clearInterval(window.__akiFeed)');await wait(1700);
   check('silence releases tempo lock',!music.snapshot().active&&!music.snapshot().locked);
   check('original head motion settles after silence',await node.win.webContents.executeJavaScript(`!elNod.getAnimations().some(a=>a.playState==='running')`));
   await action('music');await wait(400);
   check('disable music stops motion and updates status',!music.snapshot().enabled&&(await js(`document.getElementById('music-status').textContent==='音乐响应已关闭'`)));
  }catch(error){results.push({name:'error',ok:false,detail:error.stack});}
  fs.writeFileSync(path.join(out,'music-results.json'),JSON.stringify(results,null,2));app.exit(results.every(r=>r.ok)?0:1);
 },4500);
}
module.exports={start};
