'use strict';
const fs=require('fs'),path=require('path');
const ID='Cyber-Aki',slots=['body','body2'];
function install({store,chars,pushPet}){
 const root=path.join(path.dirname(chars.dir),'Aki服装');
 const current=()=>store.data.aki.outfit==='pink'?'pink':'original';
 function save(){
  const dir=path.join(root,store.data.aki.hairstyle,current());fs.mkdirSync(dir,{recursive:true});
  const c=chars.read(ID),map={};
  for(const slot of slots){map[slot]=c[slot]?slot+path.extname(c[slot]):'';if(c[slot])fs.copyFileSync(path.join(chars.dirOf(ID),c[slot]),path.join(dir,map[slot]));}
  fs.writeFileSync(path.join(dir,'images.json'),JSON.stringify(map));
 }
 function set(value,{notify=true}={}){
  if(!['original','pink'].includes(value))throw Error('未知服装');
  if(value===current())return;
  const style=store.data.aki.hairstyle,dir=path.join(root,style,value);
  const saved=path.join(dir,'images.json');
  if(value==='original'&&!fs.existsSync(saved))throw Error('原服装记录缺失，已保留当前图片');
  const map=fs.existsSync(saved)?JSON.parse(fs.readFileSync(saved,'utf8')):null;
  for(const slot of slots){const source=map?(map[slot]?path.join(dir,map[slot]):null):path.join(__dirname,'../../assets/aki-outfits/pink',style+'.png');if(source&&!fs.existsSync(source))throw Error('服装素材缺失');}
  save();const patch={};
  for(const slot of slots){const source=map?(map[slot]?path.join(dir,map[slot]):null):path.join(__dirname,'../../assets/aki-outfits/pink',style+'.png');patch[slot]=source?'aki-outfit-'+style+'-'+value+'-'+slot+path.extname(source):'';if(source)fs.copyFileSync(source,path.join(chars.dirOf(ID),patch[slot]));}
  chars.write(ID,patch);chars.refresh();store.data.aki.outfit=value;store.save(true);
  if(notify)for(const pet of store.list())pushPet(pet.id);
 }
 return {set,current,save};
}
module.exports={install};
