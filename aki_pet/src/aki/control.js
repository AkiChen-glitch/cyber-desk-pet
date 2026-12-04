"use strict";
const {globalShortcut}=require('electron');
function install(api){
 const {app,BrowserWindow,ipcMain,shell,fs,path,store,chars,pets,tray}=api;
 let win=null,activePage='home';
 require('./dev-reload').install(app);
 const appearance=require('./appearance').install(api);
 const music=require('./music').install({...api,getWindow:()=>win});
 const partEditor=require('./part-editor').install({...api,getWindow:()=>win});
 const walking=require('./walk').install({...api,getBusy:()=>api.getBusy()||!!(win&&!win.isDestroyed()&&win.isVisible()&&['appearance','lines','parts'].includes(activePage))});
 for(const [channel,handler] of Object.entries({
   'char:create':()=>null,'char:delete':()=>({ok:false,reason:'Aki 是唯一角色，不能删除'}),
   'char:import':()=>({added:[],skipped:[{reason:'此版本只保留 Aki'}],missing:0}),
   'char:import-pick':()=>[],'spawn:open':()=>false,'pet:add':()=>store.list()[0],
   'pet:close':()=>false,'app:rotate-now':()=>false
 })){ipcMain.removeHandler(channel);ipcMain.handle(channel,handler);}
 const first=()=>store.list()[0];
 const char=()=>first()?.charId || 'Cyber-Aki';
 function snapshot(){return {
   name:'aki桌宠',version:'1.2.0-dev',base:'1.19.10',data:app.getPath('userData'),
   appearance:store.data.aki,music:music.snapshot(),
   character:chars.read('Cyber-Aki'),prefs:store.data.prefs,remind:store.data.remind,launchAtLogin:store.data.launchAtLogin,
   pets:store.list().map(p=>({...p,name:'Aki'})),
   ghost:api.isGhost(),shortcuts:{center:globalShortcut.isRegistered('CommandOrControl+Alt+A'),through:globalShortcut.isRegistered('CommandOrControl+Alt+P')}
 };}
 function open(page='home',section){
   if(!['home','appearance','lines','reminders','parts','settings'].includes(page))page='home';activePage=page;
   if(win&&!win.isDestroyed()){win.show();win.restore();win.focus();win.webContents.send('aki:navigate',{page,section});return;}
   win=new BrowserWindow({width:1040,height:820,minWidth:820,minHeight:640,title:'Aki · 桌面工作台',backgroundColor:'#11131c',autoHideMenuBar:true,icon:path.join(__dirname,'../../assets/app.ico'),webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,nodeIntegration:false,sandbox:true}});
   win.setMenuBarVisibility(false);
   win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
   win.webContents.on('will-navigate',(e)=>e.preventDefault());
   win.once('ready-to-show',()=>{if(win&&!win.isDestroyed()){win.show();win.focus();}});
   win.loadFile(path.join(__dirname,'index.html'),{query:{page,section:section||''}});
   win.on('closed',()=>win=null);
 }
 async function action(cmd,value){
   switch(cmd){
    case 'page':if(['home','appearance','lines','reminders','parts','settings'].includes(value))activePage=value;break;
    case 'settings': open('settings');break;
    case 'spawn': throw Error('此版本只保留 Aki');
    case 'hairstyle':appearance.set(value);api.notifyAll('Cyber-Aki');api.refreshTray();break;
    case 'outfit':appearance.outfit.set(value);walking.tick();api.notifyAll('Cyber-Aki');break;
    case 'walk':store.data.aki.walk=!store.data.aki.walk;walking.tick();api.refreshTray();break;
    case 'walkSpeed':{const speed=Number(value);if(!Number.isFinite(speed)||speed<16||speed>100)throw Error('散步速度需在 16～100 之间');store.data.aki.speed=speed;break;}
    case 'character': open('appearance');break;
    case 'parts': open('parts');break;
    case 'lines': open('lines');break;
    case 'guide': open('settings');break;
    case 'rigAdd':{const Rig=require('../ui/rig');if(!Rig.KINDS.includes(value))throw Error('未知的配件类型');const rig=chars.read(char()).rig.slice();if(rig.length>=Rig.MAX_PARTS)throw Error('配件已达到上限');rig.push(Rig.normPart({id:Rig.newId(rig),kind:value,on:true,s:{...Rig.DEF[value]}}));chars.write(char(),{rig});chars.refresh();api.pushPet(first().id);api.notifyAll(char());break;}
    case 'rigClear':{const rig=structuredClone(chars.read(char()).rig),part=rig.find(p=>p.id===value);if(!part)throw Error('配件不存在，请刷新后重试');part.img='';part.prot=false;part.locked=false;chars.write(char(),{rig},{raw:true});chars.refresh();api.pushPet(first().id);api.notifyAll(char());break;}
    case 'rigDelete':case 'rigToggle':{partEditor.flush(value);const rig=structuredClone(chars.read(char()).rig),index=rig.findIndex(p=>p.id===value);if(index<0)throw Error('配件不存在，请刷新后重试');if(cmd==='rigDelete')rig.splice(index,1);else rig[index].on=!rig[index].on;chars.write(char(),{rig});chars.refresh();api.pushPet(first().id);api.notifyAll(char());break;}
    case 'capture': api.startCapture(first().id);break;
    case 'export': await api.runExport(null);break;
    case 'alarm':case 'water':case 'pill':case 'todo':open('reminders',cmd);break;
    case 'gather':api.gatherAll();break;
    case 'ghost':api.setGhost(!api.isGhost(),true);break;
    case 'folder':await shell.openPath(app.getPath('userData'));break;
    case 'music':case 'typing':case 'mute':
      { const records=store.list(); const on=!records.length?false:!records.every(p=>!!p[cmd]);for(const p of records){store.update(p.id,{[cmd]:on});api.pushPet(p.id);}api.updateReactors();api.refreshTray();api.notifyAll(null); }break;
    case 'size':
      {const size=Number(value);if(!Number.isFinite(size)||size<80||size>500)throw Error('角色大小需在 80～500 之间');for(const p of store.list())api.resize(p.id,Math.round(size));}break;
    case 'quit':return api.quit();
    default:throw Error('未知操作');
   }
   store.save(true);music.publish();return snapshot();
 }
 ipcMain.handle('aki:state',event=>{if(event.sender!==win?.webContents)throw Error('无效窗口');return snapshot();});
 ipcMain.handle('aki:part-edit',(event,payload)=>{if(event.sender!==win?.webContents)throw Error('无效窗口');return partEditor.edit(payload);});
 ipcMain.handle('aki:action',(event,cmd,value)=>{if(event.sender!==win?.webContents)throw Error('无效窗口');return action(cmd,value);});
 global.__akiOpen=open;
 global.__akiAction=action;
 // Keep the original tray menu and add a direct entry without replacing its functions.
 if(tray){tray.on('double-click',open);tray.setToolTip('aki桌宠 · 双击打开控制中心');}
 globalShortcut.register('CommandOrControl+Alt+A',open);
 globalShortcut.register('CommandOrControl+Alt+P',()=>api.setGhost(!api.isGhost(),true));
 app.on('will-quit',()=>globalShortcut.unregisterAll());
 setTimeout(open,1200);
 if(process.argv.includes('--aki-opacity-review'))require('./opacity-review').start({api,walking});
 if(process.argv.includes('--aki-pink-walk-review'))require('./pink-walk-review').start({api,action,walking});
 if(process.argv.includes('--aki-parts-review'))require('./parts-review').start({api,action,open,getWindow:()=>win});
 if(process.argv.includes('--aki-part-transform-review'))require('./part-transform-review').start({api,action,open,getWindow:()=>win});
 if(process.argv.includes('--aki-music-review'))require('./music-review').start({api,action,music,open,getWindow:()=>win});
 if(process.argv.includes('--aki-outfit-review'))require('./outfit-review').start({api,action,open,getWindow:()=>win});
 if(process.argv.includes('--aki-hover-review'))require('./hover-review').start({api,action});
 if(process.argv.includes('--aki-size-review'))require('./size-review').start({api,action});
 if(process.argv.includes('--aki-layer-review'))require('./layer-review').start({api,action,appearance});
 if(process.argv.includes('--aki-motion-review'))require('./dev-review').start({api,action,walking});
 if(process.argv.includes('--aki-pink-motion-review'))require('./dev-review').start({api,action,walking});
 if(process.argv.includes('--aki-self-test'))require('./ui-self-test').start({api,action,walking,open,getWindow:()=>win});

}
module.exports={install};
