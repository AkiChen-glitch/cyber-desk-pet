'use strict';
const $=id=>document.getElementById(id);
let busy=false,timer;
function toast(text){$('toast').textContent=text;$('toast').style.display='block';clearTimeout(timer);timer=setTimeout(()=>$('toast').style.display='none',3000);}
function render(state){
 $('pet-status').textContent='只属于你的 Aki · 外观、动作和台词都可以编辑';
 document.querySelector('.portrait .body').src=state.portrait.body;document.querySelector('.portrait .head').src=state.portrait.head;
 for(const style of ['short','ponytail'])$('hair-'+style).setAttribute('aria-pressed',String(state.appearance.hairstyle===style));
 $('walk').setAttribute('aria-pressed',String(state.appearance.walk));$('walk').textContent='散步：'+(state.appearance.walk?'开启':'关闭');
 if(document.activeElement!==$('walk-speed')){$('walk-speed').value=state.appearance.speed;$('walk-speed-value').textContent=state.appearance.speed;}
 for(const key of ['music','typing','mute'])$(key).setAttribute('aria-pressed',String(state.pets.length>0&&state.pets.every(p=>!!p[key])));
 $('ghost').textContent='鼠标穿透：'+(state.ghost?'开启':'关闭');$('ghost').setAttribute('aria-pressed',String(state.ghost));
 if(document.activeElement!==$('size')){$('size').value=state.pets[0]?.size||190;$('size-value').textContent=$('size').value+' px';}
 const keys=[];if(state.shortcuts.center)keys.push('Ctrl + Alt + A 打开此窗口');if(state.shortcuts.through)keys.push('Ctrl + Alt + P 切换穿透');$('shortcut').textContent=keys.join(' · ')||'双击托盘图标或再次打开程序，可找回控制中心。';
}
async function act(name,value){if(busy)return;busy=true;try{render(await window.aki.action(name,value));if(['music','typing','mute','ghost','size','hairstyle','walk'].includes(name))toast('已保存');}catch(error){toast('操作未完成：'+error.message);}finally{busy=false;}}
document.querySelectorAll('[data-action]').forEach(button=>button.addEventListener('click',()=>act(button.dataset.action)));
document.querySelectorAll('[data-hairstyle]').forEach(button=>button.addEventListener('click',()=>act('hairstyle',button.dataset.hairstyle)));
$('size').addEventListener('input',()=>$('size-value').textContent=$('size').value+' px');$('size').addEventListener('change',()=>act('size',Number($('size').value)));
$('walk-speed').addEventListener('input',()=>$('walk-speed-value').textContent=$('walk-speed').value);$('walk-speed').addEventListener('change',()=>act('walkSpeed',Number($('walk-speed').value)));
async function refresh(){if(!busy)try{render(await window.aki.state());}catch(error){toast('连接桌宠失败：'+error.message);}}
refresh();setInterval(refresh,1500);
