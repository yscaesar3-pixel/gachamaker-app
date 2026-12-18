const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),{createCanvas}=require('@napi-rs/canvas'),{performance}=require('node:perf_hooks');
function bench(dir){
 const main=createCanvas(800,1000),ctx=main.getContext('2d'),ids=new Map();const element=()=>({value:'',checked:false,children:[],width:800,height:1000,replaceChildren(...a){this.children=a},getContext:()=>ctx});
 const document={getElementById(id){if(!ids.has(id))ids.set(id,element());return ids.get(id)},createElement(tag){return tag==='canvas'?createCanvas(1,1):element()}};
 const box={document,crypto:require('node:crypto').webcrypto,GachaPhysics:require(path.resolve(dir,'physics.js')),requestAnimationFrame:()=>{},console};vm.createContext(box);vm.runInContext(fs.readFileSync(path.join(dir,'engine.js'),'utf8'),box);
 vm.runInContext("for(let i=0;i<30;i++)enqueue('n'+i);for(let k=0;k<2200;k++)tick(P.DT);draw();",box);ctx.getImageData(0,0,1,1);
 const t=performance.now();for(let i=0;i<100;i++){vm.runInContext('draw()',box);ctx.getImageData(0,0,1,1)}return (performance.now()-t)/100;
}
for(let i=0;i<3;i++)console.log('v3/v4 ms per frame',bench(process.argv[2]||'v3'),bench(process.argv[3]||'v4'));
