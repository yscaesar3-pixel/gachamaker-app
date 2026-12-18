/* Local-only presets and result history. No third-party storage or network. */
(function(root){
'use strict';
const KEY='gachamaker.v2.local.v1',MAX_PRESETS=50,MAX_HISTORY=200,MAX_ITEMS=30;
const clean=(s,n)=>typeof s==='string'?s.trim().slice(0,n):'';
const validItems=items=>Array.isArray(items)&&items.length>=1&&items.length<=MAX_ITEMS&&items.every(s=>typeof s==='string'&&s.trim()&&s.trim().length<=60);
function parseLines(value){
 const items=String(value??'').split(/\r\n|\r|\n/).map(s=>s.trim()).filter(Boolean);
 return {items,tooLong:items.findIndex(s=>s.length>60)};
}
function create(storage){
 let persistent=!!storage,data={presets:[],history:[]},serial=0;
 try{
  if(storage){
   const raw=storage.getItem(KEY);
   if(raw&&raw.length<500000){
    const v=JSON.parse(raw),unique=(a)=>[...new Map(a.map(x=>[x.id,x])).values()];
    if(Array.isArray(v?.presets))data.presets=unique(v.presets.filter(x=>x&&typeof x.id==='string'&&clean(x.name,40)&&validItems(x.items)).map(x=>({id:x.id,name:clean(x.name,40),items:x.items.map(s=>s.trim())}))).slice(0,MAX_PRESETS);
    if(Array.isArray(v?.history))data.history=unique(v.history.filter(x=>x&&typeof x.id==='string'&&clean(x.text,60)&&Number.isFinite(x.at)&&x.at>0&&x.at<=8640000000000000&&['solo','group'].includes(x.mode)).map(x=>({id:x.id,text:clean(x.text,60),at:x.at,mode:x.mode}))).slice(0,MAX_HISTORY);
   }
  }
 }catch(_){persistent=false}
 const id=()=>Date.now().toString(36)+'-'+(++serial).toString(36)+'-'+Math.random().toString(36).slice(2,10);
 function commit(){
  try{if(!storage)throw Error('unavailable');storage.setItem(KEY,JSON.stringify(data));persistent=true}catch(_){persistent=false}
  return persistent;
 }
 return Object.freeze({
  presets:()=>data.presets.map(x=>({...x,items:x.items.slice()})),
  history:()=>data.history.map(x=>({...x})),
  persistent:()=>persistent,
  savePreset(name,items){
   name=clean(name,40);
   if(!name||!validItems(items))return {ok:false,error:'プリセット名と候補を確認してください。'};
   if(data.presets.some(x=>x.name===name))return {ok:false,error:'同じ名前のプリセットがあります。別の名前を入力してください。'};
   if(data.presets.length>=MAX_PRESETS)return {ok:false,error:'プリセットは50件まで保存できます。'};
   const p={id:id(),name,items:items.map(s=>s.trim())};data.presets.unshift(p);return {ok:true,persistent:commit(),id:p.id};
  },
  deletePreset(id){const n=data.presets.length;data.presets=data.presets.filter(x=>x.id!==id);if(n!==data.presets.length)commit();},
  record(text,mode){
   text=clean(text,60);if(!text||!['solo','group'].includes(mode))return false;
   data.history.unshift({id:id(),text,mode,at:Date.now()});data.history=data.history.slice(0,MAX_HISTORY);commit();return true;
  },
  deleteHistory(id){const n=data.history.length;data.history=data.history.filter(x=>x.id!==id);if(n!==data.history.length)commit();},
  clearHistory(){data.history=[];commit();}
 });
}
const api={create,parseLines,MAX_PRESETS,MAX_HISTORY,MAX_ITEMS,KEY};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.GachaStore=api;
})(globalThis);
