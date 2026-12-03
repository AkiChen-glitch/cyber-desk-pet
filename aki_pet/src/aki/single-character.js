'use strict';
const fs=require('fs'),path=require('path');
const ID='Cyber-Aki';
function install(){
 const {Store,DEFAULT_PET}=require('../store');
 const {Characters}=require('../characters');
 const load=Store.prototype.load;
 Store.prototype.load=function(){
   load.call(this);
   let raw={};try{raw=JSON.parse(fs.readFileSync(this.file,'utf8'));}catch(_){}
   const old=this.data.pets||[];
   if(old.length!==1||old[0].charId!==ID){
     const backup=path.join(path.dirname(this.file),'历史角色备份');fs.mkdirSync(backup,{recursive:true});
     if(fs.existsSync(this.file))fs.copyFileSync(this.file,path.join(backup,'state-'+Date.now()+'.json'));
   }
   const pet=old.find(p=>p.charId===ID)||old[0]||{};
   this.data.pets=[Object.assign({},DEFAULT_PET,pet,{id:/^pet\d+$/.test(pet.id)?pet.id:'pet1',charId:ID})];
   this.data.nextId=Math.max(2,Number(this.data.nextId)||2);
   this.data.charPet=this.data.charPet?.[ID]?{[ID]:this.data.charPet[ID]}:{};
   this.data.prefs.rotate={on:false,pool:[],count:1,every:'day',pairs:{},slot:'',shown:[ID]};
   this.data.aki=Object.assign({hairstyle:'short',walk:false,speed:28},raw.aki||{});
   if(!['short','ponytail'].includes(this.data.aki.hairstyle))this.data.aki.hairstyle='short';
   this.data.aki.walk=this.data.aki.walk===true;
   this.save(true);
 };
 const update=Store.prototype.update,setPrefs=Store.prototype.setPrefs;
 Store.prototype.add=function(){return this.data.pets[0];};
 Store.prototype.remove=function(){return false;};
 Store.prototype.update=function(id,values){const pet=this.get(id);return pet?update.call(this,id,Object.assign({},values,{id:pet.id,charId:ID})):null;};
 Store.prototype.setPrefs=function(prefs){return setPrefs.call(this,Object.assign({},prefs,{rotate:{on:false,pool:[],count:1,every:'day',pairs:{},slot:'',shown:[ID]}}));};
 const seed=Characters.prototype.seed,exists=Characters.prototype.exists,write=Characters.prototype.write;
 Characters.prototype.seed=function(){
   fs.mkdirSync(this.dir,{recursive:true});
   const extra=fs.readdirSync(this.dir,{withFileTypes:true}).filter(e=>e.isDirectory()&&e.name!==ID);
   if(extra.length){const backup=path.join(path.dirname(this.dir),'历史角色备份','角色-'+Date.now());fs.mkdirSync(backup,{recursive:true});for(const e of extra)fs.renameSync(path.join(this.dir,e.name),path.join(backup,e.name));}
   seed.call(this);
   const file=path.join(this.dir,ID,'character.json');
   if(fs.existsSync(file)){const c=JSON.parse(fs.readFileSync(file,'utf8'));Object.assign(c,{name:'Aki',locked:false,protected:false,editLocked:false});fs.writeFileSync(file,JSON.stringify(c,null,2));}
 };
 Characters.prototype.ids=function(){return exists.call(this,ID)?[ID]:[];};
 Characters.prototype.exists=function(id){return id===ID&&exists.call(this,id);};
 Characters.prototype.write=function(id,values,options){if(id!==ID)throw Error('此版本只保留 Aki');return write.call(this,id,Object.assign({},values,{name:'Aki',locked:false,protected:false,editLocked:false}),options);};
 for(const method of ['create','createFromSample','removeChar'])Characters.prototype[method]=function(){throw Error('Aki 单角色版不支持新增或删除角色');};
}
module.exports={install,ID};
