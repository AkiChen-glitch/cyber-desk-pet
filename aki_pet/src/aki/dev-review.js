'use strict';
// Optional development-only recording; captures the pet canvas, not the desktop.
async function record(ms,label){
 const source=document.getElementById('akiWalkCanvas'),out=document.createElement('canvas');out.width=760;out.height=270;
 const ctx=out.getContext('2d'),start=performance.now(),base=window.screenX;
 const sheet=document.createElement('canvas');sheet.width=960;sheet.height=260;const sc=sheet.getContext('2d');sc.fillStyle='#edf0f5';sc.fillRect(0,0,960,260);
 const stream=out.captureStream(30),type=MediaRecorder.isTypeSupported('video/webm;codecs=vp9')?'video/webm;codecs=vp9':'video/webm';
 const recorder=new MediaRecorder(stream,{mimeType:type}),chunks=[];let running=true,shot=0;
 recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
 function draw(){
   if(!running)return;const elapsed=performance.now()-start;
   ctx.fillStyle='#edf0f5';ctx.fillRect(0,0,760,270);ctx.fillStyle='#536175';ctx.font='14px Microsoft YaHei';ctx.fillText(label,22,25);
   ctx.strokeStyle='#a8b4c8';ctx.beginPath();ctx.moveTo(15,235);ctx.lineTo(745,235);ctx.stroke();
   const x=Math.max(25,Math.min(540,100+window.screenX-base));ctx.drawImage(source,x,45,190,190);
   if(shot<6&&elapsed>=shot*ms/6){sc.drawImage(source,shot*160,50,160,160);shot++;}
   requestAnimationFrame(draw);
 }
 draw();recorder.start();await new Promise(r=>setTimeout(r,ms));
 const stopped=new Promise(r=>recorder.onstop=r);recorder.stop();await stopped;running=false;stream.getTracks().forEach(t=>t.stop());
 const blob=new Blob(chunks,{type}),buffer=await blob.arrayBuffer();let binary='';for(const byte of new Uint8Array(buffer))binary+=String.fromCharCode(byte);
 return{video:btoa(binary),sheet:sheet.toDataURL('image/png').split(',')[1]};
}
function start({api,action,walking}){
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 setTimeout(async()=>{
  const {fs,path,pets,store,screen,placeWin,app}=api,out=process.env.AKI_TEST_OUTPUT||app.getPath('userData');fs.mkdirSync(out,{recursive:true});
  try{
   if(process.argv.includes('--aki-pink-motion-review'))await action('outfit','pink');
   const p=store.list()[0],n=pets.get(p.id),g=n.geom,area=screen.getDisplayMatching(n.win.getBounds()).workArea;
   for(const style of ['short','ponytail']){
    if(store.data.aki.walk){await action('walk');await wait(500);}
    await action('hairstyle',style);placeWin(n,area.x+100-g.side,n.win.getBounds().y-(n.lift||0));
    const motion=walking.status().motion;if(motion){motion.x=n.win.getBounds().x;motion.direction=1;motion.velocity=0;motion.phase=0;}
    await action('walk');await wait(650);
    const data=await n.win.webContents.executeJavaScript(`(${record.toString()})(3600,${JSON.stringify(style==='short'?'短发 · 位移同步步频':'小马尾 · 位移同步步频')})`);
    fs.writeFileSync(path.join(out,style+'-walk.webm'),Buffer.from(data.video,'base64'));fs.writeFileSync(path.join(out,style+'-poses.png'),Buffer.from(data.sheet,'base64'));
   }
   await action('walk');await wait(500);
   placeWin(n,area.x+area.width-g.side-.9*g.size-10,n.win.getBounds().y-(n.lift||0));
   Object.assign(walking.status().motion,{x:n.win.getBounds().x,direction:1,velocity:0,phase:0});
   await action('walk');await wait(50);
   const data=await n.win.webContents.executeJavaScript(`(${record.toString()})(2400,'屏幕边缘 · 减速转身')`);
   fs.writeFileSync(path.join(out,'turn.webm'),Buffer.from(data.video,'base64'));fs.writeFileSync(path.join(out,'turn-poses.png'),Buffer.from(data.sheet,'base64'));
   fs.writeFileSync(path.join(out,'review-result.json'),JSON.stringify({ok:true,source:__dirname,clips:3}));
  }catch(e){fs.writeFileSync(path.join(out,'review-result.json'),JSON.stringify({ok:false,error:e.stack}));}
  app.exit();
 },4500);
}
module.exports={start};
