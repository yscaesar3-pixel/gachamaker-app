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
// Versioned self-contained sharing text. No network, identifiers or history.
const SHARE_LIMIT=16000,SHARE_PREFIX='GM1:',HIDDEN_PREFIX='GM2:';
// Base64 is only a spoiler mask, not encryption. The recipient's device
// necessarily receives the candidates in order to draw them offline.
function encodeShare(name,items,hidden=false){
 name=typeof name==='string'?name.trim():'';
 if(!name||name.length>40||!validItems(items))return null;
 const json=JSON.stringify({name,items:items.map(s=>s.trim())});
 let payload;
 if(hidden){
  const bytes=new TextEncoder().encode(json);
  payload=HIDDEN_PREFIX+btoa(String.fromCharCode(...bytes));
 }else payload=SHARE_PREFIX+json;
 const value='みんなでガチャメーカーで遊ぼう！\n'+(hidden?'中身は開けるまでのお楽しみ！\n':'')+'アプリの「共有ガチャを読み込む」に、このメッセージをコピーして貼り付けてね。\n'+payload;
 return value.length<=SHARE_LIMIT?value:null;
}
function decodeShare(value){
 if(typeof value!=='string'||!value.trim()||value.length>SHARE_LIMIT)return null;
 const lines=value.split(/\r\n|\r|\n/).map(s=>s.trim()).filter(s=>s.startsWith(SHARE_PREFIX)||s.startsWith(HIDDEN_PREFIX));
 if(lines.length!==1)return null;
 try{
  const hidden=lines[0].startsWith(HIDDEN_PREFIX);
  let json=lines[0].slice(SHARE_PREFIX.length);
  if(hidden){
   if(!/^[A-Za-z0-9+/]+={0,2}$/.test(json)||json.length%4!==0)return null;
   const bytes=atob(json);if(btoa(bytes)!==json)return null;
   json=new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(bytes,c=>c.charCodeAt(0)));
  }
  const data=JSON.parse(json);
  if(!data||typeof data.name!=='string'||!data.name.trim()||data.name.trim().length>40||!validItems(data.items))return null;
  return {name:data.name.trim(),items:data.items.map(s=>s.trim()),...(hidden?{hidden:true}:{})};
 }catch(_){return null}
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
const api={create,parseLines,MAX_PRESETS,MAX_HISTORY,MAX_ITEMS,KEY,encodeShare,decodeShare,SHARE_LIMIT};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.GachaStore=api;
})(globalThis);
