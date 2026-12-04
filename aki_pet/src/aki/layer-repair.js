'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto');
function install({store,chars}){
 const root=path.join(__dirname,'../../assets'),manifest=JSON.parse(fs.readFileSync(path.join(root,'layer-repair.json'),'utf8'));
 const hash=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
 const profileRoot=path.join(path.dirname(chars.dir),'Aki造型'),active=store.data.aki.hairstyle;
 let backupRoot=null;const report=[];
 function backup(file,relative){
   if(!backupRoot)backupRoot=path.join(path.dirname(chars.dir),'图层修复备份',new Date().toISOString().replace(/[:.]/g,'-'));
   const target=path.join(backupRoot,relative);fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(file,target);
 }
 function repair(style,dir,mapping,kind){
   const entry=manifest.styles[style],slots=Object.keys(entry.images).filter(k=>entry.images[k]);
   const matches=slots.every(slot=>mapping[slot]&&fs.existsSync(path.join(dir,mapping[slot]))&&[...entry.legacy[slot],entry.hashes[slot]].includes(hash(path.join(dir,mapping[slot]))));
   if(!matches){report.push({style,kind,status:'custom-preserved'});return false;}
   let updated=0;
   for(const slot of slots){const target=path.join(dir,mapping[slot]);if(hash(target)===entry.hashes[slot])continue;backup(target,path.join(kind,style,path.basename(target)));const staged=target+'.aki-layer-tmp';fs.copyFileSync(path.join(root,'aki-styles',style,entry.images[slot]),staged);fs.renameSync(staged,target);updated++;}
   report.push({style,kind,status:updated?'repaired':'current',updated});return true;
 }
 // Outfit caches also contain original body layers. Upgrade only known bundled
 // art, so switching clothes cannot restore the old neck position.
 for(const style of Object.keys(manifest.styles))for(const outfit of ['original','pink']){
   const dir=path.join(path.dirname(chars.dir),'Aki服装',style,outfit),mappingFile=path.join(dir,'images.json');
   if(!fs.existsSync(mappingFile))continue;
   const mapping=JSON.parse(fs.readFileSync(mappingFile,'utf8'));
   for(const slot of ['body','body2']){
     if(!mapping[slot])continue;const target=path.join(dir,mapping[slot]);if(!fs.existsSync(target))continue;
     const entry=manifest.styles[style],pink=manifest.outfitBodyMigrations?.[style]?.pink;
     const legacy=outfit==='original'?entry.legacy[slot]:pink?.legacy;
     const expected=outfit==='original'?entry.hashes[slot]:pink?.hash;
     if(!legacy||hash(target)===expected||!legacy.includes(hash(target)))continue;
     backup(target,path.join('outfit-cache',style,outfit,mapping[slot]));
     const source=outfit==='original'?path.join(root,'aki-styles',style,entry.images[slot]):path.join(root,'aki-outfits/pink',style+'.png');
     const staged=target+'.aki-layer-tmp';fs.copyFileSync(source,staged);fs.renameSync(staged,target);
   }
 }
 const configFile=path.join(chars.dirOf('Cyber-Aki'),'character.json'),config=JSON.parse(fs.readFileSync(configFile,'utf8'));
 for(const style of ['short','ponytail']){
   const dir=path.join(profileRoot,style),mappingFile=path.join(dir,'images.json');
   if(fs.existsSync(mappingFile)){const map=JSON.parse(fs.readFileSync(mappingFile,'utf8'));repair(style,dir,map,'saved-profile');}
 }
 const upgraded=repair(active,chars.dirOf('Cyber-Aki'),config,'active');
 if(upgraded){store.data.aki.layerJoints=Object.fromEntries(Object.entries(manifest.styles).map(([style,data])=>[style,data.joint]));store.data.aki.layerVersion=manifest.version;}
 else if(store.data.aki.layerJoints)delete store.data.aki.layerJoints[active];
 if(backupRoot)backup(configFile,'character.json');
 chars.refresh();store.save(true);
 return{report,backupRoot};
}
module.exports={install};
