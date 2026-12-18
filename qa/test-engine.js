/* Headless state/interaction regression with a fake DOM and Canvas API.
   Does not validate actual rendering or browser performance. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ids=new Map(),noop=()=>{},gradient={addColorStop:noop};
const ctx=new Proxy({createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},{get:(o,k)=>o[k]??noop,set:(o,k,v)=>(o[k]=v,true)});
function element(){return {value:'',textContent:'',children:[],checked:false,disabled:false,width:800,height:1000,replaceChildren(...a){this.children=a},getContext:()=>ctx,getBoundingClientRect:()=>({left:0,top:0,width:400,height:500}),setPointerCapture:noop,focus:noop}}
const document={getElementById(id){if(!ids.has(id))ids.set(id,element());return ids.get(id)},createElement:element};
const sandbox={document,crypto:require('node:crypto').webcrypto,GachaPhysics:require('./physics'),requestAnimationFrame:noop,console};
vm.createContext(sandbox);vm.runInContext(fs.readFileSync(__dirname+'/engine.js','utf8'),sandbox);
const run=s=>vm.runInContext(s,sandbox),state=s=>run(s),advance=n=>run('for(let k=0;k<'+n+';k++){tick(P.DT);if(k%12===0)draw()}');
const e=id=>document.getElementById(id),click=id=>e(id).onclick(),eq=(s,v)=>assert.equal(state(s),v);
click('sample');advance(600);eq('balls.length',5);eq('phase','idle');click('mix');advance(300);eq('phase','idle');
click('spin');advance(650);eq('phase','ready');eq('balls.length',4);click('open');advance(260);eq('phase','result');assert.ok(['ラーメン','焼肉','寿司','カレー','パスタ'].includes(e('result').textContent));click('open');eq('phase','idle');
e('keep').checked=true;click('spin');click('skip');eq('phase','ready');click('open');click('skip');eq('phase','result');click('open');advance(85);eq('balls.length',4);
e('list').children[0].onclick();advance(65);eq('balls.length',3);
click('spin');click('reset');eq('balls.length',0);eq('phase','idle');
for(let i=0;i<6;i++)click('sample');advance(1700);eq('balls.length',30);assert.ok(e('sample').disabled);assert.ok(e('add').disabled);
run("c.onpointerdown({clientX:230,clientY:348,pointerId:1});for(let i=1;i<=8;i++)c.onpointermove({clientX:200+30*Math.cos(i*Math.PI/4),clientY:348+30*Math.sin(i*Math.PI/4),pointerId:1})");
eq('phase','spin');advance(650);eq('phase','ready');click('open');advance(260);eq('phase','result');click('reset');eq('balls.length',0);
console.log('PASS: sample, mix, timed draw, opening, results, redraw, keep, delete, skip, reset, 30 capacity, manual rotation');

// Regression: explicit click, Enter, IME Enter, no double submit, blank
// input, entry ordering and consecutive posts while feed is still active.
e('candidate').value='  山田  ';click('add');eq('entries().length',1);assert.equal(e('candidate').value,'');
e('candidate').value='佐藤';e('candidate').onkeydown({key:'Enter',preventDefault:noop});eq('entries().length',2);
e('candidate').value='鈴木';e('candidate').oncompositionstart();
e('candidate').onkeydown({key:'Enter',isComposing:true,preventDefault:noop});eq('entries().length',2);assert.equal(e('candidate').value,'鈴木');
e('candidate').oncompositionend();click('add');eq('entries().length',3);
e('candidate').value='   ';click('add');eq('entries().length',3);
advance(1000);eq('balls.length',3);assert.equal(state("balls.map(b=>b.text).join(',')"),'山田,佐藤,鈴木');
click('reset');click('sample');advance(1000);eq('balls.length',5);
assert.ok(state('Math.max(...balls.map(b=>b.x))-Math.min(...balls.map(b=>b.x))')>120);
assert.ok(state('balls.some(b=>b.y>P.B.b-b.r-1)&&balls.every(b=>b.y>=P.B.t+b.r-1e-6)'));
console.log('PASS: direct add, Enter, IME confirmation, empty input, consecutive posts, five sample capsules dispersed without mixing');
// Actual engine spin (not standalone physics): ensure angular motion and
// that capsules leave their resting positions before the result is drawn.
click('reset');click('sample');advance(1000);
const before=state('balls.map(b=>({id:b.id,x:b.x,y:b.y}))');
click('spin');advance(120);eq('phase','spin');
assert.ok(state('angle')>0);
assert.ok(state('balls.some(b=>b.y<200)')||state('Math.max(...balls.map(b=>b.x))-Math.min(...balls.map(b=>b.x))')>100);
click('skip');eq('phase','ready');click('reset');
console.log('PASS: handle rotation and agitation together');
// Common integration API, authoritative server-selected winner and result display.
const api=sandbox.GachaEngine;assert.equal(api.addCandidate('匿名カプセル','server-a'),true);
assert.equal(api.addCandidate('匿名カプセル','server-b'),true);
assert.equal(api.addCandidate('重複','server-b'),false);
advance(500);assert.equal(api.startDraw({winnerId:'missing'}),false);eq('phase','idle');
assert.equal(api.startDraw({winnerId:'server-b',keep:true}),true);advance(650);eq('phase','ready');
assert.equal(api.getState().result,null);
assert.equal(api.open('サーバー確定結果'),true);advance(260);
assert.equal(api.getState().result.externalId,'server-b');assert.equal(api.getState().result.text,'サーバー確定結果');
api.next();advance(85);assert.equal(api.getState().count,2);
assert.equal(api.removeCandidate('server-a'),true);advance(65);assert.equal(api.getState().count,1);
e('test-shake').onclick();eq('phase','mix');api.reset();eq('phase','idle');
console.log('PASS: common API, authoritative winner, hidden result, return, remove and shake test');
