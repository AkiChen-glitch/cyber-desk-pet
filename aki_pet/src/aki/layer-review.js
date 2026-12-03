'use strict';
function start({api,action,appearance}){
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 setTimeout(async()=>{
  const {app,fs,path,store,chars,pets}=api,out=process.env.AKI_TEST_OUTPUT||app.getPath('userData'),results=[];fs.mkdirSync(out,{recursive:true});
  const check=(name,ok,detail)=>{results.push({name,ok:!!ok,detail});if(!ok)throw Error(name);};
  try{
   for(const style of ['short','ponytail']){
    if(store.data.aki.hairstyle!==style)await action('hairstyle',style);
    const n=pets.get(store.list()[0].id);
    chars.write('Cyber-Aki',{breathe:true,breathAmp:40});api.pushPet(store.list()[0].id);await wait(600);
    const inspect=await n.win.webContents.executeJavaScript(`(()=>{const imgs=[elBody,elBody2,elH1,elH2,elH3,elH4];const animations=document.getAnimations();for(const a of animations){a.pause();if(['body','body2','bob'].includes(a.effect?.target.id))a.currentTime=Number(a.effect.getTiming().duration)/2;}return{canvases:imgs.map(i=>[i.naturalWidth,i.naturalHeight]),scales:['body','body2','bob'].map(id=>getComputedStyle(document.getElementById(id)).scale),joint:getComputedStyle(elHead).transformOrigin};})()`);
    check(style+' registered image sizes',inspect.canvases.every(([w,h])=>w===h&&w>=128),inspect);
    check(style+' breathing remains synchronized',inspect.scales.every(s=>s===inspect.scales[0])&&inspect.scales[0]!=='none',inspect.scales);
    fs.writeFileSync(path.join(out,style+'-breathing.png'),(await n.win.webContents.capturePage()).toPNG());
    await n.win.webContents.executeJavaScript('document.body.style.background="#f4f4f4"');
    const crop={x:Math.round(n.geom.side-10),y:Math.round(n.geom.bubbleZone-(n.lift||0)-12),width:Math.round(n.geom.size+20),height:Math.round(n.geom.size+24)};
    fs.writeFileSync(path.join(out,style+'-preview.png'),(await n.win.webContents.capturePage(crop)).toPNG());
    await n.win.webContents.executeJavaScript('pose(true)');await wait(150);
    fs.writeFileSync(path.join(out,style+'-pressed.png'),(await n.win.webContents.capturePage()).toPNG());
    await n.win.webContents.executeJavaScript('pose(false);react({kind:"key"})');await wait(60);
    fs.writeFileSync(path.join(out,style+'-key.png'),(await n.win.webContents.capturePage()).toPNG());
    await n.win.webContents.executeJavaScript('pose(false);document.body.classList.add("blink")');await wait(80);
    fs.writeFileSync(path.join(out,style+'-blink.png'),(await n.win.webContents.capturePage(crop)).toPNG());
    check(style+' blink uses the registered expression',await n.win.webContents.executeJavaScript('getComputedStyle(elH3).opacity==="1"'));
    await n.win.webContents.executeJavaScript('document.body.classList.remove("blink")');
   }
   check('known active layers were upgraded',store.data.aki.layerVersion===require('../../assets/layer-repair.json').version,appearance.repair);
  }catch(e){results.push({name:'error',ok:false,detail:e.stack});}
  fs.writeFileSync(path.join(out,'layer-results.json'),JSON.stringify(results,null,2));app.exit(results.every(x=>x.ok)?0:1);
 },4000);
}
module.exports={start};
