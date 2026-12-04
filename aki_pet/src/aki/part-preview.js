'use strict';
// Replay newer drafts after image loading, so an older save cannot reset a drag.
(function(){
 const drafts=new Map(),apply=RV.apply.bind(RV);
 RV.apply=async function(...args){
  const result=await apply(...args);
  for(const [id,draft]of drafts){
   if(!CHAR?.rig?.some(p=>p.id===id)){drafts.delete(id);continue;}
   RV.setSettings(id,draft.settings);
  }
  return result;
 };
 window.bridge.onPartPreview(draft=>{
  const previous=drafts.get(draft.id);if(previous&&previous.version>draft.version)return;
  drafts.set(draft.id,draft);RV.setSettings(draft.id,draft.settings);
 });
 window.bridge.onPartCommitted(saved=>{
  if((drafts.get(saved.id)?.version??Infinity)<=saved.version)drafts.delete(saved.id);
 });
})();
