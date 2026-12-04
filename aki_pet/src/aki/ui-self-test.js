'use strict';
function start({api,action,walking,open,getWindow}){
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 const scriptErrors=[];
 const monitor=contents=>contents.on('console-message',(_,level,message)=>{if(level===3)scriptErrors.push(message);});
 api.BrowserWindow.getAllWindows().forEach(w=>monitor(w.webContents));api.app.on('web-contents-created',(_,contents)=>monitor(contents));
 setTimeout(async()=>{
  const {app,fs,path,store,chars,pets,BrowserWindow}=api,out=process.env.AKI_TEST_OUTPUT||app.getPath('userData');fs.mkdirSync(out,{recursive:true});const results=[];
  function check(name,ok,detail){results.push({name,ok:!!ok,...(detail===undefined?{}:{detail})});if(!ok)throw Error(name);}
  const js=code=>getWindow().webContents.executeJavaScript(code);
  async function shot(name){fs.writeFileSync(path.join(out,name+'.png'),(await getWindow().webContents.capturePage()).toPNG());}
  async function navigate(page){await action(page==='appearance'?'character':page==='reminders'?'water':page==='home'?'page':page,page==='home'?'home':undefined);if(page==='home')open('home');await wait(300);check(page+' uses the new workspace',await js(`document.getElementById('page-${page}').hidden===false`));}
  try{
   check('single Aki remains enforced',store.list().length===1&&chars.ids().join(',')==='Cyber-Aki'&&pets.size===1);
   open('home');await wait(1200);
   check('home contains no character image',await js('document.querySelectorAll("img").length===0 && !document.querySelector(".portrait")'));
   check('character images are not sent to the workspace',await js('window.aki.state().then(s=>!s.portrait&&!JSON.stringify(s).includes("data:image"))'));
   check('six independently designed navigation pages',await js('document.querySelectorAll("nav [data-page]").length===6'));
   check('home has no horizontal overflow',await js('document.documentElement.scrollWidth<=innerWidth'));
   await shot('home');
   await navigate('appearance');await shot('appearance');
   const oldSize=store.list()[0].size,oldSpeed=store.data.aki.speed;
   await js(`document.querySelector('#appearance-layout [name=size]').value=210;document.querySelector('#appearance-layout [name=speed]').value=62;document.getElementById('appearance-layout').requestSubmit()`);await wait(550);
   check('new size and speed form persists',store.list()[0].size===210&&store.data.aki.speed===62);
   await action('size',oldSize);await action('walkSpeed',oldSpeed);
   const oldBreath=chars.read('Cyber-Aki').breathAmp;
   await js("document.querySelector('#motion-form [name=breathAmp]').value=17;document.getElementById('motion-form').requestSubmit()");await wait(450);
   check('motion editor writes to Aki',chars.read('Cyber-Aki').breathAmp===17);chars.write('Cyber-Aki',{breathAmp:oldBreath});
   api.openTest('Cyber-Aki','parts');await wait(350);check('legacy editor entry opens new parts page',await js('!document.getElementById("page-parts").hidden'));
   await shot('parts');
   const oldRig=structuredClone(chars.read('Cyber-Aki').rig);
   const dialog=require('electron').dialog,originalOpen=dialog.showOpenDialog;
   dialog.showOpenDialog=async()=>({canceled:false,filePaths:[path.join(__dirname,'../../assets/tray-32.png')]});
   try{await js('document.getElementById("add-part").click()');await wait(450);}finally{dialog.showOpenDialog=originalOpen;}
   check('new accessory UI adds a prop without a character',chars.read('Cyber-Aki').rig.length===oldRig.length+1&&chars.ids().length===1);
   chars.write('Cyber-Aki',{rig:oldRig});api.pushPet(store.list()[0].id);
   await navigate('lines');await shot('lines');
   const lines=chars.read('Cyber-Aki').lines.slice();
   await js("document.getElementById('line-text').value='独立界面台词验证';document.getElementById('save-lines').click()");await wait(450);
   check('new lines editor saves text',chars.read('Cyber-Aki').lines[0]==='独立界面台词验证');chars.write('Cyber-Aki',{lines});
   await navigate('reminders');await shot('reminders');
   const oldRemind=structuredClone(store.data.remind);
   await js("document.querySelector('#reminder-form [name=every]').value=45;document.querySelector('#reminder-form [name=on]').checked=true;document.getElementById('reminder-form').requestSubmit()");await wait(450);
   check('new water reminder form persists',store.data.remind.water.every===45&&store.data.remind.water.on);
   await js('document.querySelector("[data-reminder-tab=todo]").click()');await wait(100);
   await js("document.querySelector('#todo-add [name=text]').value='独立界面待办';document.getElementById('todo-add').requestSubmit()");await wait(450);
   check('new todo UI adds a task',store.data.remind.todo.items.some(item=>item.text==='独立界面待办'));
   await js("const box=document.querySelector('#todo-list input');box.checked=true;box.dispatchEvent(new Event('change',{bubbles:true}))");await wait(450);
   check('new todo UI completes a task',store.data.remind.todo.items[0].done===true);
   await js('document.querySelector("[data-reminder-tab=alarm]").click()');await wait(100);
   await js("document.querySelector('#alarm-form [name=memo]').value='独立闹钟';document.getElementById('alarm-form').requestSubmit()");await wait(450);
   check('new alarm UI saves an alarm',store.data.remind.alarms.some(a=>a.memo==='独立闹钟'));
   store.data.remind=oldRemind;store.save(true);
   await navigate('settings');await shot('settings');
   check('new preferences retain audio and capture controls',await js('!!document.getElementById("sound-form")&&!!document.querySelector("#page-settings [data-action=capture]")'));
   api.openSettings(null,{rm:'pill'});await wait(350);check('tray reminder entry opens own reminder form',await js('!!document.querySelector("#reminder-form [name=times]")'));
   check('old UI windows never open',!BrowserWindow.getAllWindows().some(w=>/\/(settings|detail|lines|guide|spawn)\//.test(w.webContents.getURL())));
   let rejected=false;try{chars.create('new',{});}catch(_){rejected=true;}check('backend still rejects additional characters',rejected);
   store.add({charId:'default'});check('cannot duplicate Aki through store',store.list().length===1);
   await action('capture');await wait(500);const capture=BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().includes('/capture/bar.html'));
   check('new capture panel opens',!!capture);
   check('capture panel is independently designed',await capture.webContents.executeJavaScript('!!document.getElementById("capture-card")&&!document.getElementById("stepChoose")'));
   check('capture UI script starts and selects Aki',await capture.webContents.executeJavaScript('window.__akiCaptureReady===true&&!document.getElementById("capture-go").disabled'));
   await capture.webContents.executeJavaScript('document.querySelector("[data-mode=gif]").click()');await wait(120);
   check('capture controls switch to GIF',await capture.webContents.executeJavaScript('!document.getElementById("capture-length-row").hidden&&document.getElementById("capture-go").textContent.includes("记录")'));
   fs.writeFileSync(path.join(out,'capture.png'),(await capture.webContents.capturePage()).toPNG());
   await capture.webContents.executeJavaScript('window.bridge.capEnd()');await wait(200);open('home');await wait(100);
   const start=pets.get(store.list()[0].id).win.getBounds().x;if(!store.data.aki.walk)await action('walk');await wait(700);
   check('walking still runs after UI rewrite',walking.status().active&&Math.abs(pets.get(store.list()[0].id).win.getBounds().x-start)>2);await action('walk');
   const n=getWindow();n.setSize(830,670);await wait(250);check('compact workspace has no horizontal overflow',await js('document.documentElement.scrollWidth<=innerWidth'));await shot('home-compact');
   check('workspace and capture have no script errors',scriptErrors.length===0,scriptErrors);
   check('quit is visible on the compact workspace',await js(`{
    const button=document.querySelector('[data-action="quit"]');
    button?.textContent==='彻底退出'&&button.getBoundingClientRect().bottom<=innerHeight
   }`));
   const resultFile=path.join(out,'test-results.json');
   const expectedSpeed=store.data.aki.speed===61?62:61;
   store.data.aki.speed=expectedSpeed;
   const timeout=setTimeout(()=>{
    results.push({name:'quit button shuts down the app',ok:false});
    fs.writeFileSync(resultFile,JSON.stringify(results,null,2));
    app.exit(1);
   },5000);
   app.once('will-quit',()=>{
    clearTimeout(timeout);
    const saved=JSON.parse(fs.readFileSync(path.join(app.getPath('userData'),'state.json'),'utf8'));
    results.push({name:'quit button shuts down and saves settings',ok:saved.aki.speed===expectedSpeed});
    fs.writeFileSync(resultFile,JSON.stringify(results,null,2));
   });
   getWindow().webContents.executeJavaScript('document.querySelector(\'[data-action="quit"]\').click()').catch(()=>{});
  }catch(error){
   results.push({name:'error',ok:false,detail:error.stack});
   fs.writeFileSync(path.join(out,'test-results.json'),JSON.stringify(results,null,2));
   app.exit(1);
  }
 },4000);
}
module.exports={start};
