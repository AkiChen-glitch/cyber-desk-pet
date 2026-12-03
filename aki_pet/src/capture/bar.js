'use strict';
const $=id=>document.getElementById(id),captureApi=window.bridge;
let state={phase:'pick',mode:'png',bg:'clear',ratio:'free',pose:'normal',len:3,out:'gif',count:1};
function paint(){
 const recording=state.phase!=='pick';$('capture-options').hidden=recording;$('capture-running').hidden=!recording;
 document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('active',state.mode===b.dataset.mode));
 for(const [id,key] of [['capture-bg','bg'],['capture-ratio','ratio'],['capture-pose','pose'],['capture-length','len'],['capture-output','out']])$(id).value=String(state[key]);
 $('capture-pose-row').hidden=state.mode==='gif';$('capture-length-row').hidden=state.mode!=='gif';$('capture-output-row').hidden=state.mode!=='gif';
 $('capture-go').textContent=state.mode==='gif'?`记录 ${state.len} 秒`:'保存照片';$('capture-go').disabled=!(state.count||(state.ratio==='area'&&state.area));
 $('capture-note').textContent=state.bg==='desk'?'会把所选范围内的桌面内容一起保存。':state.mode==='gif'&&state.bg==='clear'?'透明 GIF 的边缘可能较粗；需要精细边缘时可同时保存 PNG 序列。':'已选中桌面上的 Aki，准备好就拍一张。';
 if(state.dir){$('capture-dir').textContent=state.dir.split(/[\\/]/).slice(-2).join(' / ');$('capture-dir').title=state.dir;}
 if(state.phase==='count')$('capture-status').textContent=`准备开始 · ${state.n??''}`;
 if(state.phase==='rec'){$('capture-status').textContent=`正在记录 · ${((state.t||0)/1000).toFixed(1)} 秒`;$('capture-progress').value=(state.t||0)/(state.total||1);}
 if(state.phase==='make'){$('capture-status').textContent='正在整理这段日常…';$('capture-progress').value=1;}
}
function option(value){Object.assign(state,value);captureApi.capOpt(value);paint();}
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>option({mode:b.dataset.mode}));
for(const [id,key] of [['capture-bg','bg'],['capture-ratio','ratio'],['capture-pose','pose'],['capture-length','len'],['capture-output','out']])$(id).onchange=e=>option({[key]:key==='len'?Number(e.target.value):e.target.value});
$('capture-go').onclick=()=>captureApi.capShot(state.mode);$('capture-close').onclick=$('capture-cancel').onclick=()=>captureApi.capEnd();$('capture-folder').onclick=async()=>{const dir=await captureApi.capDir(false);if(dir){state.dir=dir;paint();}};
captureApi.onCapState(data=>{Object.assign(state,data);if(!state.mode){state.mode='png';captureApi.capOpt({mode:'png'});}paint();});
new ResizeObserver(()=>captureApi.capSize(Math.ceil($('capture-card').getBoundingClientRect().height)+14)).observe($('capture-card'));
document.addEventListener('keydown',e=>{if(e.key==='Escape')captureApi.capEnd();});paint();captureApi.capHello();

window.__akiCaptureReady=true;
