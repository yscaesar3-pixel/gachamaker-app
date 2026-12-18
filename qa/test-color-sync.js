/* Independent visual clients, same server color. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function client(){
const ids=new Map(),noop=()=>{},gradient={addColorStop:noop};
const ctx=new Proxy({createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},{get:(o,k)=>o[k]??noop,set:(o,k,v)=>(o[k]=v,true)});
function element(){return {value:'',textContent:'',children:[],checked:false,disabled:false,width:800,height:1000,replaceChildren(...a){this.children=a},getContext:()=>ctx,getBoundingClientRect:()=>({left:0,top:0,width:400,height:500}),setPointerCapture:noop,focus:noop}}
const document={getElementById(id){if(!ids.has(id))ids.set(id,element());return ids.get(id)},createElement:element};
const sandbox={document,crypto:require('node:crypto').webcrypto,GachaPhysics:require('./physics'),requestAnimationFrame:noop,console};
vm.createContext(sandbox);vm.runInContext(fs.readFileSync(__dirname+'/engine.js','utf8'),sandbox);
const run=s=>vm.runInContext(s,sandbox),state=s=>run(s),advance=n=>run('for(let k=0;k<'+n+';k++){tick(P.DT);if(k%12===0)draw()}');
const e=id=>document.getElementById(id),click=id=>e(id).onclick(),eq=(s,v)=>assert.equal(state(s),v);

return {api:sandbox.GachaEngine,run,advance};
}
const a=client(),b=client();
const palette=['#da537d','#51a6de','#ebbb3f','#4bb69d','#a784dc'];
for(const n of [2,3,5,30]){
 for(let color=0;color<Math.min(n,5);color++){
  a.api.seedVisual(n);b.api.seedVisual(n);
  a.advance(70);b.advance(110);
  b.run('balls.reverse()'); // local ordering and physics may differ
  assert.equal(a.api.startDraw({keep:false,visualColorIndex:color}),true);
  assert.equal(b.api.startDraw({keep:false,visualColorIndex:color}),true);
  a.advance(650);b.api.seek('draw',4.91);
  assert.equal(a.api.getState().phase,'ready');assert.equal(b.api.getState().phase,'ready');
  assert.equal(a.api.getState().capsuleColor,palette[color]);
  assert.equal(b.api.getState().capsuleColor,palette[color]);
  assert.equal(a.api.getState().result,null);assert.equal(b.api.getState().result,null);
  a.api.open('同じ結果');b.api.open('同じ結果');
  a.advance(260);b.api.seek('opening',2);
  assert.equal(a.api.getState().capsuleColor,b.api.getState().capsuleColor);
  assert.equal(a.api.getState().result.text,b.api.getState().result.text);
 }
}
a.api.seedVisual(2);assert.equal(a.api.startDraw({visualColorIndex:4}),false);assert.equal(a.api.getState().phase,'idle');
assert.equal(a.api.startDraw({visualColorIndex:-1}),false);
assert.equal(a.api.startDraw(),true); // solo remains standard random draw
console.log('PASS: 15 synchronized color cases, different physics and ordering, late recovery, hidden results, invalid index rejection, solo draw');
