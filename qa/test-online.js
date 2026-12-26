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
let roomStatus='accepting',n=2,drawNumber=0,revealed=null,requests=[],viewer='p1',membership='active',guestPresent=true,networkError=false;
const response=()=>({membershipStatus:membership,room:{roomId:'test-room',shareCode:'ABC234',status:roomStatus,candidateCount:n,openMode:'own_pace',showCandidates:false,maxCandidatesPerPerson:null},participants:[{participantId:'p1',nickname:'ホスト',isHost:true,online:true},...(guestPresent?[{participantId:'p2',nickname:'相手',isHost:false,online:true}]:[])],candidates:[],yourParticipantId:viewer,currentDraw:roomStatus==='accepting'?null:{drawNumber,revealed}});
const fakeFetch=async(url,opts)=>{const name=url.split('/').pop(),body=JSON.parse(opts.body);requests.push({name,body,headers:opts.headers});let data;
 if(name==='create-room'||name==='join-room'){viewer=name==='create-room'?'p1':'p2';roomStatus='accepting';membership='active';guestPresent=true;data={room:{roomId:'test-room',shareCode:'ABC234'},participantToken:'test-token'}}
 else if(name==='kick-participant'){assert.equal(viewer,'p1');assert.equal(body.targetParticipantId,'p2');assert.equal(body.deleteCandidates,false);guestPresent=false;data={ok:true}}
 else if(name==='finish-room'){assert.equal(viewer,'p1');roomStatus='finished';membership='room_finished';data={ok:true}}
 else if(name==='resume-session'){if(networkError)throw {code:'network_error',message:'一時切断'};data=response()}
 else if(name==='add-candidate'){n++;data={candidateId:'a',text:body.text}}
 else if(name==='add-candidates-v2'){n+=body.texts.length;data={candidates:[]}}
 else if(name==='start-draw'){roomStatus='awaiting_open';drawNumber++;data={drawNumber}}
 else if(name==='open-capsule'){revealed={candidateText:'サーバーの結果'};data=revealed}
 else if(name==='restart-draw'){roomStatus='accepting';revealed=null;data={ok:true}}
 else if(name==='leave-room')data={ok:true};
 else throw Error('unexpected '+name);
 return {ok:true,json:async()=>data};};
let poll=null,lifecycle=null;const sandbox={GachaLifecycle:{isActive:()=>true,subscribe:fn=>{lifecycle=fn}},GachaNetworkConfig:{enabled:true,url:'https://staging.example.test',anonKey:'test-key',batchEndpoint:true},fetch:fakeFetch,setTimeout,clearTimeout,setInterval:fn=>{poll=fn;return 1},clearInterval:()=>{poll=null},AbortController,document,crypto:require('node:crypto').webcrypto,GachaPhysics:require('./physics'),requestAnimationFrame:noop,window:{scrollTo:noop,confirm:()=>confirm},console};
vm.createContext(sandbox);for(const f of ['engine.js','store.js','room-sync.js','clock-sync.js','ui.js','online-ui.js'])vm.runInContext(fs.readFileSync(__dirname+'/'+f,'utf8'),sandbox);
const run=s=>vm.runInContext(s,sandbox),e=id=>document.getElementById(id),click=id=>e(id).onclick(),advance=n=>run('for(let k=0;k<'+n+';k++)tick(P.DT)');
const E=sandbox.GachaEngine,U=sandbox.GachaShell,screen=n=>{assert.equal(U.getState().screen,n);for(const k of ['home','help','mode','group','room','game','presets','history','online'])assert.equal(e('screen-'+k).hidden,k!==n)};

const settle=()=>new Promise(r=>setTimeout(r,120));
(async()=>{
 click('home-group');screen('group');click('online-setup');screen('online');e('online-name').value='ホスト';e('online-visible').value='false';click('online-create');await settle();screen('game');assert.equal(E.getState().count,2);assert.equal(e('count').textContent,'カプセル 2個');assert.ok(e('candidates').hidden);
 e('candidate').value='候補';click('add');await settle();assert.equal(E.getState().count,3);advance(80);await settle();
 e('bulk-text').value='a\nb';e('bulk-text').oninput();click('bulk-add');await settle();assert.equal(E.getState().count,5);advance(110);await settle();
 click('spin');await settle();assert.equal(E.getState().phase,'spin');click('skip');await settle();assert.equal(E.getState().phase,'ready');assert.equal(E.getState().result,null);
 click('open');await settle();assert.equal(E.getState().phase,'opening');click('skip');await settle();assert.equal(E.getState().result.text,'サーバーの結果');
 click('open');await settle();assert.equal(E.getState().phase,'idle');assert.equal(E.getState().count,5);
 click('game-back');assert.equal(e('confirm-layer').hidden,false);click('confirm-ok');screen('online');assert.ok(requests.some(r=>r.name==='leave-room'));assert.ok(requests.filter(r=>r.name==='resume-session').every(r=>r.headers['x-participant-token']==='test-token'));
 // Host can kick only a different participant, and confirm cancellation changes nothing.
 click('online-create');await settle();screen('game');assert.equal(e('online-manual-refresh').hidden,false);
 const members=()=>e('online-members').children;
 const kick=()=>members().flatMap(m=>m.children).filter(b=>b.textContent==='強制退出');
 assert.equal(kick().length,1);assert.equal(kick()[0].disabled,false);
 kick()[0].onclick();assert.equal(e('confirm-title').textContent,'参加者を強制退出しますか？');click('confirm-cancel');assert.ok(!requests.some(r=>r.name==='kick-participant'));
 kick()[0].onclick();click('confirm-ok');await settle();assert.equal(kick().length,0);assert.equal(members().length,1);assert.equal(E.getState().count,5);
 // Confirmed finish immediately closes sync. No reconnect, leave, or traffic after terminal.
 click('online-finish');click('confirm-ok');await settle();assert.equal(e('online-status').textContent,'終了');assert.equal(e('online-manual-refresh').hidden,true);assert.equal(e('online-finish').hidden,true);assert.equal(e('add').disabled,true);assert.equal(poll,null);
 const terminalRequests=requests.length;click('online-manual-refresh');lifecycle(false);lifecycle(true);await settle();assert.equal(requests.length,terminalRequests);
 click('game-back');screen('online');assert.equal(requests.length,terminalRequests);
 // New room resets terminal UI; guest has no kick button.
 e('online-code').value='ABC234';click('online-join');await settle();screen('game');assert.equal(kick().length,0);assert.equal(e('online-finish').hidden,true);assert.equal(e('online-manual-refresh').hidden,false);
 networkError=true;click('online-manual-refresh');await settle();assert.equal(e('online-manual-refresh').hidden,false);assert.equal(e('add').disabled,true);networkError=false;click('online-manual-refresh');await settle();assert.equal(e('add').disabled,false);
 membership='kicked';click('online-manual-refresh');await settle();assert.equal(e('online-status').textContent,'退出済み');assert.equal(e('online-manual-refresh').hidden,true);assert.equal(poll,null);click('game-back');screen('online');
 click('online-join');await settle();assert.equal(e('online-manual-refresh').hidden,false);membership='room_finished';roomStatus='finished';click('online-manual-refresh');await settle();assert.equal(e('online-status').textContent,'終了');assert.equal(e('online-manual-refresh').hidden,true);assert.equal(poll,null);click('game-back');screen('online');
 console.log('PASS: host-only kick, confirmation/cancel, retained candidates, terminal finish/kick on both roles, no post-terminal polling, recoverable manual resync');
 console.log('PASS: staging-config online create, authenticated snapshot, candidate/atomic batch, server-authoritative result, restart, exit');
})().catch(e=>{console.error(e);process.exitCode=1});
