/* Optional native Canvas validation: requires @napi-rs/canvas (not an app dependency). */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{createCanvas,loadImage}=require('@napi-rs/canvas');
const path=require('node:path'),dest=process.argv[2]||'.';
fs.mkdirSync(dest,{recursive:true});
(async()=>{
const canvas=createCanvas(800,1000),ctx=canvas.getContext('2d'),ids=new Map(),noop=()=>{},events=[];
function element(){return {value:'',textContent:'',children:[],checked:false,disabled:false,width:800,height:1000,replaceChildren(...a){this.children=a},getContext:()=>ctx,getBoundingClientRect:()=>({left:0,top:0,width:400,height:500}),setPointerCapture:noop,focus:noop}}
const document={getElementById(id){if(!ids.has(id))ids.set(id,element());return ids.get(id)},createElement:tag=>tag==='canvas'?createCanvas(1,1):element()};
const GachaArt={machine:await loadImage(path.join(__dirname,"assets/machine.webp")),capsules:await loadImage(path.join(__dirname,"assets/capsules.webp"))};
const sandbox={GachaArt,document,crypto:require('node:crypto').webcrypto,GachaPhysics:require('./physics'),GachaSound:{play:(k)=>events.push(k),unlock:noop,setEnabled:noop},requestAnimationFrame:noop,console};
vm.createContext(sandbox);vm.runInContext(fs.readFileSync(path.join(__dirname,'engine.js'),'utf8'),sandbox);
const run=s=>vm.runInContext(s,sandbox),click=id=>document.getElementById(id).onclick(),advance=n=>run('for(let k=0;k<'+n+';k++){tick(P.DT)}');
function snap(name){run('draw()');const bytes=canvas.toBuffer('image/png');assert.ok(bytes.length>5000);fs.writeFileSync(path.join(dest,name+'.png'),bytes)}
click('sample');advance(120);snap('01-feed');advance(700);snap('02-wait');
click('mix');advance(105);snap('03-mix');advance(200);
click('spin');advance(180);snap('04-spin');advance(165);snap('05-route');advance(110);snap('06-drop');advance(230);snap('07-ready');
assert.equal(run('phase'),'ready');click('open');advance(83);snap('08-opening');advance(175);assert.equal(run('phase'),'result');snap('09-result');
for(const kind of ['insert','mix','ratchet','drop','land','open','reveal'])assert.ok(events.includes(kind),kind);
console.log('9 Canvas renders and sound event dispatch PASS',events.length);
click('reset');for(let i=0;i<6;i++)click('sample');advance(2200);assert.equal(run('balls.length'),30);snap('10-capacity');
run("c.onpointerdown({clientX:230,clientY:318,pointerId:1});for(let i=1;i<=8;i++)c.onpointermove({clientX:200+30*Math.cos(i*Math.PI/4),clientY:318+30*Math.sin(i*Math.PI/4),pointerId:1})");
assert.equal(run('phase'),'spin');click('skip');assert.equal(run('phase'),'ready');console.log('PASS: photo-aligned manual crank and 30-capsule scene');

})().catch(e=>{console.error(e);process.exitCode=1});
