'use strict';
const fs=require('fs'),path=require('path');
const ID='Cyber-Aki',slots=['body','body2','head1','head2','head3','head4','head5'];
function install({store,chars,pushPet,pets}){
 const outfit=require('./outfit').install({store,chars,pushPet});
 const selectedOutfit=outfit.current();
 if(selectedOutfit==='pink')outfit.set('original',{notify:false});
 const repair=require('./layer-repair').install({store,chars});
 if(selectedOutfit==='pink')outfit.set('pink',{notify:false});
 const profiles=path.join(path.dirname(chars.dir),'Aki造型');
 function save(style){
   const dir=path.join(profiles,style);fs.mkdirSync(dir,{recursive:true});const c=chars.read(ID),map={};
   for(const slot of slots){if(!c[slot]){map[slot]='';continue;}const file=path.join(chars.dirOf(ID),c[slot]);if(!fs.existsSync(file))continue;const name=slot+path.extname(file);fs.copyFileSync(file,path.join(dir,name));map[slot]=name;}
   fs.writeFileSync(path.join(dir,'images.json'),JSON.stringify(map));
 }
 function set(style){
   if(!['short','ponytail'].includes(style))throw Error('未知发型');
   if(store.data.aki.hairstyle===style)return;
   const selected=outfit.current();
   if(selected==='pink')outfit.set('original',{notify:false});
   save(store.data.aki.hairstyle);
   let dir=path.join(profiles,style);
   if(!fs.existsSync(path.join(dir,'images.json')))dir=path.join(__dirname,'../../assets/aki-styles',style);
   const map=JSON.parse(fs.readFileSync(path.join(dir,'images.json'),'utf8')),patch={};
   for(const slot of slots){const name=map[slot];patch[slot]=name?'aki-'+style+'-'+slot+path.extname(name):'';if(name)fs.copyFileSync(path.join(dir,name),path.join(chars.dirOf(ID),patch[slot]));}
   chars.write(ID,patch);chars.refresh();store.data.aki.hairstyle=style;require('./layer-repair').install({store,chars});store.save(true);
   if(selected==='pink')outfit.set('pink',{notify:false});
   for(const p of store.list())pushPet(p.id);
 }
 return {set,save,repair,outfit};
}
module.exports={install};
