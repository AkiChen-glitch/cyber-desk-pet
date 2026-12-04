'use strict';
function start({api,action,open,getWindow}){
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 setTimeout(async()=>{
  const {app,fs,path,store,chars,pets}=api,out=process.env.AKI_TEST_OUTPUT,results=[];
  const check=(name,ok)=>{results.push({name,ok:!!ok});if(!ok)throw Error(name);};
  const hash=slot=>require('crypto').createHash('sha256').update(fs.readFileSync(path.join(chars.dirOf('Cyber-Aki'),chars.read('Cyber-Aki')[slot]))).digest('hex');
  try{
   const size=store.list()[0].size;
   for(const style of ['short','ponytail']){
    await action('hairstyle',style);await action('outfit','original');
    const head=hash('head1'),body=hash('body'),joint=JSON.stringify(store.data.aki.layerJoints[style]);
    await action('outfit','pink');await wait(800);
    check(style+' original face retained',hash('head1')===head);
    check(style+' original size retained',store.list()[0].size===size);
    check(style+' original neck joint retained',JSON.stringify(store.data.aki.layerJoints[style])===joint);
    const n=pets.get(store.list()[0].id);
    await n.win.webContents.executeJavaScript(`document.body.style.background='#f3f0f4'`);
    const crop={x:Math.round(n.geom.side-8),y:Math.round(n.geom.bubbleZone-(n.lift||0)-8),width:Math.round(n.geom.size+16),height:Math.round(n.geom.size+16)};
    for(const pose of ['normal','pressed','pat']){
     await n.win.webContents.executeJavaScript(pose==='normal'?'pose(false)':pose==='pressed'?'pose(true)':`(async()=>{pose(false);const cx=GEOM.side+GEOM.size/2,y=BZ()+GEOM.size*.27;for(let i=0;i<18;i++){elStack.dispatchEvent(new PointerEvent('pointermove',{clientX:cx+Math.sin(i*Math.PI/2)*GEOM.size*.16,clientY:y,pointerType:'mouse',buttons:0,bubbles:true}));await new Promise(r=>setTimeout(r,20));}})()`);
     await wait(130);
     fs.writeFileSync(path.join(out,style+'-'+pose+'.png'),(await n.win.webContents.capturePage(crop)).toPNG());
    }
    await action('outfit','original');check(style+' original clothes restored',hash('body')===body);
    await action('outfit','pink');
   }
   await action('hairstyle','short');check('pink retained across hairstyle changes',store.data.aki.outfit==='pink');
   open('appearance');await wait(700);
   check('pink option available in workspace',await getWindow().webContents.executeJavaScript(`!!document.querySelector('[data-outfit="pink"][aria-pressed="true"]')`));
   fs.writeFileSync(path.join(out,'workspace.png'),(await getWindow().webContents.capturePage()).toPNG());
  }catch(error){results.push({name:'error',ok:false,detail:error.stack});}
  fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(results,null,2));app.exit(results.every(r=>r.ok)?0:1);
 },3500);
}
module.exports={start};
