'use strict';
const Rig=require('../ui/rig');
function install({app,chars,pets,store,pushPet,getWindow}){
 const ID='Cyber-Aki',drafts=new Map();let version=0;
 function notify(channel,data){const win=getWindow();if(win&&!win.isDestroyed())win.webContents.send(channel,data);}
 function broadcast(channel,data){for(const pet of store.list()){const node=pets.get(pet.id);if(node&&!node.win.isDestroyed())node.win.webContents.send(channel,data);}}
 function commit(id){
  const draft=drafts.get(id);if(!draft)return null;
  clearTimeout(draft.timer);
  const rig=structuredClone(chars.read(ID).rig),part=rig.find(p=>p.id===id);
  if(!part){drafts.delete(id);return null;}
  part.s=Rig.normSettings(part.kind,{...part.s,...draft.settings});
  chars.write(ID,{rig});chars.refresh();drafts.delete(id);
  for(const pet of store.list())pushPet(pet.id);
  const result={ok:true,id,version:draft.version,settings:part.s};
  broadcast('aki:part-committed',result);notify('aki:part-saved',result);
  return result;
 }
 function flush(id){if(id)return commit(id);for(const key of [...drafts.keys()])commit(key);return{ok:true};}
 function edit(payload){
  const id=payload?.id,part=chars.read(ID).rig.find(p=>p.id===id);
  if(!part)throw Error('配件不存在，请刷新后重试');
  if(!payload.settings||typeof payload.settings!=='object'||Array.isArray(payload.settings))throw Error('配件参数无效');
  const previous=drafts.get(id),allowed=Rig.DEF[part.kind],patch={};
  for(const [key,value]of Object.entries(payload.settings)){
   if(!(key in allowed))continue;
   if(typeof allowed[key]==='number'&&!Number.isFinite(Number(value)))throw Error('请填写有效的配件数值');
   patch[key]=value;
  }
  const settings=Rig.normSettings(part.kind,{...part.s,...previous?.settings,...patch});
  if(previous)clearTimeout(previous.timer);
  const draft={id,settings,version:++version,timer:null};drafts.set(id,draft);
  broadcast('aki:part-preview',{id,settings,version:draft.version});
  if(payload.save)return commit(id);
  draft.timer=setTimeout(()=>{try{commit(id);}catch(error){notify('aki:part-saved',{ok:false,id,version:draft.version,reason:error.message});}},350);
  return{ok:true,id,settings,version:draft.version};
 }
 app.on('before-quit',()=>flush());
 return{edit,flush};
}
module.exports={install};
