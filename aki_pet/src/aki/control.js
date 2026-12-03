"use strict";
const {globalShortcut}=require('electron');
function install(api){
 const {app,BrowserWindow,ipcMain,shell,fs,path,store,chars,pets,tray}=api;
 require('./dev-reload').install(app);
 const appearance=require('./appearance').install(api);
 const walking=require('./walk').install(api);
 for(const [channel,handler] of Object.entries({
   'char:create':()=>null,'char:delete':()=>({ok:false,reason:'Aki 是唯一角色，不能删除'}),
   'char:import':()=>({added:[],skipped:[{reason:'此版本只保留 Aki'}],missing:0}),
   'char:import-pick':()=>[],'spawn:open':()=>false,'pet:add':()=>store.list()[0],
   'pet:close':()=>false,'app:rotate-now':()=>false
 })){ipcMain.removeHandler(channel);ipcMain.handle(channel,handler);}
 let win=null;
 const first=()=>store.list()[0];
 const char=()=>first()?.charId || 'Cyber-Aki';
 function snapshot(){return {
   name:'aki桌宠',version:'1.1.0',base:'1.19.10',data:app.getPath('userData'),
   appearance:store.data.aki,
   portrait:{body:chars.resolve('Cyber-Aki',256).bodyUrl,head:chars.resolve('Cyber-Aki',256).head1Url},
   pets:store.list().map(p=>({id:p.id,name:chars.read(p.charId)?.name||p.charId,size:p.size,music:p.music,typing:p.typing,mute:p.mute})),
   ghost:api.isGhost(),shortcuts:{center:globalShortcut.isRegistered('CommandOrControl+Alt+A'),through:globalShortcut.isRegistered('CommandOrControl+Alt+P')}
 };}
 function open(){
   if(win&&!win.isDestroyed()){win.show();win.restore();win.focus();return;}
   win=new BrowserWindow({width:850,height:760,minWidth:740,minHeight:620,title:'aki桌宠 · 控制中心',backgroundColor:'#10121b',autoHideMenuBar:true,icon:path.join(__dirname,'../../assets/app.ico'),webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,nodeIntegration:false,sandbox:true}});
   win.setMenuBarVisibility(false);
   win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
   win.webContents.on('will-navigate',(e)=>e.preventDefault());
   win.once('ready-to-show',()=>{if(win&&!win.isDestroyed()){win.show();win.focus();}});
   win.loadFile(path.join(__dirname,'index.html'));
   win.on('closed',()=>win=null);
 }
 async function action(cmd,value){
   switch(cmd){
    case 'settings': api.openSettings(null);break;
    case 'spawn': throw Error('此版本只保留 Aki');
    case 'hairstyle':appearance.set(value);api.notifyAll('Cyber-Aki');api.refreshTray();break;
    case 'walk':store.data.aki.walk=!store.data.aki.walk;walking.tick();api.refreshTray();break;
    case 'walkSpeed':{const speed=Number(value);if(!Number.isFinite(speed)||speed<16||speed>100)throw Error('散步速度需在 16～100 之间');store.data.aki.speed=speed;break;}
    case 'character': api.openTest(char());break;
    case 'parts': api.openTest(char(),'parts');break;
    case 'lines': api.openLines(char());break;
    case 'guide': api.openGuide();break;
    case 'capture': api.startCapture(null);break;
    case 'export': await api.runExport(null);break;
    case 'alarm':case 'water':case 'pill':case 'todo':api.openSettings(null,{rm:cmd});break;
    case 'gather':api.gatherAll();break;
    case 'ghost':api.setGhost(!api.isGhost(),true);break;
    case 'folder':await shell.openPath(app.getPath('userData'));break;
    case 'music':case 'typing':case 'mute':
      { const records=store.list(); const on=!records.length?false:!records.every(p=>!!p[cmd]);for(const p of records){store.update(p.id,{[cmd]:on});api.pushPet(p.id);}api.updateReactors();api.refreshTray();api.notifyAll(null); }break;
    case 'size':
      {const size=Number(value);if(!Number.isFinite(size)||size<80||size>500)throw Error('角色大小需在 80～500 之间');for(const p of store.list())api.resize(p.id,Math.round(size));}break;
    case 'quit':api.quit();break;
    default:throw Error('未知操作');
   }
   store.save(true);return snapshot();
 }
 ipcMain.handle('aki:state',event=>{if(event.sender!==win?.webContents)throw Error('无效窗口');return snapshot();});
 ipcMain.handle('aki:action',(event,cmd,value)=>{if(event.sender!==win?.webContents)throw Error('无效窗口');return action(cmd,value);});
 global.__akiOpen=open;
 global.__akiAction=action;
 // Keep the original tray menu and add a direct entry without replacing its functions.
 if(tray){tray.on('double-click',open);tray.setToolTip('aki桌宠 · 双击打开控制中心');}
 globalShortcut.register('CommandOrControl+Alt+A',open);
 globalShortcut.register('CommandOrControl+Alt+P',()=>api.setGhost(!api.isGhost(),true));
 app.on('will-quit',()=>globalShortcut.unregisterAll());
 setTimeout(open,1200);
 if(process.argv.includes('--aki-motion-review'))require('./dev-review').start({api,action,walking});
 if(process.argv.includes('--aki-self-test')){
   const wait=ms=>new Promise(r=>setTimeout(r,ms));
   setTimeout(async()=>{
    const results=[],out=process.env.AKI_TEST_OUTPUT||app.getPath('userData');
    fs.mkdirSync(out,{recursive:true});
    const check=(name,ok,detail)=>{results.push({name,ok:!!ok,detail});if(!ok)throw Error(name);};
    try{
     check('single Cyber-Aki pet loaded',first()?.charId==='Cyber-Aki'&&pets.size===1);
     open();await wait(1500);
     const info=await win.webContents.executeJavaScript('({title:document.title,buttons:document.querySelectorAll("button").length,ready:!!window.aki,overflow:document.documentElement.scrollWidth>innerWidth})');
     check('Chinese control center renders',info.ready&&info.buttons>=15&&!info.overflow&&win.isVisible(),info);
     fs.writeFileSync(path.join(out,'control-center.png'),(await win.webContents.capturePage()).toPNG());
     // Test the same renderer bridge used by the controls, including persistence.
     for(const cmd of ['music','typing','mute']){
       const before=!!first()[cmd];
       await win.webContents.executeJavaScript(`window.aki.action(${JSON.stringify(cmd)})`);await wait(500);
       check(cmd+' enabled and persisted',first()[cmd]===!before&&JSON.parse(fs.readFileSync(path.join(app.getPath('userData'),'state.json'),'utf8')).pets[0][cmd]===!before);
       await action(cmd);await wait(200);
     }
     const oldSize=first().size;await action('size',240);check('resize applies',first().size===240);await action('size',oldSize);
     const ghost=api.isGhost();await action('ghost');check('mouse pass-through toggles',api.isGhost()!==ghost);await action('ghost');
     const oldStyle=store.data.aki.hairstyle;
     const originalHead=chars.read('Cyber-Aki').head1;
     await action('hairstyle','ponytail');
     check('ponytail changes the same Aki character',chars.ids().length===1&&chars.read('Cyber-Aki').head1.includes('ponytail'));
     await wait(450);fs.writeFileSync(path.join(out,'ponytail.png'),(await pets.get(first().id).win.webContents.capturePage()).toPNG());
     const pony=chars.read('Cyber-Aki'),ponyHeadFile=path.join(chars.dirOf('Cyber-Aki'),pony.head1),ponyHead=fs.readFileSync(ponyHeadFile);
     const editedHead=fs.readFileSync(path.join(chars.dirOf('Cyber-Aki'),pony.head2));fs.writeFileSync(ponyHeadFile,editedHead);chars.refresh();
     await action('hairstyle','short');
     check('short hairstyle restored with saved artwork',chars.read('Cyber-Aki').head1.includes('short'));
     await action('hairstyle','ponytail');
     check('hairstyle keeps image edits after switching',fs.readFileSync(path.join(chars.dirOf('Cyber-Aki'),chars.read('Cyber-Aki').head1)).equals(editedHead));
     fs.writeFileSync(path.join(chars.dirOf('Cyber-Aki'),chars.read('Cyber-Aki').head1),ponyHead);chars.refresh();
     await action('hairstyle','short');
     const beforeX=pets.get(first().id).win.getBounds().x;
     await action('walkSpeed',16);check('walking speed slider persists',store.data.aki.speed===16);await action('walkSpeed',52);
     if(!store.data.aki.walk)await action('walk');await wait(850);
     check('walking moves Aki and animates',Math.abs(pets.get(first().id).win.getBounds().x-beforeX)>3&&walking.status().active);
     const walkDom=await pets.get(first().id).win.webContents.executeJavaScript('({active:document.body.classList.contains("aki-walking"),loaded:document.getElementById("akiWalk")?.naturalWidth,canvas:globalThis.__akiWalkImage===document.getElementById("akiWalkCanvas")})');
     check('walking canvas rendered and used for alpha hit test',walkDom.active&&walkDom.loaded===800&&walkDom.canvas,walkDom);
     fs.writeFileSync(path.join(out,'walking.png'),(await pets.get(first().id).win.webContents.capturePage()).toPNG());
     const petWindow=pets.get(first().id);petWindow.dragging=true;petWindow.dragAt=Date.now();walking.tick();const dragX=petWindow.win.getBounds().x;await wait(250);
     check('walking pauses during drag',!walking.status().active&&petWindow.win.getBounds().x===dragX);petWindow.dragging=false;
     await action('walk');await wait(300);
     check('walking stops',!walking.status().active);
     check('one active character and one pet',chars.ids().join(',')==='Cyber-Aki'&&store.list().length===1&&pets.size===1);
     let rejected=false;try{chars.create('another',{});}catch(_){rejected=true;}
     check('character creation rejected in model',rejected);
     store.add({charId:'default'});store.update(first().id,{charId:'default'});store.remove(first().id);
     store.setPrefs({rotate:{on:true,pool:['default']}});
     check('add switch delete and rotation cannot bypass single character',store.list().length===1&&first().charId==='Cyber-Aki'&&!store.data.prefs.rotate.on);
     let edit=chars.read('Cyber-Aki');const savedLines=edit.lines.slice();chars.write('Cyber-Aki',{lines:['单角色编辑验证']});
     check('Aki remains editable',chars.read('Cyber-Aki').lines[0]==='单角色编辑验证');chars.write('Cyber-Aki',{lines:savedLines});
     for(const [cmd,part] of [['settings','settings'],['water','settings'],['character','detail'],['lines','lines'],['capture','capture']]){
       await action(cmd);await wait(1400);
       const windows=BrowserWindow.getAllWindows().filter(w=>!w.isDestroyed()&&w.webContents.getURL().includes('/'+part+'/'));
       check(cmd+' window opens',windows.length>0,windows.map(w=>w.webContents.getURL()));
       const w=windows[0];
       const dom=await w.webContents.executeJavaScript('({text:document.body.innerText.slice(0,180),width:innerWidth})');
       check(cmd+' UI has content',dom.text.length>5,dom);
       if(['settings','character'].includes(cmd)){
        const hidden=await w.webContents.executeJavaScript('Array.from(document.querySelectorAll("#newChar,#delChar,#addPet,#rotateOpen,.tab[data-tab=import]")).every(el=>getComputedStyle(el).display==="none"||el.getClientRects().length===0)');
        check(cmd+' hides character creation controls',hidden);
       }
       if(cmd==='character'){
        const blocked=await w.webContents.executeJavaScript(`(async()=>{const b=window.bridge;const created=await b.createChar('其他角色');await b.addPet('default');await b.addPet('Cyber-Aki');const closed=await b.closePet(${JSON.stringify(first().id)});const deleted=await b.deleteChar('Cyber-Aki');const imported=await b.importChars([]);return {created,closed,deleted,imported};})()`);
        check('renderer IPC cannot create import delete or duplicate Aki',blocked.created===null&&blocked.closed===false&&blocked.deleted.ok===false&&blocked.imported.added.length===0&&pets.size===1&&store.list().length===1,blocked);
       }
       fs.writeFileSync(path.join(out,cmd+'.png'),(await w.webContents.capturePage()).toPNG());
     }
     check('upstream patching disabled',require('../updater').manifestUrl('anything',{manifest:'https://example.org'})==='');
     const ps=[...pets.values()][0];check('pet renderer alive',ps&&!ps.win.isDestroyed()&&!ps.win.webContents.isCrashed());
     fs.writeFileSync(path.join(out,'pet.png'),(await ps.win.webContents.capturePage()).toPNG());
    }catch(error){results.push({name:'error',ok:false,detail:error.stack});}
    fs.writeFileSync(path.join(out,'test-results.json'),JSON.stringify(results,null,2));
    app.exit(results.every(x=>x.ok)?0:1);
   },5000);
 }
}
module.exports={install};
