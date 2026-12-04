'use strict';
function start({api,action}){
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 setTimeout(async()=>{
  const {app,store,chars,pets,fs,path}=api,out=process.env.AKI_TEST_OUTPUT||app.getPath('userData'),results=[];fs.mkdirSync(out,{recursive:true});
  const check=(name,ok,data)=>{results.push({name,ok:!!ok,data});if(!ok)throw Error(name);};
  try{
   for(const style of ['short','ponytail']){
    await action('hairstyle',style);await action('size',160);
    chars.write('Cyber-Aki',{breathe:false,petOn:true,petArea:'all'});api.pushPet(store.list()[0].id);await wait(650);
    const n=pets.get(store.list()[0].id),js=code=>n.win.webContents.executeJavaScript(code);
    await js(`document.getAnimations().forEach(a=>a.pause());pose(false);patRest(true);document.body.classList.remove('blink');document.body.style.background='#f4f4f4';document.documentElement.style.background='#f4f4f4';window.hoverMetrics=()=>{const image=[elH1,elH2,elH3,elH4].find(img=>getComputedStyle(img).opacity==='1');const canvas=document.createElement('canvas');canvas.width=canvas.height=GEOM.size;const ctx=canvas.getContext('2d');drawFit(ctx,image,0,0,GEOM.size,GEOM.size);const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;let left=canvas.width,right=-1,top=canvas.height,bottom=-1;for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++)if(data[(y*canvas.width+x)*4+3]>16){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}const m=new DOMMatrix(getComputedStyle(elPat).transform);return {image:image.id,width:right-left+1,height:bottom-top+1,scaleX:Math.hypot(m.a,m.b),scaleY:Math.hypot(m.c,m.d)};};void 0;`);
    const normal=await js('hoverMetrics()');
    const crop={x:Math.round(n.geom.side-10),y:Math.round(n.geom.bubbleZone-(n.lift||0)-10),width:180,height:180};
    await wait(60);fs.writeFileSync(path.join(out,style+'-normal.png'),(await n.win.webContents.capturePage(crop)).toPNG());
    // Exercise the same pointermove listeners used by a real mouse, without clicks.
    await js(`(async()=>{const cx=GEOM.side+GEOM.size/2,y=BZ()+GEOM.size*.27;for(let i=0;i<18;i++){const x=cx+Math.sin(i*Math.PI/2)*GEOM.size*.16;elStack.dispatchEvent(new PointerEvent('pointermove',{clientX:x,clientY:y,pointerType:'mouse',buttons:0,bubbles:true}));await new Promise(r=>setTimeout(r,20));}})()`);
    const hover=await js('hoverMetrics()');
    check(style+' pointer movement selects petting expression',hover.image==='h4',hover);
    check(style+' petting keeps head size',Math.abs(hover.width-normal.width)<=1.5&&Math.abs(hover.height-normal.height)<=1.5,{normal,hover});
    check(style+' hover applies no scale transform',Math.abs(hover.scaleX-1)<.0001&&Math.abs(hover.scaleY-1)<.0001,hover);
    fs.writeFileSync(path.join(out,style+'-hover.png'),(await n.win.webContents.capturePage(crop)).toPNG());
    await js("FX.leave();patRest(true);document.body.classList.add('blink')");await wait(160);const blink=await js('hoverMetrics()');
    check(style+' blink keeps head size',blink.image==='h3'&&Math.abs(blink.width-normal.width)<=1.5&&Math.abs(blink.height-normal.height)<=1.5,{normal,blink});
    await js("document.body.classList.remove('blink');pose(true)");await wait(160);const press=await js('hoverMetrics()');
    check(style+' click expression is registered',press.image==='h2'&&Math.abs(press.width-normal.width)<=1.5,{normal,press});
    await js("pose(false);elStack.dispatchEvent(new PointerEvent('pointerleave',{pointerType:'mouse'}));patRest(true);document.body.classList.remove('blink')");await wait(160);
    check(style+' leaving restores neutral expression',(await js('hoverMetrics()')).image==='h1');
   }
  }catch(error){results.push({name:'error',ok:false,data:error.stack});}
  fs.writeFileSync(path.join(out,'hover-results.json'),JSON.stringify(results,null,2));app.exit(results.every(result=>result.ok)?0:1);
 },4000);
}
module.exports={start};
