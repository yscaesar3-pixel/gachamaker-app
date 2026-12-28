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
let copied='',shared='',incoming='',linkListener;const sandbox={TextEncoder,TextDecoder,btoa,atob,Capacitor:{Plugins:{GachaShare:{addListener:async(name,fn)=>{linkListener=fn},takePendingLink:async()=>{const url=incoming;incoming='';return {url}},copy:async({text})=>{copied=text},share:async({text})=>{shared=text;return {completed:true}}}}},localStorage:storage,document,crypto:require('node:crypto').webcrypto,GachaPhysics:require('./physics'),requestAnimationFrame:noop,window:{scrollTo:noop,confirm:()=>confirm},console};
vm.createContext(sandbox);for(const f of ['engine.js','store.js','ui.js'])vm.runInContext(fs.readFileSync(__dirname+'/'+f,'utf8'),sandbox);
const run=s=>vm.runInContext(s,sandbox),e=id=>document.getElementById(id),click=id=>e(id).onclick(),advance=n=>run('for(let k=0;k<'+n+';k++)tick(P.DT)');
const E=sandbox.GachaEngine,U=sandbox.GachaShell,screen=n=>{assert.equal(U.getState().screen,n);for(const k of ['home','help','mode','group','room','game','presets','history','online','import'])assert.equal(e('screen-'+k).hidden,k!==n)};


(async()=>{
 assert.equal(e('guide-layer').hidden,false);assert.equal(e('screen-home').inert,true);await Promise.resolve();incoming=sandbox.GachaStore.encodeShareLink('初回',['候補'],true);await linkListener();assert.equal(U.getState().screen,'home');click('guide-close');screen('import');assert.equal(e('import-name').textContent,'初回');backs.find(x=>x.dataset.back==='home').onclick();assert.equal(db.get('gachamaker.guide.v1'),'1');assert.equal(e('screen-home').inert,false);assert.equal(e('guide-layer').hidden,true);
 click('home-solo');screen('game');assert.equal(e('game-share').disabled,true);
 const items=['寿司','🍛','寿司','<img>'];
 E.addCandidates(items.map(text=>({text})));advance(400);await Promise.resolve();
 e('preset-name').value='夕食';click('game-share');assert.equal(e('share-layer').hidden,false);
 const message=e('share-text').value;assert.equal(sandbox.GachaStore.decodeShare(message).name,'夕食');assert.deepEqual(Array.from(sandbox.GachaStore.decodeShare(message).items),items);
 await click('share-copy');await Promise.resolve();assert.equal(copied,message);
 await click('share-send');await Promise.resolve();assert.equal(shared,message);
 e('share-visibility').value='hidden';e('share-visibility').onchange();const mystery=e('share-text').value;assert.ok(mystery.includes('#g=2.'));assert.ok(!mystery.includes('<img>'));assert.ok(!mystery.includes('寿司'));
 await click('share-copy');assert.equal(copied,mystery);await click('share-send');assert.equal(shared,mystery);
 e('share-visibility').value='public';e('share-visibility').onchange();assert.equal(e('share-text').value,message);
 click('share-close');assert.equal(e('share-layer').hidden,true);assert.equal(e('share-text').value,'');assert.equal(E.getState().count,4);
 assert.equal(E.startDraw({keep:false}),true);click('skip');click('open');click('skip');await Promise.resolve();click('game-share');
 assert.deepEqual(Array.from(sandbox.GachaStore.decodeShare(e('share-text').value).items),items);click('share-close');
 click('save-preset');click('game-back');click('confirm-ok');screen('home');
 click('home-presets');screen('presets');const action=e('preset-list').children[0].children.at(-1).children.find(b=>b.textContent==='共有');action.onclick();assert.deepEqual(Array.from(sandbox.GachaStore.decodeShare(e('share-text').value).items),items);click('share-close');
 backs.find(x=>x.dataset.back==='home').onclick();click('home-import');screen('import');e('import-text').value='invalid';click('import-preview-button');assert.equal(e('import-preview').hidden,true);assert.ok(e('import-error').textContent);
 e('import-text').value=message;click('import-preview-button');assert.equal(e('import-preview').hidden,false);assert.equal(e('import-name').textContent,'夕食');assert.equal(e('import-count').textContent,'4個の候補');
 e('import-text').value='changed';click('import-play');screen('import');assert.equal(e('import-preview').hidden,true);
 e('import-text').value=message;click('import-preview-button');click('import-play');screen('game');assert.equal(U.getMode(),'solo');assert.equal(e('preset-name').value,'夕食');assert.deepEqual(Array.from(E.getState().candidates,x=>x.text),items);
 assert.equal(JSON.parse(db.get(sandbox.GachaStore.KEY)).presets.length,1);
 // Hidden import never renders the unrevealed candidate list or offers export/edit.
 click('game-back');click('confirm-ok');screen('import');e('import-text').value=mystery;click('import-preview-button');
 assert.equal(e('import-count').textContent,'4個の候補');assert.equal(e('import-items').children.length,1);assert.ok(!e('import-items').children[0].textContent.includes('寿司'));
 click('import-play');screen('game');assert.equal(U.isHiddenShare(),true);assert.equal(e('hidden-share-note').hidden,false);
 for(const id of ['input-panel','candidates','sample','reset','preset-panel','game-share','result-save-preset'])assert.equal(e(id).hidden,true,id);
 assert.equal(e('list').children.length,0);assert.equal(e('preset-name').value,'');
 const n=E.getState().count;e('candidate').value='追加禁止';click('add');click('sample');click('reset');e('bulk-text').value='追加禁止';click('bulk-add');click('save-preset');click('game-share');assert.equal(E.getState().count,n);assert.equal(e('share-layer').hidden,true);
 advance(400);await Promise.resolve();assert.equal(E.startDraw({keep:false}),true);click('skip');assert.equal(E.getState().phase,'ready');assert.equal(e('result').textContent,'');click('open');click('skip');await Promise.resolve();assert.ok(items.includes(e('result').textContent));
 assert.ok(e('result-save-preset').hidden);assert.ok(e('preset-panel').hidden);assert.equal(e('list').children.length,0);assert.equal(JSON.parse(db.get(sandbox.GachaStore.KEY)).presets.length,1);
 click('game-back');click('confirm-ok');screen('import');backs.find(x=>x.dataset.back==='home').onclick();click('home-solo');screen('game');assert.equal(U.isHiddenShare(),false);assert.equal(e('input-panel').hidden,false);assert.equal(e('candidates').hidden,false);assert.equal(e('hidden-share-note').hidden,true);
 // Simulate delivery while playing: do not clear the current game or online state.
 const deep=sandbox.GachaStore.encodeShareLink('リンク',items,true);
 E.addCandidates([{text:'existing'}]);advance(400);
 incoming=deep;await linkListener();screen('game');assert.equal(E.getState().count,1);assert.equal(e('incoming-share-note').hidden,false);
 click('game-back');click('confirm-ok');screen('import');
 assert.equal(e('import-name').textContent,'リンク');assert.equal(e('import-items').children.length,1);
 assert.equal(e('incoming-share-note').hidden,true);click('import-play');screen('game');assert.equal(U.isHiddenShare(),true);
 click('game-back');click('confirm-ok');screen('import');backs.find(x=>x.dataset.back==='home').onclick();screen('home');
 incoming=sandbox.GachaStore.encodeShareLink('公開リンク',items);await linkListener();screen('import');assert.equal(e('import-name').textContent,'公開リンク');assert.equal(e('import-items').children.length,4);
 console.log('PASS: inbound warm link, deferred during active play, automatic safe preview');
 console.log('PASS: hidden share selection and copy/share, masked preview, no edit/export/reveal before draw, result visibility, normal solo restored');
 console.log('PASS: first-launch guide, solo and result sharing, native copy/share dispatch, preset sharing, validated import and independent solo play');
})().catch(e=>{console.error(e);process.exitCode=1});
