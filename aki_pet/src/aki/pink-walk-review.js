'use strict';
function start({api,action,walking}){
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 setTimeout(async()=>{
  const {app,fs,path,store,pets,placeWin,screen}=api,out=process.env.AKI_TEST_OUTPUT,results=[];
  const check=(name,ok,detail)=>{results.push({name,ok:!!ok,detail});if(!ok)throw Error(name);};
  const n=pets.get(store.list()[0].id),contents=n.win.webContents,send=contents.send.bind(contents),packets=[],walks=[];
  let monitor=false;
  contents.send=function(channel,payload,...args){if(monitor&&channel==='pet:data')packets.push(payload.char.bodyUrl);if(monitor&&channel==='aki:walk-frame')walks.push(payload);return send(channel,payload,...args);};
  const js=code=>contents.executeJavaScript(code);
  function isPink(url){
   const image=require('electron').nativeImage.createFromDataURL(url).resize({width:128,height:128});
   const pixels=image.toBitmap();let pink=0;
   for(let y=70;y<96;y++)for(let x=35;x<94;x++){const offset=(y*128+x)*4,b=pixels[offset],g=pixels[offset+1],r=pixels[offset+2],a=pixels[offset+3];if(a>120&&r>130&&g>65&&g<210&&r>g+12&&b>g+3&&b>110)pink++;}
   return pink>150;
  }
  try{
   if(store.data.aki.walk)await action('walk');
   await action('page','home');await action('outfit','pink');await action('size',200);await action('hairstyle','ponytail');
   const area=screen.getDisplayMatching(n.win.getBounds()).workArea;
   monitor=true;
   for(const style of ['short','ponytail','short','ponytail']){
    const before=packets.length;await action('hairstyle',style);await wait(250);
    const emitted=packets.slice(before);
    check(style+' switch never broadcasts black clothes',emitted.length>0&&emitted.every(isPink),{packets:emitted.length,pink:emitted.map(isPink)});
   }
   for(const style of ['short','ponytail']){
    await action('hairstyle',style);
    for(const direction of [1,-1]){
     placeWin(n,area.x+area.width/2-n.geom.side,n.win.getBounds().y-(n.lift||0));
     const motion=walking.status().motion;
     if(motion)Object.assign(motion,{x:n.win.getBounds().x,direction,velocity:0,phase:0,mode:'idle'});
     const from=walks.length;await action('walk');await wait(900);
     check(style+' uses pink frames moving '+direction,walks.slice(from).some(p=>p.active&&p.style===style+'-pink'&&p.frames?.length===4));
     check(style+' displays animation moving '+direction,await js(`document.body.classList.contains('aki-walking')&&document.getElementById('akiWalkCanvas').style.display==='block'`));
     const crop={x:Math.round(n.geom.side-8),y:Math.round(n.geom.bubbleZone-(n.lift||0)-8),width:n.geom.size+16,height:n.geom.size+16};
     fs.writeFileSync(path.join(out,style+(direction===1?'-right':'-left')+'.png'),(await contents.capturePage(crop)).toPNG());
     await action('walk');await wait(650);
     check(style+' stops on pink front pose '+direction,(await js(`!document.body.classList.contains('aki-walking')`))&&isPink(packets[packets.length-1]));
    }
   }
   placeWin(n,area.x+area.width-n.geom.side-.9*n.geom.size-1,n.win.getBounds().y-(n.lift||0));
   Object.assign(walking.status().motion,{x:n.win.getBounds().x,direction:1,velocity:0,phase:0,mode:'idle'});
   const from=walks.length;await action('walk');await wait(2200);
   check('pink turns at screen edge',walks.slice(from).some(p=>p.turn>0)&&walks.slice(from).some(p=>p.flip===true),{status:walking.status(),packets:walks.slice(from).map(p=>({active:p.active,turn:p.turn,flip:p.flip,style:p.style})).filter((_,i)=>i%5===0)});
   await action('walk');await wait(600);
   check('all active walking packets use pink outfit',walks.filter(p=>p.active).every(p=>p.style.endsWith('-pink')));
   check('four distinct poses per hairstyle',['short-pink','ponytail-pink'].every(style=>new Set(walking.frames[style]).size===4));
  }catch(error){results.push({name:'error',ok:false,detail:error.stack});}
  contents.send=send;fs.writeFileSync(path.join(out,'pink-walk-results.json'),JSON.stringify(results,null,2));app.exit(results.every(r=>r.ok)?0:1);
 },4000);
}
module.exports={start};
