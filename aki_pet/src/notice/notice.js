'use strict';
let data={};try{data=JSON.parse(new URLSearchParams(location.search).get('d')||'{}');}catch(_){}
const tr=value=>window.I18N?window.I18N.t(String(value||'')):String(value||'');
document.title='Aki · '+tr(data.title||'提示');document.getElementById('notice-title').textContent=tr(data.title);document.getElementById('notice-message').textContent=tr(data.message);
document.getElementById('notice-kind').textContent=data.kind==='error'?'!':data.kind==='warn'?'△':'✦';
const details=document.getElementById('notice-detail');if(data.detail)details.textContent=tr(data.detail);
for(const text of data.list||[]){const line=document.createElement('div');line.textContent='· '+tr(text);details.appendChild(line);}
if(data.path){const code=document.createElement('code');code.textContent=data.path;details.appendChild(code);}
if(/^data:image\/png;base64,/.test(data.image||'')){const image=document.createElement('img');image.src=data.image;image.alt='操作结果';details.appendChild(image);}
const buttons=data.buttons?.length?data.buttons:['知道了'];buttons.forEach((label,index)=>{const button=document.createElement('button');button.textContent=tr(label);button.onclick=()=>window.bridge.noticeChoose(data.id,index);document.getElementById('notice-buttons').appendChild(button);});
document.addEventListener('keydown',event=>{if(event.key==='Escape')window.bridge.noticeChoose(data.id,-1);if(event.key==='Enter')window.bridge.noticeChoose(data.id,buttons.length-1);});
document.getElementById('notice-buttons').lastElementChild?.focus();
