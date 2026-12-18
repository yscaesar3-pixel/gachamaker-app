'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const noop=()=>{},ids=new Map(),gradient={addColorStop:noop};
const canvas=new Proxy({createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},{get:(o,k)=>o[k]??noop,set:(o,k,v)=>(o[k]=v,true)});
function element(){return {value:'',textContent:'',children:[],checked:false,hidden:false,disabled:false,width:800,height:1000,dataset:{},replaceChildren(...a){this.children=a;if(a.length&&a[0].value)this.value=a[0].value},append(...a){this.children.push(...a)},setAttribute:noop,addEventListener(k,fn){this['on'+k]=fn},getContext:()=>canvas,getBoundingClientRect:()=>({left:0,top:0,width:400,height:500}),focus:noop}}
const source=fs.readFileSync(__dirname+'/index.html','utf8');
for(const m of source.matchAll(/id="([^"]+)"/g)){assert.ok(!ids.has(m[1]),'duplicate id: '+m[1]);ids.set(m[1],element())}
const backs=[...source.matchAll(/data-back="([^"]+)"/g)].map(m=>Object.assign(element(),{dataset:{back:m[1]}}));
const document={getElementById(id){assert.ok(ids.has(id),'missing '+id);return ids.get(id)},querySelectorAll:()=>backs,createElement:element,body:{classList:{toggle:noop}}};
let confirm=true;
let now=1700000000000,started=now,shake=null,openedAt=null;
class FakeDate extends Date{static now(){return now+60000}}
let roomStatus='accepting',n=2,drawNumber=0,revealed=null,requests=[];
const response=()=>({membershipStatus:'active',serverNow:now,shake,room:{roomId:'test-room',shareCode:'ABC234',status:roomStatus,candidateCount:n,openMode:'all_together',showCandidates:false,maxCandidatesPerPerson:null},participants:[{participantId:'p1',nickname:'ホスト',isHost:true,online:true},{participantId:'p2',nickname:'相手',isHost:false,online:true}],candidates:[],yourParticipantId:'p1',currentDraw:roomStatus==='accepting'?null:{drawNumber,visualColorIndex:1,visualCapsuleCount:2,revealed,startedAt:new Date(started).toISOString(),awaitingOpenStartedAt:new Date(started+4900).toISOString(),revealAt:openedAt===null?null:new Date(openedAt).toISOString()}});
const fakeFetch=async(url,opts)=>{const name=url.split('/').pop(),body=JSON.parse(opts.body);requests.push({name,body,headers:opts.headers});let data;
 if(name==='create-room')data={room:{roomId:'test-room',shareCode:'ABC234'},participantToken:'test-token'};
 else if(name==='resume-session')data=response();
 else if(name==='add-candidate'){n++;data={candidateId:'a',text:body.text}}
 else if(name==='add-candidates-v2'){n+=body.texts.length;data={candidates:[]}}
 else if(name==='shake-room'){shake={sequence:1,startsAt:new Date(now+450).toISOString()};data={shake}}
 else if(name==='start-draw'){roomStatus='awaiting_open';drawNumber++;started=now+1100;data={drawNumber}}
 else if(name==='mark-ready'){roomStatus='showing_result';openedAt=now+1000;revealed={candidateText:'サーバーの結果'};data={opened:true,...revealed}}
 else if(name==='restart-draw'){roomStatus='accepting';revealed=null;data={ok:true}}
 else if(name==='leave-room')data={ok:true};
 else throw Error('unexpected '+name);
 return {ok:true,json:async()=>data};};
const sandbox={GachaNetworkConfig:{enabled:true,url:'https://staging.example.test',anonKey:'test-key',batchEndpoint:true,shakeEndpoint:true},Date:FakeDate,fetch:fakeFetch,setTimeout,clearTimeout,setInterval:()=>1,clearInterval:()=>{},AbortController,document,crypto:require('node:crypto').webcrypto,GachaPhysics:require('./physics'),requestAnimationFrame:noop,window:{scrollTo:noop,confirm:()=>confirm},console};
vm.createContext(sandbox);for(const f of ['engine.js','store.js','room-sync.js','clock-sync.js','ui.js','online-ui.js'])vm.runInContext(fs.readFileSync(__dirname+'/'+f,'utf8'),sandbox);
const run=s=>vm.runInContext(s,sandbox),e=id=>document.getElementById(id),click=id=>e(id).onclick(),advance=n=>run('for(let k=0;k<'+n+';k++)tick(P.DT)');
const E=sandbox.GachaEngine,U=sandbox.GachaShell,screen=n=>{assert.equal(U.getState().screen,n);for(const k of ['home','help','mode','group','room','game','presets','history','online'])assert.equal(e('screen-'+k).hidden,k!==n)};

const settle=()=>new Promise(r=>setTimeout(r,120));
(async()=>{
 click('home-group');screen('group');click('online-setup');screen('online');e('online-name').value='ホスト';e('online-visible').value='false';click('online-create');await settle();screen('game');assert.equal(E.getState().count,2);assert.equal(e('count').textContent,'カプセル 2個');assert.ok(e('candidates').hidden);
 const timeline=()=>sandbox.GachaOnline.timeline();
 click('mix');await settle();assert.equal(E.getState().phase,'idle');
 now+=450;timeline();assert.equal(E.getState().phase,'mix');
 now+=2400;timeline();assert.equal(E.getState().phase,'idle');
 click('spin');await settle();assert.equal(E.getState().phase,'idle');
 // Simulate a different local capsule composition after earlier operations.
 run("balls.forEach(b=>b.color=palette[0])");
 now+=1100;timeline();assert.equal(E.getState().phase,'spin');
 now+=3500;timeline();assert.equal(E.getState().phase,'drop');assert.equal(E.getState().capsuleColor,'#51a6de');
 now+=1400;timeline();assert.equal(E.getState().phase,'ready');assert.equal(E.getState().capsuleColor,'#51a6de');
 click('open');await settle();assert.equal(E.getState().phase,'ready');assert.equal(E.getState().result,null);
 now+=1000;timeline();assert.equal(E.getState().phase,'opening');assert.equal(E.getState().capsuleColor,'#51a6de');
 now+=1951;timeline();assert.equal(E.getState().phase,'result');assert.equal(E.getState().result.text,'サーバーの結果');assert.equal(E.getState().capsuleColor,'#51a6de');
 click('open');await settle();assert.equal(E.getState().phase,'idle');
 click('game-back');click('confirm-ok');screen('online');
 console.log('PASS: scheduled shake, shared draw start with +60s client clock skew, late phase catch-up, scheduled all-together opening and result');
})().catch(e=>{console.error(e);process.exitCode=1});
