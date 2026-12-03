"use strict";
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('aki',{
 state:()=>ipcRenderer.invoke('aki:state'),
 action:(name,value)=>ipcRenderer.invoke('aki:action',name,value)
});
