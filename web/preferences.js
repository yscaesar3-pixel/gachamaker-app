(function(root){
'use strict';
const KEY='gachamaker.feedback.v1',defaults=Object.freeze({sound:true,haptics:true,volume:.75});
function createPreferences(storage){
 let state={...defaults};
 try{const data=JSON.parse(storage?.getItem(KEY)||'{}');state={sound:typeof data.sound==='boolean'?data.sound:defaults.sound,haptics:typeof data.haptics==='boolean'?data.haptics:defaults.haptics,volume:Number.isFinite(data.volume)?Math.max(0,Math.min(1,data.volume)):defaults.volume}}catch(_){}
 function save(patch){
  if(typeof patch.sound==='boolean')state.sound=patch.sound;
  if(typeof patch.haptics==='boolean')state.haptics=patch.haptics;
  if(Number.isFinite(patch.volume))state.volume=Math.max(0,Math.min(1,patch.volume));
  try{if(storage){storage.setItem(KEY,JSON.stringify(state));return true}}catch(_){}
  return false;
 }
 return {get:()=>({...state}),save};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createPreferences,KEY};else{let storage;try{storage=root.localStorage}catch(_){}root.GachaPreferences=createPreferences(storage)}
})(globalThis);
