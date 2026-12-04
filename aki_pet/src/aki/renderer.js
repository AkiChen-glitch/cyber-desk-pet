'use strict';
const $=id=>document.getElementById(id),ID='Cyber-Aki';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let S=null,page='home',busy=false,toastTimer,reminderTab='water',lineTab='lines';
const built=new Set(['home']);
const labels={home:'概览',appearance:'外观与动作',lines:'台词与气泡',reminders:'提醒与待办',parts:'配件与骨骼',settings:'偏好设置'};
const pet=()=>S.pets[0],character=()=>S.character;
const checked=x=>x?' checked':'',selected=(a,b)=>a===b?' selected':'';
function toast(text){$('toast').textContent=text;$('toast').style.display='block';clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').style.display='none',2800);}
function heading(title,description){return `<div class="intro-heading"><div><p class="eyebrow">AKI WORKSPACE</p><h1>${title}</h1><p class="subtitle">${description}</p></div></div>`;}
function panel(title,body,aside=''){return `<section class="panel"><div class="panel-heading"><h3>${title}</h3>${aside}</div>${body}</section>`;}
function field(label,name,value,type='text',extra=''){return `<label class="field">${label}<input name="${name}" type="${type}" value="${esc(value)}" ${extra}></label>`;}
function slider(label,name,value,min,max,step=1){return `<label class="field">${label}<output>${esc(value)}</output><input name="${name}" type="range" min="${min}" max="${max}" step="${step}" value="${value}"></label>`;}
function adjuster(label,name,value,min,max){return `<label class="field">${label}<output>${esc(value)}</output><div class="adjuster-controls"><input name="${name}" type="range" min="${min}" max="${max}" step="1" value="${value}"><input type="number" data-number-for="${name}" min="${min}" max="${max}" step="1" value="${value}" aria-label="${label}数值" required></div></label>`;}
const savedPartVersions=new Map();
function partStatus(form,message){const status=form?.querySelector('[data-part-state]');if(status)status.textContent=message;}
function syncAdjuster(input){
 const form=input.form;if(!form)return;
 if(input.dataset.numberFor){
  if(!input.checkValidity()||!Number.isFinite(input.valueAsNumber))return;
  const range=form.elements.namedItem(input.dataset.numberFor);if(range)range.value=input.value;
 }else if(input.type==='range'){
  const number=form.querySelector(`[data-number-for="${input.name}"]`);if(number)number.value=input.value;
 }
 const label=input.closest('label'),range=label?.querySelector('input[type=range]');
 if(range&&label.querySelector('output'))label.querySelector('output').textContent=range.value;
}
async function editPartForm(form,save=false){
 if(!form.isConnected)return;
 if(!form.checkValidity()){partStatus(form,'请填写范围内的有效数值');if(save)form.reportValidity();return;}
 const settings=formData(form),id=form.dataset.partForm;
 if(form.elements.namedItem('posX')){settings.pos=[settings.posX,settings.posY];delete settings.posX;delete settings.posY;}
 const request=(form._partRequest||0)+1;form._partRequest=request;
 partStatus(form,save?'正在保存…':'实时预览 · 即将自动保存');
 try{
  const result=await window.aki.call('partEdit',{id,settings,save});
  if(result?.ok===false)throw Error(result.reason||'配件保存失败');
  if(request!==form._partRequest)return;
  form.dataset.partVersion=result.version;
  if(save||(savedPartVersions.get(id)||0)>=result.version){partStatus(form,'已保存');$('save-state').textContent='已保存';}
  if(save)toast('配件已保存');
 }catch(error){partStatus(form,'保存失败：'+error.message);$('save-state').textContent='未保存';}
}
function wirePartForm(form){
 const update=e=>{
  syncAdjuster(e.target);partStatus(form,'实时预览 · 自动保存中');
  if(!form._partTimer)form._partTimer=setTimeout(()=>{form._partTimer=null;editPartForm(form);},25);
 };
 form.addEventListener('input',update);form.addEventListener('change',update);
 form.onsubmit=e=>{e.preventDefault();clearTimeout(form._partTimer);form._partTimer=null;editPartForm(form,true);};
}
function toggle(label,detail,scope,key,on){return `<div class="setting-row"><div><b>${label}</b><small>${detail}</small></div><button data-toggle="${scope}" data-key="${key}" aria-pressed="${!!on}" aria-label="${label}"><i class="switch ${on?'on':''}"></i></button></div>`;}
function weeks(name,values=[0,1,2,3,4,5,6]){return `<div class="week">${[1,2,3,4,5,6,0].map((n,i)=>`<label><input type="checkbox" name="${name}" value="${n}"${checked(values.includes(n))}><span>${['一','二','三','四','五','六','日'][i]}</span></label>`).join('')}</div>`;}
function timesValid(value){const times=[...new Set(value.split(/[\s,，]+/).filter(Boolean))];if(!times.length||times.length>8||times.some(t=>!/^([01]\d|2[0-3]):[0-5]\d$/.test(t)))throw Error('请填写有效的 24 小时时间，例如 08:00, 20:00，最多八个');return times.sort();}
function formData(form){const result={};for(const el of form.elements){if(!el.name)continue;if(el.type==='checkbox'){if(el.name==='days'){if(!result.days)result.days=[];if(el.checked)result.days.push(Number(el.value));}else result[el.name]=el.checked;}else result[el.name]=['number','range'].includes(el.type)?Number(el.value):el.value;}return result;}
function wireRanges(root){root.querySelectorAll('input[type=range]').forEach(input=>input.addEventListener('input',()=>{const output=input.closest('label')?.querySelector('output');if(output)output.textContent=input.value;}));}
async function refresh(){S=await window.aki.state();renderHome();return S;}
async function run(fn,message='已保存'){if(busy)return;busy=true;$('save-state').textContent='正在保存…';try{const result=await fn();if(result?.ok===false)throw Error(result.reason||'操作未完成');await refresh();$('save-state').textContent='已保存';if(message)toast(message);return result;}catch(error){$('save-state').textContent='未保存';toast(error.message);throw error;}finally{busy=false;}}
function renderHome(){
 if(!S)return;for(const [key,on] of [['walk',S.appearance.walk],['music',pet().music],['mute',pet().mute]])$('quick-'+key).setAttribute('aria-pressed',String(!!on));
 $('walk-summary').textContent=S.appearance.walk?'正在散步 · '+S.appearance.speed+' 速度':'已暂停 · 安静待在你身边';
 renderMusic();
 document.querySelectorAll('[data-toggle]').forEach(button=>{const key=button.dataset.key,scope=button.dataset.toggle;const on=scope==='pet'?pet()[key]:scope==='char'?character()[key]:scope==='prefs'?S.prefs.ui[key]:key==='ghost'?S.ghost:scope==='app'?S.launchAtLogin:false;button.setAttribute('aria-pressed',String(!!on));button.querySelector('.switch')?.classList.toggle('on',!!on);});
}
async function navigate(next,section){
 if(!labels[next])next='home';page=next;
 document.querySelectorAll('.page').forEach(el=>el.hidden=el.id!=='page-'+next);
 document.querySelectorAll('[data-page].nav-item').forEach(el=>el.setAttribute('aria-current',el.dataset.page===next?'page':'false'));
 $('page-name').textContent=labels[next];if(!built.has(next)){builders[next]();built.add(next);}
 if(next==='reminders'&&section){reminderTab=section;buildReminderContent();}
 $('main').scrollTop=0;await window.aki.action('page',next);renderHome();
}
function buildAppearance(){
 const c=character(),p=pet();
 $('page-appearance').innerHTML=heading('把 Aki 调成你喜欢的样子。','在这里修改，桌面上的 Aki 会实时变化。编辑期间暂停散步。')+
 panel('造型与散步',`<div class="segment"><button data-hair="short" aria-pressed="${S.appearance.hairstyle==='short'}">原短发</button><button data-hair="ponytail" aria-pressed="${S.appearance.hairstyle==='ponytail'}">单侧小马尾</button><button data-action="walk">${S.appearance.walk?'暂停散步':'开启散步'}</button></div><p class="help">两套发型的图片编辑分别保存，台词和互动设置由 Aki 共用。</p><form id="appearance-layout"><div class="field-grid gap">${slider('散步速度','speed',S.appearance.speed,16,100)}${slider('角色大小 · px','size',p.size,80,500,10)}</div><button class="primary" type="submit">保存大小与步速</button></form>`)+
 panel('服装',`<div class="segment"><button data-outfit="original" aria-pressed="${S.appearance.outfit!=='pink'}">原黑色服装</button><button data-outfit="pink" aria-pressed="${S.appearance.outfit==='pink'}">粉色现代装</button></div><p class="help">粉色卫衣、米白休闲裤与运动鞋。两种发型都可穿，保持原来的大小。</p>`)+
 panel('窗口行为',toggle('左右翻转','改变 Aki 的朝向','pet','flip',p.flip)+toggle('始终置顶','保持在其他窗口前面','pet','alwaysOnTop',p.alwaysOnTop)+toggle('固定位置','锁定后不能拖动，也不会散步','pet','lock',p.lock))+
 panel('呼吸、眨眼与点击',`<form id="motion-form"><div class="field-grid">${slider('呼吸幅度','breathAmp',c.breathAmp,0,40)}${field('呼吸周期 · 毫秒','breathMs',c.breathMs,'number','min="500" max="20000"')}${field('眨眼间隔 · 毫秒','blinkMs',c.blinkMs,'number','min="500" max="60000"')}${slider('点击下压','depth',c.depth,0,25)}${slider('点击弹性','squash',c.squash,0,30)}${field('按下保持 · 毫秒','hold',c.hold,'number','min="30" max="3000"')}</div><div class="row gap"><label><input type="checkbox" name="breathe"${checked(c.breathe)}> 呼吸动画</label><button type="submit" class="primary">保存动作</button></div></form>`)+
 panel('角色图片',`<p class="help">替换当前造型的图层；界面内不再摆放人物预览。直接观察桌面上的 Aki。</p><div id="layer-list">${[['body','身体'],['body2','按下身体'],['head1','默认表情'],['head2','点击表情'],['head3','眨眼表情'],['head4','摸头表情'],['head5','其他表情']].map(([slot,title])=>`<div class="layer-row"><span class="layer-icon">▧</span><div><b>${title}</b><small>${esc(c[slot]||'尚未设置')}</small></div><div class="row"><button data-image="${slot}">替换图片</button>${['body','head1'].includes(slot)?'':`<button data-clear="${slot}" class="danger">清空</button>`}</div></div>`).join('')}</div>`)+
 panel('完整参数',`<p class="help">需要更细的调整时，可以编辑当前 Aki 的参数 JSON。图片通过上方按钮替换。</p><details><summary>展开高级参数</summary><textarea id="character-json" class="entry" rows="12">${esc(JSON.stringify(c,null,2))}</textarea><div class="row gap"><button id="save-character-json">保存参数</button><button id="undo">撤销最近编辑</button><button id="redo">重做</button></div></details>`);
 wireRanges($('page-appearance'));
 $('appearance-layout').onsubmit=e=>{e.preventDefault();const v=formData(e.target);run(async()=>{await window.aki.action('size',v.size);await window.aki.action('walkSpeed',v.speed);}).catch(()=>{});};
 $('motion-form').onsubmit=e=>{e.preventDefault();run(()=>window.aki.call('saveCharacter',ID,formData(e.target))).catch(()=>{});};
 $('save-character-json').onclick=()=>run(async()=>{const data=JSON.parse($('character-json').value);if(!data||Array.isArray(data)||typeof data!=='object')throw Error('请输入 JSON 对象');await window.aki.call('saveCharacter',ID,data);}).catch(()=>{});
 $('undo').onclick=()=>run(()=>window.aki.call('undo'),'已撤销').then(()=>rebuild('appearance')).catch(()=>{});$('redo').onclick=()=>run(()=>window.aki.call('redo'),'已重做').then(()=>rebuild('appearance')).catch(()=>{});
}
const lineLabels={lines:'点击台词',idleLines:'自言自语',patLines:'摸头台词',sp_alarm_before:'闹钟台词',sp_water_before:'喝水台词',sp_pill_before:'用药台词',sp_todo_before:'待办台词'};
function buildLines(){
 const c=character(),b=c.bubbleStyle||{};
 $('page-lines').innerHTML=heading('写一点，属于你们的话。','台词一行一句。保存后，Aki 会按你的设置说出来。')+panel('台词本',`<div class="tabs" id="line-tabs">${Object.entries(lineLabels).map(([key,label])=>`<button data-line-tab="${key}" class="${lineTab===key?'active':''}">${label}</button>`).join('')}</div><textarea id="line-text" class="entry" rows="7" aria-label="台词内容">${esc((c[lineTab]||[]).join('\n'))}</textarea><div class="row gap"><button id="save-lines" class="primary">保存台词</button><label><input type="checkbox" id="in-order"${checked(c.inOrder)}> 按顺序播放</label><label><input type="checkbox" id="no-repeat"${checked(c.noRepeat)}> 避免连续重复</label></div><p class="help">在一句里加入 //，可以分成几段依次说出。</p>`)+
 panel('气泡样式',`<form id="bubble-form"><div class="field-grid">${field('背景颜色','bg',b.bg||'#212121','color')}${field('文字颜色','fg',b.fg||'#e8e8e8','color')}${slider('字号','font',b.font||14,10,30)}${slider('圆角','radius',b.radius||16,0,40)}${field('显示时长 · 毫秒','bubbleMs',c.bubbleMs,'number','min="500" max="30000"')}${field('自言自语间隔 · 毫秒（0 为关闭）','idleMs',c.idleMs||0,'number','min="0" max="3600000"')}</div><div class="row gap"><label><input type="checkbox" name="bubble"${checked(c.bubble)}> 显示气泡</label><button class="primary" type="submit">保存气泡</button></div></form>`);
 wireRanges($('page-lines'));$('save-lines').onclick=()=>run(()=>window.aki.call('saveCharacter',ID,{[lineTab]:$('line-text').value.split(/\r?\n/).filter(x=>x.trim()),inOrder:$('in-order').checked,noRepeat:$('no-repeat').checked})).catch(()=>{});
 $('bubble-form').onsubmit=e=>{e.preventDefault();const v=formData(e.target),bubbleStyle={...character().bubbleStyle,bg:v.bg,fg:v.fg,font:v.font,radius:v.radius};run(()=>window.aki.call('saveCharacter',ID,{bubbleStyle,bubbleMs:v.bubbleMs,idleMs:v.idleMs,bubble:v.bubble})).catch(()=>{});};
 $('line-tabs').onclick=async e=>{const key=e.target.dataset.lineTab;if(!key)return;await run(()=>window.aki.call('saveCharacter',ID,{[lineTab]:$('line-text').value.split(/\r?\n/).filter(x=>x.trim())}),'');lineTab=key;buildLines();};
}
function buildReminders(){
 $('page-reminders').innerHTML=heading('把重要的小事，交给 Aki。','提醒只在程序运行时生效，按你自己的日常安排设置。')+`<div class="tabs">${[['water','喝水'],['alarm','闹钟'],['pill','用药'],['todo','待办']].map(([key,label])=>`<button data-reminder-tab="${key}" class="${reminderTab===key?'active':''}">${label}</button>`).join('')}</div><div id="reminder-content"></div>`;buildReminderContent();
}
function buildReminderContent(){
 if(!$('reminder-content'))return;
 document.querySelectorAll('[data-reminder-tab]').forEach(el=>el.classList.toggle('active',el.dataset.reminderTab===reminderTab));
 const r=S.remind,c=r[reminderTab]||{};
 if(reminderTab==='water'||reminderTab==='pill'){
  $('reminder-content').innerHTML=panel(reminderTab==='water'?'给自己补一点水':'按自己的安排用药',`<form id="reminder-form"><div class="row"><label><input type="checkbox" name="on"${checked(c.on)}> 开启提醒</label></div><div class="field-grid gap">${reminderTab==='water'?field('间隔 · 分钟','every',c.every,'number','min="10" max="720"')+field('开始时间','from',c.from,'time')+field('结束时间','to',c.to,'time'):field('每天的时间 · 逗号分隔','times',(c.times||[]).join(', '))+field('备注','memo',c.memo||'','text','maxlength="40"')}</div><span class="help">重复日期</span>${weeks('days',c.days)}${soundFields(reminderTab)}<div class="row gap"><button class="primary" type="submit">保存提醒</button><button type="button" id="test-reminder">让 Aki 提醒一次</button></div></form>`);
  $('reminder-form').onsubmit=e=>{e.preventDefault();const v=formData(e.target);run(async()=>{if(reminderTab==='pill')v.times=timesValid(v.times);const data=structuredClone(S.remind),sound={on:v.soundOn,type:v.soundType,vol:Number(v.soundVolume)};delete v.soundOn;delete v.soundType;delete v.soundVolume;data[reminderTab]={...data[reminderTab],...v};data.sound[reminderTab]=sound;await window.aki.call('setRemind',data);}).catch(()=>{});};
  $('test-reminder').onclick=()=>run(()=>window.aki.call('testReminder',reminderTab,'','all',[ID]),'已发送提醒').catch(()=>{});
 }else if(reminderTab==='alarm'){
  $('reminder-content').innerHTML=panel('新建闹钟',`<form id="alarm-form"><div class="field-grid"><label class="field">类型<select name="mode"><option value="weekly">指定时间</option><option value="after">倒计时</option></select></label>${field('时间','time','09:00','time')}${field('倒计时 · 分钟','afterMin',10,'number','min="1" max="1440"')}${field('提醒内容','memo','','text','maxlength="40"')}</div><p class="help">指定时间按下方日期重复；倒计时从保存时开始。</p>${weeks('days')}<div class="row gap"><label><input type="checkbox" name="repeat"> 倒计时结束后重复</label><button class="primary" type="submit">添加闹钟</button></div></form>`)+`<div id="alarm-list" class="item-list">${r.alarms.length?r.alarms.map(a=>`<div class="list-item"><button data-alarm-toggle="${a.id}">${a.on?'开启':'暂停'}</button><div><b>${esc(a.memo||'未命名闹钟')}</b><small>${a.mode==='after'?a.afterMin+' 分钟后':esc(a.time)+' · 每周重复'}</small></div><button class="danger" data-alarm-delete="${a.id}">删除</button></div>`).join(''):'<div class="empty">还没有闹钟，先添加一个吧。</div>'}</div>`;
  $('reminder-content').insertAdjacentHTML('beforeend',panel('闹钟提示音',`<form id="alarm-sound">${soundFields('alarm')}<div class="row gap"><button type="submit">保存提示音</button></div></form>`));
  $('alarm-sound').onsubmit=e=>{e.preventDefault();const v=formData(e.target),data=structuredClone(S.remind);data.sound.alarm={on:v.soundOn,type:v.soundType,vol:v.soundVolume};run(()=>window.aki.call('setRemind',data)).catch(()=>{});};
  $('alarm-form').onsubmit=e=>{e.preventDefault();const v=formData(e.target),data=structuredClone(S.remind);data.alarms.push({...v,id:'a'+Date.now(),on:true,startAt:Date.now(),target:'all',chars:[ID]});run(()=>window.aki.call('setRemind',data),'闹钟已添加').then(buildReminderContent).catch(()=>{});};
 }else{
  $('reminder-content').innerHTML=panel('慢慢完成，一件就很好',`<form id="todo-add" class="row"><input name="text" class="entry" maxlength="60" placeholder="写一件接下来想做的事" required aria-label="待办内容"><button class="primary" type="submit">添加</button></form><div id="todo-list" class="item-list">${c.items.length?c.items.map(t=>`<div class="list-item ${t.done?'done':''}"><input type="checkbox" data-todo-toggle="${t.id}" aria-label="完成 ${esc(t.text)}"${checked(t.done)}><div><b>${esc(t.text)}</b></div><button class="danger" data-todo-delete="${t.id}">删除</button></div>`).join(''):'<div class="empty">今天还没有待办。留点空白也没关系。</div>'}</div>`)+panel('温柔地提醒一下',`<form id="todo-settings"><div class="row"><label><input name="on" type="checkbox"${checked(c.on)}> 定时提醒未完成的待办</label></div><div class="field-grid gap">${field('间隔 · 分钟','every',c.every,'number','min="10" max="720"')}${field('开始时间','from',c.from,'time')}${field('结束时间','to',c.to,'time')}</div>${weeks('days',c.days)}<button class="primary" type="submit">保存设置</button></form>`);
  $('todo-add').onsubmit=e=>{e.preventDefault();const text=formData(e.target).text.trim();if(!text)return;const data=structuredClone(S.remind);data.todo.items.push({id:'t'+Date.now(),text,done:false,doneAt:0});run(()=>window.aki.call('setRemind',data),'待办已添加').then(buildReminderContent).catch(()=>{});};
  $('todo-settings').querySelector('button[type=submit]').insertAdjacentHTML('beforebegin',soundFields('todo'));
  $('todo-settings').onsubmit=e=>{e.preventDefault();const data=structuredClone(S.remind),v=formData(e.target);data.sound.todo={on:v.soundOn,type:v.soundType,vol:v.soundVolume};delete v.soundOn;delete v.soundType;delete v.soundVolume;Object.assign(data.todo,v);run(()=>window.aki.call('setRemind',data)).catch(()=>{});};
 }
 $('reminder-content').insertAdjacentHTML('beforeend',`<details><summary>完整提醒参数</summary><p class="help">保留已有分组、特殊台词绑定和时间设置；需要时可以直接调整。</p><textarea id="reminder-json" class="entry" rows="10">${esc(JSON.stringify(S.remind,null,2))}</textarea><div class="row gap"><button id="save-reminder-json">保存完整提醒参数</button></div></details>`);
 $('save-reminder-json').onclick=()=>run(async()=>{const data=JSON.parse($('reminder-json').value);if(!data||Array.isArray(data)||typeof data!=='object')throw Error('请输入 JSON 对象');await window.aki.call('setRemind',data);}).then(buildReminderContent).catch(()=>{});
}
function soundFields(kind){const v=S.remind.sound[kind];return `<div class="field-grid gap"><label class="field">提示音<select name="soundType">${[['chime','风铃'],['bell','铃声'],['marimba','马林巴'],['soft','柔和三音']].map(([key,label])=>`<option value="${key}"${selected(v.type,key)}>${label}</option>`).join('')}</select></label><label class="field">音量<input name="soundVolume" type="range" min="0.05" max="1" step="0.05" value="${v.vol}"></label></div><label><input name="soundOn" type="checkbox"${checked(v.on)}> 播放提示音</label>`;}
async function addPart(){
 if(busy)return;
 let cancelled=false;
 try{
  await run(async()=>{
   const previous=new Set((character().rig||[]).map(p=>p.id));
   const state=await window.aki.action('rigAdd',$('part-kind').value);
   const added=state.character.rig.find(p=>!previous.has(p.id));
   if(!added)throw Error('配件未创建，请重试');
   const discard=async()=>{const latest=await window.aki.state();await window.aki.call('saveCharacter',ID,{rig:latest.character.rig.filter(p=>p.id!==added.id)});};
   try{
    const result=await window.aki.call('rigPick',ID,added.id);
    if(result?.ok===false)throw Error(result.reason||'图片添加失败');
    if(!result){await discard();cancelled=true;}
   }catch(error){await discard();throw error;}
  },'');
  toast(cancelled?'已取消添加':'配件与图片已添加');
 }finally{await refresh();rebuild('parts');}
}
function buildParts(){
 const rig=character().rig||[];
 $('page-parts').innerHTML=heading('给 Aki 添一点小细节。','配件属于同一个 Aki，可以修改图片、摆动和位置。')+panel('配件工作台',`<div class="row"><select id="part-kind" class="entry"><option value="prop">小物件</option><option value="ear">耳朵</option><option value="tail">尾巴</option><option value="wing">翅膀</option></select><button id="add-part" class="primary">添加配件</button><button id="import-part">导入配件文件</button><button id="export-part">导出配件</button></div><p class="help">点击添加后选择一张透明 PNG，即可显示配件。取消选图不会留下空配件。</p>`)+`<div id="part-list">${rig.length?rig.map(p=>`<section class="part-card"><div class="row"><b>${esc(p.s?.name||({prop:'小物件',ear:'耳朵',tail:'尾巴',wing:'翅膀'}[p.kind]||p.kind))}</b><span class="tag">${esc(p.id)}</span><button class="mini" data-part-toggle="${p.id}">${p.on?'已显示':'已隐藏'}</button><span class="tag">${p.img?esc(p.img):"未选择图片"}</span><button class="mini" data-part-image="${p.id}">${p.img?"替换图片":"选择图片"}</button><button class="mini danger" data-part-clear="${p.id}"${p.img?"":" disabled"}>清除图片</button><button class="mini danger" data-part-delete="${p.id}">删除配件</button></div><form data-part-form="${p.id}"><div class="field-grid">${field('名称','name',p.s?.name||'')}${adjuster('大小 · %','scale',p.s?.scale??100,p.kind==='prop'?30:40,p.kind==='prop'?250:200)}${partMotionFields(p)}</div><div class="row gap"><button type="submit">保存配件</button><small data-part-state aria-live="polite">实时预览 · 修改后自动保存</small></div></form></section>`).join(''):'<div class="empty">目前没有骨骼配件，试着加一个小物件。</div>'}</div>`+panel('挂件与骨骼参数',`<form id="top-part-form"><div class="field-grid">${slider('头顶挂件大小','partTopSize',character().partTopSize||100,30,200)}${field('水平偏移','partTopX',character().partTopX||0,'number','min="-200" max="200"')}${field('垂直偏移','partTopY',character().partTopY||0,'number','min="-150" max="150"')}</div><div class="gap">${["partTop","partTop2","partTop3"].map((slot,i)=>`<div class="layer-row"><div><b>头顶挂件 ${i+1}</b><small>${esc(character()[slot]||"未添加图片")}</small></div><div class="row"><button type="button" data-top-toggle="${slot}" aria-pressed="${character()[slot+'On']!==false}">${character()[slot+'On']===false?"已隐藏 · 显示":"已显示 · 隐藏"}</button><button type="button" ${i===0?'id="pick-top"':`data-top-image="${slot}"`}>${character()[slot]?"替换图片":"选择图片"}</button><button type="button" class="danger" data-top-clear="${slot}"${character()[slot]?"":" disabled"}>清除图片</button></div></div>`).join("")}</div><div class="row gap"><button type="submit">保存挂件</button></div></form><details><summary>完整骨骼与配件参数</summary><textarea id="rig-json" class="entry" rows="10">${esc(JSON.stringify(rig,null,2))}</textarea><div class="row gap"><button id="save-rig-json">保存骨骼参数</button></div></details>`);
 wireRanges($('page-parts'));$('add-part').onclick=()=>addPart().catch(()=>{});$('import-part').onclick=()=>run(()=>window.aki.call('partImport',ID),'配件已导入').then(()=>rebuild('parts')).catch(()=>{});$('export-part').onclick=()=>run(()=>window.aki.call('partExport',ID),'').catch(()=>{});
 $('page-parts').querySelectorAll('[data-part-form]').forEach(wirePartForm);
 $('top-part-form').onsubmit=e=>{e.preventDefault();run(()=>window.aki.call('saveCharacter',ID,formData(e.target))).catch(()=>{});};$('pick-top').onclick=()=>run(()=>window.aki.call('pickImage',ID,'partTop'),'').then(result=>{if(result)toast('图片已更新');rebuild('parts');}).catch(()=>{});
 $('save-rig-json').onclick=()=>run(async()=>{const rig=JSON.parse($('rig-json').value);if(!Array.isArray(rig))throw Error('骨骼参数必须是 JSON 数组');await window.aki.call('saveCharacter',ID,{rig});}).then(()=>rebuild('parts')).catch(()=>{});
}
function renderMusic(state=S?.music){
 if(!$('music-bpm')||!state)return;
 $('music-bpm').textContent=state.locked?Math.round(state.bpm)+' BPM':'— BPM';
 const labels={off:'音乐响应已关闭',starting:'正在连接系统声音',listening:'等待电脑播放音乐',detecting:'正在识别节拍',playing:'正在识别节拍',locked:'节拍已锁定',ended:'正在重新连接',error:'无法读取系统声音，请检查默认播放设备后重新检测'};
 $('music-status').textContent=labels[state.state]||'正在连接系统声音';
 $('music-level').value=Math.min(1,Math.max(0,(state.level||0)/.10));
 $('music-restart').disabled=!state.enabled;
}
function buildSettings(){
 const c=character(),r=S.prefs.react,u=S.prefs.ui;
 $('page-settings').innerHTML=heading('舒服一点，就很好。','声音、响应和桌面习惯，按自己的方式来。')+panel('声音与互动',toggle('音乐响应','跟随系统播放的声音律动','pet','music',pet().music)+toggle('键盘响应','打字时轻轻回应','pet','typing',pet().typing)+toggle('桌宠静音','保留动画，关闭角色音效','pet','mute',pet().mute)+`<form id="sound-form"><div class="field-grid gap"><label class="field">点击音效<select name="soundType">${[['pop','气泡'],['click','咔哒'],['tock','轻叩'],['wood','木质'],['type','打字机'],['bell','铃铛'],['beep','电子哔声'],['blip','游戏音'],['soft','柔和低音'],['custom','自定义文件']].map(([key,label])=>`<option value="${key}"${selected(c.soundType,key)}>${label}</option>`).join('')}</select></label>${slider('音量','volume',c.volume,0,1,.05)}</div><div class="row gap"><label><input name="sound" type="checkbox"${checked(c.sound)}> 点击时播放声音</label><button type="button" id="pick-sound">选择声音文件</button><button class="primary" type="submit">保存音效</button></div></form>`)+
 panel('音乐节拍识别',`<div class="music-readout"><output id="music-bpm">— BPM</output><span id="music-status">等待电脑播放音乐</span></div><progress id="music-level" max="1" value="0" aria-label="电脑音乐音量"></progress><p class="help">自动分析电脑正在播放的声音。连续节拍约需 4～8 秒建立；弱鼓点和切分节奏可能需要更久，BPM 为估计值。</p><p class="help">沿用原来的随音乐动作，快节奏时仍按原来的方式放慢动作频率。</p><div class="row gap"><button type="button" id="music-restart">重新检测</button></div>`)+
 panel('响应与节能',`<form id="react-form"><div class="field-grid">${slider('音乐灵敏度','sense',r.sense,1,10)}${slider('输入增益 · 0 为自动','gain',r.gain||0,0,30)}${field('每几次按键响应一次','keyEvery',r.keyEvery,'number','min="1" max="10"')}${field('节拍延迟 · 毫秒','beatOffset',r.beatOffset||0,'number','min="-200" max="200"')}<label class="field">声音类型<select name="sound"><option value="music"${selected(r.sound,'music')}>音乐</option><option value="game"${selected(r.sound,'game')}>游戏</option><option value="both"${selected(r.sound,'both')}>全部系统声音</option></select></label></div><div class="row gap"><button class="primary" type="submit">保存响应</button></div></form>`+toggle('空闲时休息','长时间没有操作时降低活动','prefs','restIdle',u.restIdle)+toggle('减少动画','降低动态效果的幅度','prefs','reduceMotion',u.reduceMotion)+toggle('轻量模式','降低绘制负担','prefs','lite',u.lite))+
 panel('桌面与文件',toggle('完全鼠标穿透','开启后从托盘关闭，或使用 Ctrl + Alt + P','other','ghost',S.ghost)+toggle('开机启动','登录电脑时一起启动','app','launchAtLogin',S.launchAtLogin)+`<div class="row gap"><button data-action="folder">打开存档</button><button data-action="export">导出 Aki</button><button data-action="capture">截图 / GIF 录制</button></div><p class="help">${esc(S.data)}</p>`)+
 panel('使用小记',`<div class="credits">拖动 Aki 移动位置；在头部轻划可触发摸头效果。<br>散步时会暂停响应拖动，编辑外观和台词期间也会停下来。<br>关闭工作台后，Aki 继续在桌面运行。再次启动脚本可保存存档并重新加载源码。<br>这里只保留一个可编辑的 Aki，不提供新增或导入角色。</div>`)+
 panel('关于这间小工作台',`<div class="credits">Aki 的工作台、编辑表单与录制面板为独立设计。<br>部分动画、素材读写与提醒运行逻辑基于 BUG Clicker 1.19.10，原作者 BUG。<br>第三方来源与许可仍保留在源码的 CREDITS.txt 中。</div>`);
 wireRanges($('page-settings'));renderMusic();
 $('music-restart').onclick=()=>run(()=>window.aki.call('restartMusic'),'正在重新检测').catch(()=>{});$('sound-form').onsubmit=e=>{e.preventDefault();run(()=>window.aki.call('saveCharacter',ID,formData(e.target))).catch(()=>{});};$('pick-sound').onclick=()=>run(()=>window.aki.call('pickSound',ID),'声音文件已更新').catch(()=>{});$('react-form').onsubmit=e=>{e.preventDefault();run(()=>window.aki.call('setPrefs',{react:formData(e.target)})).catch(()=>{});};
}
const builders={appearance:buildAppearance,lines:buildLines,reminders:buildReminders,parts:buildParts,settings:buildSettings};
function partMotionFields(part){const s=part.s||{};return part.kind==='prop'?`<label class="field">动作<select name="anim">${[['still','静止'],['hop','轻轻跳跃'],['float','缓慢漂浮'],['shake','轻轻摇晃'],['roll','来回移动'],['peek','探头']].map(([key,label])=>`<option value="${key}"${selected(s.anim,key)}>${label}</option>`).join('')}</select></label>${field('跳跃高度','hopH',s.hopH??60,'number','min="5" max="300"')}${adjuster('水平位置','posX',s.pos?.[0]??0,-400,400)}${adjuster('垂直位置','posY',s.pos?.[1]??0,-400,400)}${adjuster('方向旋转 · °','rotation',s.rotation??0,-180,180)}<div class="field"><span>图像镜像</span><div class="row"><label class="mirror-option"><input type="checkbox" name="flipX"${checked(s.flipX)}> 水平镜像</label><label class="mirror-option"><input type="checkbox" name="flipY"${checked(s.flipY)}> 垂直镜像</label></div></div>`:`${slider('摆动幅度','amp',s.amp??25,0,100)}${field('摆动周期 · 秒','period',s.period||1.6,'number','min="0.4" max="6" step="0.1"')}`;}
function rebuild(name){builders[name]?.();built.add(name);renderHome();}
async function updateReminderList(type,id,remove){const data=structuredClone(S.remind),list=type==='alarm'?data.alarms:data.todo.items;if(remove){const index=list.findIndex(x=>x.id===id);if(index>=0)list.splice(index,1);}else{const item=list.find(x=>x.id===id);if(!item)return;if(type==='alarm')item.on=!item.on;else{item.done=!item.done;item.doneAt=item.done?Date.now():0;}}await run(()=>window.aki.call('setRemind',data));buildReminderContent();}
document.addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b)return;
 try{
  if(b.dataset.page){await navigate(b.dataset.page);return;}
  if(b.dataset.action){await run(()=>window.aki.action(b.dataset.action),['walk','music','mute'].includes(b.dataset.action)?'已保存':'');return;}
  if(b.dataset.hair){await run(()=>window.aki.action('hairstyle',b.dataset.hair),'发型已切换');rebuild('appearance');return;}
  if(b.dataset.outfit){await run(()=>window.aki.action('outfit',b.dataset.outfit),'服装已切换');rebuild('appearance');return;}
  if(b.dataset.toggle){const key=b.dataset.key,scope=b.dataset.toggle;await run(()=>scope==='pet'?window.aki.call('updatePet',pet().id,{[key]:!pet()[key]}):scope==='char'?window.aki.call('saveCharacter',ID,{[key]:!character()[key]}):scope==='prefs'?window.aki.call('setPrefs',{ui:{[key]:!S.prefs.ui[key]}}):scope==='app'?window.aki.call('setAutostart',!S.launchAtLogin):window.aki.action('ghost'));return;}
  if(b.dataset.image){await run(()=>window.aki.call('pickImage',ID,b.dataset.image),'图片已更新');rebuild('appearance');return;}
  if(b.dataset.clear){await run(()=>window.aki.call('clearImage',ID,b.dataset.clear),'图层已清空');rebuild('appearance');return;}
  if(b.dataset.reminderTab){reminderTab=b.dataset.reminderTab;buildReminderContent();return;}
  if(b.dataset.alarmToggle||b.dataset.alarmDelete){await updateReminderList('alarm',b.dataset.alarmToggle||b.dataset.alarmDelete,!!b.dataset.alarmDelete);return;}
  if(b.dataset.todoDelete){await updateReminderList('todo',b.dataset.todoDelete,true);return;}
  if(b.dataset.partImage){const result=await run(()=>window.aki.call('rigPick',ID,b.dataset.partImage),'');if(result)toast('配件图片已更新');rebuild('parts');return;}
  if(b.dataset.partClear){await run(()=>window.aki.action('rigClear',b.dataset.partClear),'配件图片已清除');rebuild('parts');return;}
  if(b.dataset.topToggle){const slot=b.dataset.topToggle;await run(()=>window.aki.call('saveCharacter',ID,{[slot+'On']:character()[slot+'On']===false}),'挂件显示状态已保存');rebuild('parts');return;}
  if(b.dataset.topImage){const result=await run(()=>window.aki.call('pickImage',ID,b.dataset.topImage),'');if(result)toast('图片已更新');rebuild('parts');return;}
  if(b.dataset.topClear){await run(()=>window.aki.call('clearImage',ID,b.dataset.topClear),'挂件图片已清除');rebuild('parts');return;}
  if(b.dataset.partToggle||b.dataset.partDelete){const id=b.dataset.partToggle||b.dataset.partDelete;await run(()=>window.aki.action(b.dataset.partDelete?'rigDelete':'rigToggle',id));rebuild('parts');}
 }catch(_){}
});
document.addEventListener('change',e=>{if(e.target.dataset.todoToggle)updateReminderList('todo',e.target.dataset.todoToggle,false).catch(()=>{});});
$('refresh').onclick=()=>refresh().then(()=>{if(page!=='home')rebuild(page);toast('已刷新');}).catch(e=>toast(e.message));
document.querySelector('.brand').onclick=e=>{e.preventDefault();navigate('home').catch(error=>toast(error.message));};
window.aki.onPartSaved(result=>{savedPartVersions.set(result.id,result.version);const form=document.querySelector(`[data-part-form="${result.id}"]`);if(!form)return;if(result.ok===false){partStatus(form,'保存失败：'+result.reason);$('save-state').textContent='未保存';return;}if(Number(form.dataset.partVersion||0)<=result.version){partStatus(form,'已自动保存');$('save-state').textContent='已保存';}});
window.aki.onMusic(state=>{if(S)S.music=state;renderMusic(state);});
window.aki.onNavigate(({page:next,section})=>{refresh().then(()=>navigate(next,section)).catch(e=>toast(e.message));});
$('today').textContent=new Date().toLocaleDateString('zh-CN',{month:'long',day:'numeric',weekday:'short'});
const initial=new URLSearchParams(location.search);refresh().then(()=>navigate(initial.get('page')||'home',initial.get('section'))).catch(e=>toast('连接失败：'+e.message));
setInterval(()=>{if(!busy)refresh().catch(()=>{});},2500);
