'use strict';
async function inspect(frameSets){
 const results=[],check=(name,ok,data)=>{results.push({name,ok:!!ok,data});};
 const make=size=>{const c=document.createElement('canvas');c.width=c.height=size;return c;};
 const solid=make(64),sc=solid.getContext('2d');sc.fillStyle='rgb(30,70,120)';sc.fillRect(0,0,64,64);
 const old=make(64),oc=old.getContext('2d');oc.globalAlpha=.5;oc.drawImage(solid,0,0);oc.drawImage(solid,0,0);
 const legacyAlpha=oc.getImageData(32,32,1,1).data[3];
 const target=make(64),compositor=AkiWalkComposite.create(target);
 for(const side of [0,.25,.5,.75,1]){
  compositor.draw({images:[solid,solid,solid,solid],phase:.235,side,drawFront:c=>c.drawImage(solid,0,0)});
  const pixel=Array.from(target.getContext('2d').getImageData(32,32,1,1).data);
  check('opaque colour stays opaque at blend '+side,pixel[3]===255&&pixel.slice(0,3).every((v,i)=>Math.abs(v-[30,70,120][i])<=1),{legacyAlpha,pixel});
 }
 const images=await Promise.all(Object.entries(frameSets).map(async([style,urls])=>[style,await Promise.all(urls.map(url=>new Promise((r,j)=>{const im=new Image();im.onload=()=>r(im);im.onerror=j;im.src=url;})))]));
 const sheet=document.createElement('canvas');sheet.width=880;sheet.height=images.length*240;const sheetCtx=sheet.getContext('2d');sheetCtx.fillStyle='#f4f4f4';sheetCtx.fillRect(0,0,sheet.width,sheet.height);
 for(const [row,[style,frames]] of images.entries()){
  const destination=make(800),renderer=AkiWalkComposite.create(destination),references=frames.map(image=>{const c=make(800);c.getContext('2d').drawImage(image,0,0);return c.getContext('2d').getImageData(0,0,800,800).data;});
  for(let i=0;i<4;i++){
   renderer.draw({images:frames,phase:i/4,side:1,drawFront:()=>{}});const actual=destination.getContext('2d').getImageData(0,0,800,800).data;let difference=0,alphaDifference=0;
   for(let n=0;n<actual.length;n+=4){if(Math.abs(actual[n+3]-references[i][n+3])>1)alphaDifference++;if(references[i][n+3]>=64&&[0,1,2].some(k=>Math.abs(actual[n+k]-references[i][n+k])>1))difference++;}
   check(style+' intact pose '+i+' preserves source colour and alpha',difference===0&&alphaDifference===0,{difference,alphaDifference});
   sheetCtx.drawImage(destination,i*220,row*240,220,220);
   sheetCtx.fillStyle='#4d4e65';sheetCtx.font='12px Microsoft YaHei';sheetCtx.fillText((style.startsWith('short')?'短发':'单马尾')+(style.endsWith('-pink')?' · 粉装':' · 黑装')+' · 步态 '+(i+1),i*220+10,row*240+235);
   renderer.draw({images:frames,phase:(i+.94)/4,side:1,drawFront:()=>{}});const blend=destination.getContext('2d').getImageData(0,0,800,800).data;let checked=0,faded=0;
   for(let y=380;y<510;y++)for(let x=300;x<550;x++){const offset=(y*800+x)*4+3,a=references[i][offset],b=references[(i+1)%4][offset];if(a>=250&&b>=250){checked++;if(blend[offset]<Math.min(a,b)-1)faded++;}}
   check(style+' neck preserves source opacity between poses '+i,checked>500&&faded===0,{checked,faded});
   check(style+' transparent background retained '+i,blend[3]===0);
  }
 }
 return{results,sheet:sheet.toDataURL('image/png').split(',')[1]};
}
function start({api,walking}){
 setTimeout(async()=>{
  const {app,fs,path,pets,store}=api,out=process.env.AKI_TEST_OUTPUT||app.getPath('userData');fs.mkdirSync(out,{recursive:true});
  try{const n=pets.get(store.list()[0].id),result=await n.win.webContents.executeJavaScript(`(${inspect.toString()})(${JSON.stringify(walking.frames)})`);fs.writeFileSync(path.join(out,'opacity-results.json'),JSON.stringify(result.results,null,2));fs.writeFileSync(path.join(out,'walk-poses.png'),Buffer.from(result.sheet,'base64'));app.exit(result.results.every(r=>r.ok)?0:1);}
  catch(error){fs.writeFileSync(path.join(out,'opacity-results.json'),JSON.stringify([{name:'error',ok:false,data:error.stack}]));app.exit(1);}
 },4000);
}
module.exports={start};
