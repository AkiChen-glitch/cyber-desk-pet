'use strict';
function start({api,action,open,getWindow}){
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 setTimeout(async()=>{
  const {app,fs,path,chars,store}=api,out=process.env.AKI_TEST_OUTPUT,results=[];
  const dialog=require('electron').dialog,originalOpen=dialog.showOpenDialog;
  const check=(name,ok,detail)=>{results.push({name,ok:!!ok,detail});if(!ok)throw Error(name);};
  const js=code=>getWindow().webContents.executeJavaScript(code);
  let picks=0,cancel=false;
  dialog.showOpenDialog=async()=>{picks++;return cancel?{canceled:true,filePaths:[]}:{canceled:false,filePaths:[path.join(__dirname,'../../assets/tray-32.png')]};};
  const current=()=>chars.read('Cyber-Aki');
  async function click(selector){await js(`document.querySelector(${JSON.stringify(selector)}).click()`);for(let i=0;i<40;i++){await wait(80);if(await js('!busy'))return;}throw Error('UI did not finish '+selector);}
  try{
   open('parts');await wait(800);
   const size=store.list()[0].size;
   const initialRig=structuredClone(current().rig);
   for(const kind of ['prop','ear','tail','wing']){
    const ids=new Set(current().rig.map(p=>p.id)),before=picks;
    await js(`document.getElementById('part-kind').value=${JSON.stringify(kind)}`);await click('#add-part');
    const added=current().rig.find(p=>!ids.has(p.id));
    check(kind+' add opens picker and persists picture',picks===before+1&&added?.img&&added.on);
    const id=added.id;
    check(kind+' card shows selected image',await js(`document.querySelector('[data-part-clear="${id}"]').disabled===false`));
    await click(`[data-part-clear="${id}"]`);
    check(kind+' picture can be cleared without deleting part',current().rig.some(p=>p.id===id&&!p.img));
    check(kind+' clear button reflects empty state',await js(`document.querySelector('[data-part-clear="${id}"]').disabled`));
    await click(`[data-part-image="${id}"]`);check(kind+' picture can be selected again',!!current().rig.find(p=>p.id===id)?.img);
    await click(`[data-part-delete="${id}"]`);check(kind+' part can be deleted',!current().rig.some(p=>p.id===id));
   }
   const count=current().rig.length;cancel=true;await click('#add-part');cancel=false;
   check('cancel leaves no empty draft',current().rig.length===count);
   for(const slot of ['partTop','partTop2','partTop3']){
    await click(slot==='partTop'?'#pick-top':`[data-top-image="${slot}"]`);
    check(slot+' top image selected',!!current()[slot]);
    const image=current()[slot];
    await click(`[data-top-toggle="${slot}"]`);
    check(slot+' can hide without removing image',current()[slot+'On']===false&&current()[slot]===image);
    const node=api.pets.get(store.list()[0].id);
    check(slot+' hidden from pet rendering',await node.win.webContents.executeJavaScript(`!PV.onViews().some(view=>view.prefix==='${slot}')`));
    await click(`[data-top-toggle="${slot}"]`);
    check(slot+' can show original image again',current()[slot+'On']===true&&current()[slot]===image);
    check(slot+' clear available',await js(`!document.querySelector('[data-top-clear="${slot}"]').disabled`));
    await click(`[data-top-clear="${slot}"]`);check(slot+' top image deleted',!current()[slot]);
    check(slot+' deletion reflected in UI',await js(`document.querySelector('[data-top-clear="${slot}"]').disabled`));
   }
   check('existing accessories retained',JSON.stringify(current().rig)===JSON.stringify(initialRig));
   check('pet size and single character retained',store.list().length===1&&store.list()[0].size===size);
   fs.writeFileSync(path.join(out,'parts.png'),(await getWindow().webContents.capturePage()).toPNG());
   const persisted=JSON.parse(fs.readFileSync(path.join(chars.dirOf('Cyber-Aki'),'character.json'),'utf8'));
   check('deletions persist in character file',!persisted.partTop&&!persisted.partTop2&&!persisted.partTop3&&persisted.rig.length===initialRig.length);
  }catch(error){results.push({name:'error',ok:false,detail:error.stack});}
  finally{dialog.showOpenDialog=originalOpen;}
  fs.writeFileSync(path.join(out,'parts-results.json'),JSON.stringify(results,null,2));app.exit(results.every(r=>r.ok)?0:1);
 },4000);
}
module.exports={start};
