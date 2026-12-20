'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const noop=()=>{},ids=new Map(),gradient={addColorStop:noop};
const canvas=new Proxy({createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},{get:(o,k)=>o[k]??noop,set:(o,k,v)=>(o[k]=v,true)});
function element(){return {value:'',textContent:'',children:[],checked:false,hidden:false,disabled:false,width:800,height:1000,dataset:{},replaceChildren(...a){this.children=a;if(a.length&&a[0].value)this.value=a[0].value},append(...a){this.children.push(...a)},setAttribute:noop,addEventListener(k,fn){this['on'+k]=fn},getContext:()=>canvas,getBoundingClientRect:()=>({left:0,top:0,width:400,height:500}),focus:noop}}
const source=fs.readFileSync(__dirname+'/index.html','utf8');
for(const m of source.matchAll(/id="([^"]+)"/g)){assert.ok(!ids.has(m[1]),'duplicate id: '+m[1]);ids.set(m[1],element())}
const backs=[...source.matchAll(/data-back="([^"]+)"/g)].map(m=>Object.assign(element(),{dataset:{back:m[1]}}));
const document={getElementById(id){assert.ok(ids.has(id),'missing '+id);return ids.get(id)},querySelectorAll:()=>backs,createElement:element,body:{classList:{toggle:noop}}};
let confirm=true;const db=new Map(),storage={getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)};
const sandbox={localStorage:storage,document,crypto:require('node:crypto').webcrypto,GachaPhysics:require('./physics'),requestAnimationFrame:noop,window:{scrollTo:noop,confirm:()=>confirm},console};
vm.createContext(sandbox);for(const f of ['engine.js','store.js','ui.js'])vm.runInContext(fs.readFileSync(__dirname+'/'+f,'utf8'),sandbox);
const run=s=>vm.runInContext(s,sandbox),e=id=>document.getElementById(id),click=id=>e(id).onclick(),advance=n=>run('for(let k=0;k<'+n+';k++)tick(P.DT)');
const E=sandbox.GachaEngine,U=sandbox.GachaShell,screen=n=>{assert.equal(U.getState().screen,n);for(const k of ['home','help','mode','group','room','game','presets','history','online'])assert.equal(e('screen-'+k).hidden,k!==n)};

const flush=()=>Promise.resolve();
(async()=>{
 click('home-solo');screen('game');assert.equal(e('game-history-count').textContent,'0件');
 assert.ok(e('result-save-preset').hidden);
 E.addCandidates([{text:'寿司'},{text:'カレー'},{text:'寿司'}]);advance(200);await flush();
 const initial=Array.from(E.getState().candidates,x=>x.text);
 E.startDraw({winnerId:E.getState().candidates[1].id,keep:false});click('skip');await flush();
 assert.ok(e('result-save-preset').hidden);assert.equal(e('preset-panel').hidden,true);
 click('open');click('skip');await flush();
 assert.equal(E.getState().phase,'result');assert.equal(E.getState().count,2);
 assert.equal(e('result-save-preset').hidden,false);assert.equal(e('save-preset').disabled,false);assert.ok(e('preset-load-area').hidden);
 click('result-save-preset');assert.equal(e('preset-panel').open,true);
 e('preset-name').value='抽選前候補';click('save-preset');
 let state=JSON.parse(db.get(sandbox.GachaStore.KEY));assert.deepEqual(state.presets[0].items,initial);
 assert.equal(state.history.length,1);assert.equal(state.history[0].text,'カレー');assert.equal(e('game-history-count').textContent,'1件');
 assert.equal(e('game-history-list').children[0].children[0].textContent,'カレー');assert.equal(E.getState().phase,'result');
 E.next();await flush();assert.equal(e('result-save-preset').hidden,true);assert.equal(e('preset-load-area').hidden,false);assert.equal(e('game-history-count').textContent,'1件');
 E.reset();E.addCandidate('一つだけ');advance(100);await flush();E.startDraw({keep:false});click('skip');click('open');click('skip');await flush();
 assert.equal(E.getState().count,0);assert.equal(e('save-preset').disabled,false);
 e('preset-name').value='単独候補';click('save-preset');state=JSON.parse(db.get(sandbox.GachaStore.KEY));assert.deepEqual(state.presets[0].items,['一つだけ']);
 assert.equal(state.history.length,2);assert.equal(e('game-history-list').children[0].children[0].textContent,'一つだけ');assert.equal(e('game-history-count').textContent,'2件');
 E.next();await flush();assert.equal(e('save-preset').disabled,true);
 click('game-back');await flush();screen('home');click('home-solo');screen('game');assert.equal(e('game-history-count').textContent,'2件');
 console.log('PASS: result preset preserves pre-draw order/duplicates incl. winner, single-capsule result, no navigation or redraw, in-game history before/after and across games');
})().catch(err=>{console.error(err);process.exitCode=1});
