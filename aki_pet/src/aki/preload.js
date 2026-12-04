'use strict';
const {contextBridge,ipcRenderer}=require('electron');
// Own UI contract. Animation, storage and file operations remain in the core.
const channels={partEdit:'aki:part-edit',restartMusic:'react:restart',saveCharacter:'char:save',updatePet:'pet:update',setPrefs:'app:set-prefs',setRemind:'remind:set',testReminder:'remind:test',pickImage:'char:pick-image',clearImage:'char:clear-image',pickSound:'char:pick-sound',pickFont:'char:pick-font',partImport:'part:import',partExport:'part:export',rigPick:'rig:pick-image',setAutostart:'app:set-autostart',devices:'react:devices',undo:'history:undo',redo:'history:redo',readLines:'lines:read-file',saveLines:'lines:save-file'};
contextBridge.exposeInMainWorld('aki',{
 state:()=>ipcRenderer.invoke('aki:state'),
 action:(name,value)=>ipcRenderer.invoke('aki:action',name,value),
 call:(name,...args)=>{if(!channels[name])return Promise.reject(Error('不支持的操作'));return ipcRenderer.invoke(channels[name],...args);},
 onNavigate:fn=>ipcRenderer.on('aki:navigate',(_,page)=>fn(page)),
 onPartSaved:fn=>ipcRenderer.on('aki:part-saved',(_,result)=>fn(result)),
 onMusic:fn=>ipcRenderer.on('aki:music-status',(_,state)=>fn(state))
});
