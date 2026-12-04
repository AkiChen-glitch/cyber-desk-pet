'use strict';
function start({api,action,open,getWindow}){
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 setTimeout(async()=>{
  const {app,fs,path,chars,store,pets}=api,out=process.env.AKI_TEST_OUTPUT,results=[];
  const check=(name,ok,detail)=>{results.push({name,ok:!!ok,detail});if(!ok)throw Error(name);};
  const js=code=>getWindow().webContents.executeJavaScript(code);
  const raw=()=>JSON.parse(fs.readFileSync(path.join(chars.dirOf('Cyber-Aki'),'character.json'),'utf8'));
  const saved=id=>raw().rig.find(p=>p.id===id);
  const input=async(id,name,value)=>js(`{const form=document.querySelector('[data-part-form="${id}"]');const input=form.elements.namedItem('${name}');input.value=${JSON.stringify(value)};input.dispatchEvent(new Event('input',{bubbles:true}));}`);
  try{
   if(store.data.aki.walk)await action('walk');
   let part=chars.read('Cyber-Aki').rig.find(p=>p.kind==='prop'&&p.img);
   if(!part){await action('rigAdd','prop');part=chars.read('Cyber-Aki').rig.at(-1);chars.setRigImage('Cyber-Aki',part.id,path.join(__dirname,'../../assets/accessories/black-guitar/黑色吉他_Q版挂件.png'));chars.refresh();api.pushPet(store.list()[0].id);}
   const id=part.id,image=part.img||chars.read('Cyber-Aki').rig.find(p=>p.id===id).img;
   open('parts');await wait(900);
   check('position rotation and scaling controls exist',await js(`['posX','posY','rotation','scale'].every(name=>!!document.querySelector('[data-part-form="${id}"] [name="'+name+'"]'))`));
   const before=saved(id).s;
   await input(id,'rotation',45);await input(id,'posX',120);await input(id,'posY',30);await input(id,'scale',90);await wait(120);
   const node=pets.get(store.list()[0].id),preview=await node.win.webContents.executeJavaScript(`({settings:RV.state('${id}').part.s,pose:RV.state('${id}').rest})`);
   check('rotation position scale preview before saving',preview.settings.rotation===45&&preview.settings.scale===90&&preview.settings.pos[0]===120&&Math.abs(preview.pose.rot-Math.PI/4)<1e-9,preview);
   check('preview does not write on every input',JSON.stringify(saved(id).s)===JSON.stringify(before));
   await wait(550);
   check('parameters save automatically without pressing save',saved(id).s.rotation===45&&saved(id).s.pos[0]===120&&saved(id).s.scale===90);
   check('accessory image retained',saved(id).img===image);
   check('autosave status visible',await js(`document.querySelector('[data-part-form="${id}"] [data-part-state]').textContent.includes('保存')`));
   await js(`(async()=>{const form=document.querySelector('[data-part-form="${id}"]');form.elements.namedItem('rotation').focus();for(let i=0;i<25;i++){form.elements.namedItem('rotation').value=-40-i;form.elements.namedItem('rotation').dispatchEvent(new Event('input',{bubbles:true}));await new Promise(r=>setTimeout(r,12));}})()`);await wait(550);
   const final=await node.win.webContents.executeJavaScript(`RV.state('${id}').rest.rot`);
   check('rapid dragging keeps final angle without snapping back',saved(id).s.rotation===-64&&Math.abs(final-(-64*Math.PI/180))<1e-9,{saved:saved(id).s.rotation,rendered:final});
   check('autosaving keeps focused control',await js(`document.activeElement.name==='rotation'`));
   await js(`{const form=document.querySelector('[data-part-form="${id}"]');const input=form.querySelector('[data-number-for="posX"]');input.value=-115;input.dispatchEvent(new Event('input',{bubbles:true}));}`);await wait(100);
   check('numeric position entry previews immediately',(await node.win.webContents.executeJavaScript(`RV.state('${id}').part.s.pos[0]`))===-115);
   await input(id,'rotation',90);await js(`document.querySelector('[data-part-form="${id}"]').requestSubmit()`);await wait(150);
   check('manual save button still saves immediately',saved(id).s.rotation===90&&saved(id).s.pos[0]===-115);
   await input(id,'anim','still');await wait(550);
   const mirrorBase={...saved(id).s};
   for(const axis of ['flipX','flipY']){
    await node.win.webContents.executeJavaScript(`window.__mirrorBefore=RV.cvOf('${id}').toDataURL();void 0;`);
    await js(`{const input=document.querySelector('[data-part-form="${id}"] [name="${axis}"]');input.checked=true;input.dispatchEvent(new Event('input',{bubbles:true}));}`);await wait(100);
    check(axis+' mirrors immediately before autosave',await node.win.webContents.executeJavaScript(`RV.state('${id}').part.s.${axis}===true&&RV.state('${id}').rest.${axis}===true`));
    check(axis+' changes rendered pixels',await node.win.webContents.executeJavaScript(`RV.cvOf('${id}').toDataURL()!==window.__mirrorBefore`));
    await wait(450);check(axis+' autosaves',saved(id).s[axis]===true);
   }
   check('mirror preserves position rotation scale and image',saved(id).img===image&&saved(id).s.rotation===mirrorBase.rotation&&saved(id).s.scale===mirrorBase.scale&&JSON.stringify(saved(id).s.pos)===JSON.stringify(mirrorBase.pos));
   for(const axis of ['flipX','flipY'])await js(`{const input=document.querySelector('[data-part-form="${id}"] [name="${axis}"]');input.checked=false;input.dispatchEvent(new Event('input',{bubbles:true}));}`);
   await wait(550);check('both mirror axes can be reset',saved(id).s.flipX===false&&saved(id).s.flipY===false);
   const state=await action('rigAdd','prop'),second=state.character.rig.at(-1).id;
   chars.setRigImage('Cyber-Aki',second,path.join(__dirname,'../../assets/tray-32.png'));chars.refresh();api.pushPet(store.list()[0].id);await js(`refresh().then(()=>rebuild('parts'))`);await wait(200);
   await input(id,'rotation',15);await input(second,'rotation',-30);await input(second,'scale',110);await wait(650);
   check('two accessories save without overwriting each other',saved(id).s.rotation===15&&saved(second).s.rotation===-30&&saved(second).s.scale===110);
   await input(id,'posX',80);await wait(80);await js(`document.querySelector('[data-part-toggle="${id}"]').click()`);await wait(400);
   check('hide flushes pending edits and preserves position',saved(id).on===false&&saved(id).s.pos[0]===80);
   await js(`document.querySelector('[data-part-toggle="${id}"]').click()`);await wait(250);
   await input(second,'rotation',80);await wait(80);await js(`document.querySelector('[data-part-delete="${second}"]').click()`);await wait(650);
   check('deletion during editing does not resurrect accessory',!saved(second)&&!!saved(id));
   await input(id,'posX',70);await wait(80);getWindow().close();await wait(600);
   check('closing workspace still saves pending edits',saved(id).s.pos[0]===70);
   open('parts');await wait(650);
   check('reopening workspace restores edited values',await js(`document.querySelector('[data-part-form="${id}"] [name="posX"]').value==='70'`));
   fs.writeFileSync(path.join(out,'parts-controls.png'),(await getWindow().webContents.capturePage()).toPNG());
   fs.writeFileSync(path.join(out,'accessory-preview.png'),(await node.win.webContents.capturePage({x:Math.round(node.geom.side-10),y:Math.round(node.geom.bubbleZone-(node.lift||0)-10),width:node.geom.size+20,height:node.geom.size+20})).toPNG());
  }catch(error){results.push({name:'error',ok:false,detail:error.stack});}
  fs.writeFileSync(path.join(out,'transform-results.json'),JSON.stringify(results,null,2));app.exit(results.every(r=>r.ok)?0:1);
 },4000);
}
module.exports={start};
