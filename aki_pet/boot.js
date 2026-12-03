"use strict";
const {app}=require('electron'), fs=require('fs'), path=require('path');
app.setName('aki桌宠');
app.setAppUserModelId('aki.desktop.pet');
const test=process.argv.includes('--aki-self-test');
let dir=process.env.AKI_PET_DATA || path.join(path.dirname(process.execPath),'aki桌宠数据');
try { fs.mkdirSync(dir,{recursive:true}); fs.accessSync(dir,fs.constants.W_OK); }
catch (_) { dir=path.join(app.getPath('appData'),'aki桌宠'); fs.mkdirSync(dir,{recursive:true}); }
app.setPath('userData',dir);
if(!fs.existsSync(path.join(dir,'state.json'))){
 const state=JSON.parse(fs.readFileSync(path.join(__dirname,'aki-default-state.json'),'utf8'));
 fs.writeFileSync(path.join(dir,'state.json'),JSON.stringify(state,null,2));
}
global.__clickerBoot={shellVersion:'1.19.10',flavor:'',shellDir:__dirname,patchVersion:null,patchFile:null};
require('./src/aki/single-character').install();
require('./src/main.js');
