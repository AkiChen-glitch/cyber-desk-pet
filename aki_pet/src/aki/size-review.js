'use strict';
function start({api,action}){
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 setTimeout(async()=>{
  const {app,fs,path,pets,store}=api,out=process.env.AKI_TEST_OUTPUT||app.getPath('userData'),checks=[];fs.mkdirSync(out,{recursive:true});
  function check(name,ok,data){checks.push({name,ok:!!ok,data});if(!ok)throw Error(name);}
  async function measure(){
   const n=pets.get(store.list()[0].id);
   return n.win.webContents.executeJavaScript(`(()=>{document.getAnimations().forEach(a=>a.pause());if(breathAnim)breathAnim.cancel();pose(false);document.body.classList.remove('blink','petting','petting4','press');const canvas=document.createElement('canvas');canvas.width=innerWidth;canvas.height=innerHeight;const ctx=canvas.getContext('2d');const size=GEOM.size,x=GEOM.side,y=GEOM.bubbleZone-LIFT;drawFit(ctx,elBody,x,y,size,size);drawFit(ctx,elH1,x,y,size,size);const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;let top=canvas.height,bottom=-1,left=canvas.width,right=-1;for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++)if(data[(y*canvas.width+x)*4+3]>16){top=Math.min(top,y);bottom=Math.max(bottom,y);left=Math.min(left,x);right=Math.max(right,x);}return {height:bottom-top+1,bottom:bottom-(GEOM.bubbleZone-LIFT),top:top-(GEOM.bubbleZone-LIFT),width:right-left+1,parameter:PET.size};})()`);
  }
  try{
   for(const size of [120,160,240]){
    await action('size',size);const readings=[];
    for(const style of ['short','ponytail']){
     await action('hairstyle',style);await wait(650);const info=await measure();readings.push(info);
     check(style+' keeps size '+size,store.list()[0].size===size&&info.parameter===size,info);
     if(size===160){const n=pets.get(store.list()[0].id);await n.win.webContents.executeJavaScript('document.body.style.background="#f4f4f4";document.documentElement.style.background="#f4f4f4"');await wait(70);fs.writeFileSync(path.join(out,style+'-160.png'),(await n.win.webContents.capturePage({x:Math.round(n.geom.side-10),y:Math.round(n.geom.bubbleZone-(n.lift||0)-10),width:180,height:180})).toPNG());}
    }
    check('equal visible height at '+size,Math.abs(readings[0].height-readings[1].height)<=1,readings);
    check('equal ground line at '+size,Math.abs(readings[0].bottom-readings[1].bottom)<=1,readings);
   }
   await action('size',160);
  }catch(error){checks.push({name:'error',ok:false,data:error.stack});}
  fs.writeFileSync(path.join(out,'size-results.json'),JSON.stringify(checks,null,2));app.exit(checks.every(c=>c.ok)?0:1);
 },4000);
}
module.exports={start};
