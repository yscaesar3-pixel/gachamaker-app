'use strict';
const $=id=>document.getElementById(id),c=$('c'),P=GachaPhysics,S=globalThis.GachaSound||{play(){},unlock(){},setEnabled(){},setVolume(){}};
let g=c.getContext('2d');
const palette=['#da537d','#51a6de','#ebbb3f','#4bb69d','#a784dc'];
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t,smooth=t=>{t=clamp(t);return t*t*(3-2*t)},ease=t=>1-(1-clamp(t))**3;
let balls=[],queue=[],feed=null,phase='idle',age=0,angle=0,base=0,turn=0,drag=null,manualDrive=0,serial=0,out=null,keep=false,last=0,acc=0,particles=[],pulse=0,lastNotch=0,landed=false,openedSound=false,revealedSound=false,selectedId=null;
const times={mix:2.3,spin:2.8,route:.55,drop:.9,zoom:.65,opening:1.95,return:.55,remove:.45};
const foreground=()=>globalThis.GachaLifecycle?.isActive?.()!==false&&!document.hidden;
const active=()=>phase==='idle'&&!feed&&!queue.length;
const listeners=new Set();
const feedback=globalThis.createGachaFeedback?.({onShake:()=>requestMix(),onStatus:v=>{$('motion-status').textContent=v}})||{pulse(){},setEnabled(){},tryShake:()=>requestMix(),enableMotion:async()=>false,disableMotion(){}};
function cue(kind,power){S.play(kind,power);feedback.pulse(kind)}
function snapshot(){return {phase,capsuleColor:out?.color??null,settled:active(),count:entries().length,candidates:entries().map(b=>({id:b.id,externalId:b.externalId??null,text:b.text})),result:phase==='result'&&out?{id:out.id,externalId:out.externalId??null,text:out.text}:null}}
function emit(type){if(!listeners.size)return;const state=snapshot(),mode=globalThis.GachaShell?.getMode?.();Promise.resolve().then(()=>{for(const fn of [...listeners])try{fn({type,state,mode})}catch(_){}})}
function requestMix(){return globalThis.GachaShell?.isOnline?.()?!!globalThis.GachaOnline?.shake():startMix()}
function startMix(){if(!foreground()||globalThis.GachaShell?.isGameVisible?.()===false||!active()||!balls.length)return false;setPhase('mix');return true}
const savedVy=new Float64Array(30);
function setPhase(p){phase=p;age=0;pulse=0;if(p==='drop'){landed=false;cue('drop')}if(p==='opening'){openedSound=false;revealedSound=false}ui();emit('phase')}
const radius=b=>P.radius(b);
const desiredRadius=()=>P.targetRadius(entries().length);
function entries(){return [...balls,...(feed?[feed.entry]:[]),...queue]}
function ui(){
 const idle=phase==='idle',n=entries().length,secret=globalThis.GachaShell?.isHiddenShare?.()===true;
 $('status').textContent=({idle:feed||queue.length?'カプセル投入中…':secret?'ハンドルを回して抽選':'候補を投入、またはハンドルを回す',mix:'カプセルを撹拌中…',spin:'ハンドルを回転中…',route:'カプセルが落下中…',drop:'カプセル排出！',zoom:'カプセルにズーム…',ready:'カプセルをタップして開封',opening:'開封中…',result:'抽選結果',return:'カプセルを戻しています',remove:'カプセルを取り除いています'})[phase];
 document.body?.classList?.toggle('reveal',['ready','opening','result'].includes(phase));$('count').textContent='カプセル '+n+'個';$('add').disabled=secret||!idle||n>=30;$('sample').disabled=secret||!idle||n>25;$('mix').disabled=$('spin').disabled=!active()||!balls.length;
 $('open').disabled=!['ready','result'].includes(phase);$('open').textContent=phase==='result'?'次の抽選':'カプセルを開ける';$('skip').disabled=!(phase in times);$('test-shake').disabled=!active()||!balls.length;
 $('list').replaceChildren(...(secret?[]:entries()).map(b=>{const btn=document.createElement('button');btn.type='button';btn.textContent='× '+b.text;btn.disabled=!active();btn.onclick=()=>remove(b.id);return btn}));
 if(globalThis.GachaShell?.isOnline?.())globalThis.GachaOnline?.controls();
}
// Validate a whole batch before mutating the queue. Duplicates in text are intentional.
function enqueueBatch(items){
 if(!Array.isArray(items)||!items.length||phase!=='idle'||entries().length+items.length>30)return false;
 const ids=new Set(entries().map(b=>b.externalId).filter(id=>id!==null));
 const next=[];
 for(const item of items){
  const text=typeof item?.text==='string'?item.text.trim():'',externalId=item?.externalId??null;
  if(!text||text.length>60)return false;
  if(externalId!==null){if(typeof externalId!=='string'||!externalId.trim()||ids.has(externalId))return false;ids.add(externalId)}
  next.push({text,externalId});
 }
 for(const item of next)queue.push({...item,id:++serial,color:palette[(serial-1)%5]});
 ui();emit('candidate');return true;
}
function enqueue(text,externalId=null){return enqueueBatch([{text,externalId}])}
function remove(id){if(!active())return;const i=balls.findIndex(b=>b.id===id);if(i<0)return;out=balls.splice(i,1)[0];setPhase('remove')}
function randomIndex(n){const b=new Uint32Array(1),lim=2**32-2**32%n;do{crypto.getRandomValues(b)}while(b[0]>=lim);return b[0]%n}
function startSpin(manual=false,options={}){
 if(!foreground()||!active()||!balls.length)return false;
 selectedId=null;
 if(options.winnerId!==undefined){const b=balls.find(b=>typeof options.winnerId==='string'?b.externalId===options.winnerId:b.id===options.winnerId);if(!b)return false;selectedId=b.id}
 // Online color is independent of candidate identity. Select an existing anonymous
 // capsule of the requested color before spin, never recolor it during ejection.
 if(options.visualColorIndex!==undefined){
  const i=options.visualColorIndex;if(!Number.isInteger(i)||i<0||i>=palette.length)return false;
  const matching=balls.filter(b=>b.color===palette[i]&&(selectedId===null||b.id===selectedId));
  if(!matching.length)return false;
  selectedId=matching[randomIndex(matching.length)].id;
 }
 keep=options.keep===undefined?$('keep').checked:!!options.keep;base=angle;lastNotch=Math.floor(angle/(Math.PI/6));turn=manual?Math.PI*.65:Math.PI*4;out=null;setPhase('spin');return true;
}
function confetti(){particles=Array.from({length:50},(_,i)=>({a:i*2.39996,v:100+Math.random()*130,w:(Math.random()-.5)*9,col:palette[i%5]}))}
function finish(){
 switch(phase){
 case 'mix':setPhase('idle');break;
 case 'spin':angle=base+turn;out=balls.splice(selectedId===null?randomIndex(balls.length):balls.findIndex(b=>b.id===selectedId),1)[0];selectedId=null;setPhase('route');break;
 case 'route':setPhase('drop');break;
 case 'drop':setPhase('zoom');break;
 case 'zoom':setPhase('ready');break;
 case 'opening':$('result').textContent=out.text;setPhase('result');break;
 case 'return':balls.push(P.create(out,P.launch(out),P.targetRadius(balls.length+1)));out=null;setPhase('idle');break;
 case 'remove':out=null;setPhase('idle');break;
 }
}
function next(){if(phase!=='result')return;$('result').textContent='';if(keep)setPhase('return');else{out=null;setPhase('idle')}}
function tick(dt){
 age+=dt;let drive=0,theta=angle;
 if(phase==='idle'){
   if(!feed&&queue.length){const entry=queue.shift();feed={entry,age:0,launch:P.launch(entry)};ui()}
   if(feed){feed.age+=dt;if(feed.age>=.42){balls.push(P.create(feed.entry,feed.launch,desiredRadius()));cue('insert');feed=null;ui();if(!queue.length)emit('settled')}}
   drive=manualDrive;manualDrive*=Math.exp(-7*dt);
 }
 if(phase==='mix'){drive=age<times.mix-.22?1:.45;theta=age*7;}
 if(phase==='spin'){let t=clamp(age/times.spin),old=angle;angle=base+turn*smooth(t);drive=clamp(Math.abs(angle-old)/dt/(turn/times.spin),0,1);if(age<.2)drive=Math.max(drive,.65);theta=angle}
 if(drive>.12){
   pulse-=dt;
   if(pulse<=0){P.agitate(balls,drive);pulse=.16+Math.random()*.07;S.play('mix',drive)}
 }else pulse=0;
 if(phase==='spin'){const notch=Math.floor(angle/(Math.PI/6));if(notch!==lastNotch){lastNotch=notch;cue('ratchet')}}
 if(phase==='idle')P.resize(balls,desiredRadius(),dt);
 for(let i=0;i<balls.length;i++)savedVy[i]=balls[i].vy;
 P.step(balls,dt,drive,theta);
 let impact=0;for(let i=0;i<balls.length;i++)impact=Math.max(impact,savedVy[i]-balls[i].vy);
 if(impact>95)S.play('impact',Math.min(1,impact/420));
 if(phase==='drop'&&!landed&&age>=times.drop*.51){landed=true;cue('land')}
 if(phase==='opening'){if(!openedSound&&age>=.24){openedSound=true;cue('open')}if(!revealedSound&&age>=1.13){revealedSound=true;cue('reveal')}}
 if(phase in times && age>=times[phase])finish();
}
function rr(x,y,w,h,r,fill,stroke){g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=fill;g.fill();if(stroke){g.strokeStyle=stroke;g.lineWidth=1.4;g.stroke()}}
function grad(x,y,X,Y,stops){const v=g.createLinearGradient(x,y,X,Y);stops.forEach(([p,col])=>v.addColorStop(p,col));return v}
function ellipse(x,y,rx,ry,fill){g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fillStyle=fill;g.fill()}
const art=()=>globalThis.GachaArt;
const artCrankY=()=>art()?318:348;
const yMap=y=>70+(y-47)*193/213;
const xMap=x=>200+(x-200)*.98;
function photoCap(x,y,r,col,a,part){
 const sheet=art()?.capsules,idx=palette.indexOf(col);if(!sheet||idx<0||part==='top')return false;
 const sx=[25,456,887,1318,1747][idx],sy=153,sw=402,sh=410;
 g.save();g.translate(x,y);g.rotate(a);
 if(part==='both'){
  g.beginPath();g.ellipse(0,0,r,r,0,0,Math.PI*2);g.clip();
  g.drawImage(sheet,sx,sy,sw,sh,-r,-r,r*2,r*2);
 }else{
  g.beginPath();g.arc(0,0,r,0,Math.PI);g.closePath();g.clip();
  g.drawImage(sheet,sx,sy+sh/2,sw,sh/2,-r,0,r*2,r);
 }
 g.restore();
 if(part==='bottom'){g.save();g.translate(x,y);g.rotate(a);ellipse(0,0,r*.99,r*.17,col);ellipse(0,0,r*.86,r*.105,'#42344178');g.restore()}
 return true;
}
function cap(x,y,r,col,a=0,part='both'){
 if(photoCap(x,y,r,col,a,part))return;
 g.save();g.translate(x,y);g.rotate(a);
 const topLight=g.createRadialGradient(-r*.37,-r*.53,r*.02,0,0,r*1.23);
 (part==='top'&&art()?[[0,'#ffffffed'],[.25,'#edf4f4bf'],[.60,'#c7d2d6a0'],[.9,'#b8c6c8c2'],[1,'#e8ededed']]:[[0,'#ffffff'],[.23,'#fcf9f1'],[.58,col+'8f'],[.93,col+'e8'],[1,'#4b3c56']]).forEach(([p,s])=>topLight.addColorStop(p,s));
 const bottom=grad(-r,-r,r,r,[[0,'#fff'],[.34,col],[.77,col],[1,'#453444']]);
 if(part==='both'||part==='top'){
  g.beginPath();g.arc(0,0,r,Math.PI,2*Math.PI);g.closePath();
  g.fillStyle=topLight;g.fill();g.strokeStyle='#67506d77';g.lineWidth=Math.max(.55,r*.025);g.stroke();
  // Folded paper visible through the translucent upper hemisphere.
  if(part==='both'){g.save();g.beginPath();g.arc(0,0,r*.88,Math.PI,2*Math.PI);g.closePath();g.clip();g.rotate(-.2);
  rr(-r*.32,-r*.48,r*.71,r*.43,r*.07,'#fffce1a6','#a499a44f');g.restore();}
  g.save();g.rotate(-.43);ellipse(-r*.15,-r*.66,r*.33,r*.105,'#ffffffd9');g.restore();
  ellipse(r*.49,-r*.36,r*.055,r*.16,'#ffffff70');
 }
 if(part==='both'||part==='bottom'){
  g.beginPath();g.arc(0,0,r,0,Math.PI);g.closePath();g.fillStyle=bottom;g.fill();g.strokeStyle='#52394f99';g.lineWidth=Math.max(.55,r*.025);g.stroke();
  g.beginPath();g.arc(0,0,r*.81,.27,1.12);g.strokeStyle='#ffffff53';g.lineWidth=Math.max(.65,r*.04);g.stroke();
 }
 if(part==='both'){
  ellipse(0,0,r*.98,r*.115,'#ffffff9c');ellipse(0,r*.04,r*.92,r*.065,col);
 }else{
  ellipse(0,0,r*.99,r*.19,col);ellipse(0,0,r*.86,r*.125,part==='bottom'?'#493d6166':art()?'#d9e0e148':'#fffbf5c9');
 }
 g.restore();
}
// Draw the machine in back, glass and mechanism layers, independently of physics.
function machine(){
 ellipse(200,450,155,15,'#71556a24');ellipse(200,446,120,8,'#52334933');
 // Side face, raised front, enamel finish.
 rr(55,26,301,414,30,grad(55,0,356,0,[[0,'#87304b'],[.66,'#94324f'],[1,'#5e263d']]));
 rr(43,29,299,410,27,grad(43,0,342,0,[[0,'#9b3456'],[.09,'#d45576'],[.23,'#f5879d'],[.55,'#ec6688'],[.88,'#c63b65'],[1,'#932744']]),'#8d3454');
 rr(49,34,287,398,23,'#ffffff08','#ffafba80');
 rr(60,39,280,234,17,grad(0,39,0,273,[[0,'#7b3852'],[.13,'#f5a9b7'],[.73,'#842f51'],[1,'#c55c7b']]));
 rr(69,43,262,224,15,'#3c4a63','#74324c');
 rr(75,47,250,213,12,grad(75,47,325,260,[[0,'#c9e4ee'],[.27,'#eef6f6'],[.65,'#bdd8e0'],[1,'#849baa']]));
 // Inner back has depth and hopper shelf.
 g.save();g.beginPath();g.roundRect(75,47,250,213,12);g.clip();
 rr(84,53,232,197,10,grad(84,53,316,250,[[0,'#ecf8f6'],[.68,'#a8c6d3'],[1,'#8fa9ba']]));
 g.fillStyle='#526d8732';g.beginPath();g.moveTo(75,47);g.lineTo(87,57);g.lineTo(87,247);g.lineTo(75,260);g.closePath();g.fill();
 g.fillStyle='#31486835';g.beginPath();g.moveTo(325,47);g.lineTo(314,57);g.lineTo(314,247);g.lineTo(325,260);g.closePath();g.fill();
 rr(75,247,250,14,4,grad(0,247,0,261,[[0,'#8098ac'],[1,'#4b6178']]));
 g.restore();
 // Top cover and central loading slot.
 rr(58,17,282,27,11,grad(0,17,0,44,[[0,'#ffbdc8'],[.38,'#ed7797'],[1,'#a03658']]),'#9f4364');
 rr(167,17,66,13,5,grad(0,17,0,30,[[0,'#5e2948'],[1,'#b76580']]),'#ffbbc5');
 rr(56,271,280,7,3,grad(0,271,0,278,[[0,'#ffe6dc'],[1,'#e69a97']]));
 // Cream enamel nameplate, small hardware.
 rr(95,282,210,30,8,grad(0,282,0,312,[[0,'#fffbe8'],[.65,'#f6dbc1'],[1,'#cda08c']]),'#985b71');
 g.textAlign='center';g.font='700 15px system-ui';g.fillStyle='#8d3b59';g.fillText('CAPSULE GACHA',200,301);
 for(const x of [107,293]){ellipse(x,297,3,3,'#ac8a82');ellipse(x-1,296,1,1,'#fff')}
 // Recessed dispenser, foot and steel edge.
 rr(135,385,130,45,12,grad(0,385,0,430,[[0,'#ff9eae'],[.24,'#ac385c'],[1,'#74243f']]),'#ffb5c1');
 rr(146,393,108,31,9,grad(0,393,0,424,[[0,'#351a31'],[.7,'#592a42'],[1,'#ad5a72']]));
 rr(51,433,287,10,5,grad(0,433,0,443,[[0,'#f38ca2'],[1,'#84324f']]));
}
let shellCache=null;const spriteCache=new Map();
function cachedSurface(w,h,paint){
 try{const surface=document.createElement('canvas');surface.width=w*2;surface.height=h*2;const ctx=surface.getContext('2d');if(!ctx||ctx===g)return null;const previous=g;try{g=ctx;g.setTransform(2,0,0,2,0,0);paint()}finally{g=previous}return surface}catch(_){return null}
}
function staticMachine(){if(!shellCache)shellCache=cachedSurface(400,500,machine);if(shellCache)g.drawImage(shellCache,0,0,400,500);else machine()}
function chamberCap(b){cap(b.x,b.y,radius(b),b.color,b.a)}
function drawArtMachine(){
 g.save();
 // Silhouette clip suppresses stray alpha pixels outside the generated sprite.
 g.beginPath();g.moveTo(82,9);g.bezierCurveTo(63,11,58,30,58,68);
 g.bezierCurveTo(55,80,57,237,58,267);g.bezierCurveTo(58,301,50,375,43,426);
 g.bezierCurveTo(32,447,35,461,42,470);g.bezierCurveTo(45,480,347,480,359,470);
 g.bezierCurveTo(367,458,363,435,356,424);g.bezierCurveTo(349,374,341,302,340,267);
 g.bezierCurveTo(342,228,342,89,338,68);g.bezierCurveTo(338,28,321,10,296,9);
 g.closePath();g.clip();g.drawImage(art().machine,22,0,356,489);g.restore();
 // Match the original physics coordinates to the artwork without modifying collision geometry.
 g.save();g.beginPath();g.roundRect(77,70,246,193,17);g.clip();
 for(const b of balls){const proximity=clamp((b.y-207)/38);if(proximity>0)ellipse(xMap(b.x),yMap(250),radius(b)*.85,3,'rgba(54,49,41,'+(.24*proximity)+')')}
 for(const b of balls){g.save();g.translate(xMap(b.x),yMap(b.y));g.scale(.98,193/213);cap(0,0,radius(b),b.color,b.a);g.restore()}
 if(out&&phase==='route'){const p=smooth(age/times.route);cap(xMap(mix(out.x,200,p)),yMap(mix(out.y,280,p)),radius(out)*.95,out.color,out.a+3*p)}
 // Glare is over the dynamic sprites; the photographed chamber rim remains visible outside the clip.
 g.fillStyle='#ffffff12';g.beginPath();g.moveTo(79,79);g.lineTo(98,75);g.lineTo(86,258);g.lineTo(79,258);g.fill();
 g.restore();
 g.save();g.translate(198,318);g.rotate(angle);
 // Independently rotating polished metal handle, pivot at the real photo axle.
 rr(-3,-7,59,15,7,grad(0,-7,0,8,[[0,'#ffffff'],[.23,'#d1d0c7'],[.49,'#a3a39d'],[.75,'#dddcd4'],[1,'#666963']]),'#8d8d83');
 ellipse(0,0,12,12,grad(-12,-12,12,12,[[0,'#fff'],[.35,'#b6b6af'],[.53,'#f0eee5'],[1,'#696b67']]));
 g.restore();
 if(feed){const p=clamp(feed.age/.42),r=desiredRadius(),y=mix(-r-4,yMap(P.B.t+r),p*p);
  // The cap passes behind the opaque lid between slot and chamber.
  if(y<28||y>70){g.save();g.beginPath();if(y<28)g.rect(160,-30,80,58);else g.roundRect(77,70,246,193,17);g.clip();cap(mix(200,xMap(feed.launch.x),p*p),y,r*.94,feed.entry.color,p*1.2);g.restore()}
 }
}
function drawMachine(){
 if(art()){drawArtMachine();return}
 staticMachine();
 g.save();g.beginPath();g.roundRect(75,47,250,213,12);g.clip();
 // Floor contact shadow follows height, not the capsule center.
 for(const b of balls){const proximity=clamp((b.y-207)/38);if(proximity>0)ellipse(b.x,249,radius(b)*.82,2.8,'rgba(35,52,67,'+(.22*proximity)+')')}
 for(const b of balls)chamberCap(b);
 if(out&&phase==='route'){
  const p=smooth(age/times.route);
  cap(mix(out.x,200,p),mix(out.y,280,p),radius(out),out.color,out.a+3*p);
 }
 // Glass glare, subtle reflection strips and edge highlight.
 g.fillStyle='#ffffff33';g.beginPath();g.moveTo(84,51);g.lineTo(114,51);g.lineTo(88,255);g.lineTo(80,255);g.closePath();g.fill();
 g.fillStyle='#ffffff22';g.beginPath();g.moveTo(118,52);g.lineTo(126,52);g.lineTo(101,254);g.lineTo(97,254);g.closePath();g.fill();
 rr(312,55,5,190,2,'#ffffff49');g.restore();
 g.save();g.translate(200,348);
 ellipse(0,3,37,37,'#84304d');ellipse(0,0,34,34,grad(-34,-34,34,34,[[0,'#ffffff'],[.24,'#a0a5b5'],[.5,'#e0e3e9'],[1,'#676576']]));
 ellipse(0,0,28,28,grad(-28,0,28,0,[[0,'#9ea2ae'],[.55,'#f3f4f6'],[1,'#b0b3bd']]));
 for(let i=0;i<12;i++){g.save();g.rotate(i*Math.PI/6);rr(-1,-32,2,4,1,'#646371aa');g.restore()}
 g.rotate(angle);rr(-10,-27,20,54,7,grad(-10,0,10,0,[[0,'#5f626f'],[.36,'#efeff5'],[.62,'#c6c7d4'],[1,'#6a6c7e']]),'#626575');rr(-6,-22,3,44,1,'#ffffffb0');g.restore();
 if(feed){const p=clamp(feed.age/.42);cap(mix(200,feed.launch.x,p*p),mix(-desiredRadius(),P.B.t+desiredRadius(),p*p),desiredRadius(),feed.entry.color,p*1.2)}
}
function paper(p){
 if(p<=0)return;
 const fly=smooth(p/.53),unfold=smooth((p-.27)/.73),w=mix(42,282,unfold),h=mix(22,110,unfold),y=mix(286,245,fly)-Math.sin(fly*Math.PI)*27;
 g.save();g.translate(200,y);g.rotate(-.35*Math.sin(fly*Math.PI)*(1-unfold));
 ellipse(0,h*.5+6,w*.44,6,'#20172e25');
 rr(-w/2,-h/2,w,h,6,grad(-w/2,-h/2,w/2,h/2,[[0,'#fffdf4'],[.5,'#f8e9ce'],[.53,'#fffdf4'],[1,'#e6cdb2']]),'#e1c7a3');
 if(unfold>.32){g.strokeStyle='#b3998150';g.lineWidth=1;g.beginPath();g.moveTo(0,-h/2+3);g.lineTo(0,h/2-3);g.stroke()}
 if(unfold>.82){g.save();g.beginPath();g.roundRect(-w/2,-h/2,w,h,6);g.clip();g.textAlign='center';g.fillStyle='#56364a';g.font='700 12px "Hiragino Sans", "Noto Sans CJK JP", "Yu Gothic", sans-serif';g.fillText('抽選結果',0,-32);g.font='700 18px "Hiragino Sans", "Noto Sans CJK JP", "Yu Gothic", sans-serif';
 let chars=Array.from(out.text),lines=[];while(chars.length&&lines.length<3)lines.push(chars.splice(0,14).join(''));if(chars.length)lines[2]=lines[2].slice(0,-1)+'…';lines.forEach((line,i)=>g.fillText(line,0,-7+i*21));g.restore()}
 g.restore();
}
function dropPose(p){
 // First a gravity-driven fall, then two diminishing bounces with rolling.
 p=clamp(p);const r=out?radius(out):P.R;let y, x=200+Math.min(35,57-r)*smooth(p);
 const floor=Math.min(art()?476:465,496-r);
 if(p<.51)y=mix(art()?392:408,floor,(p/.51)**2);
 else if(p<.78)y=floor-14*Math.sin((p-.51)/.27*Math.PI);
 else y=floor-4*Math.sin((p-.78)/.22*Math.PI);
 return {x,y,a:(x-200)/r+Math.min(1,p/.51)*2.2};
}
function draw(){
 const d=c.width/400;g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,400,500);g.save();drawMachine();
 if(out){
  if(phase==='drop'){const pose=dropPose(age/times.drop);g.save();g.beginPath();g.rect(art()?136:146,art()?378:395,art()?128:108,art()?122:105);g.clip();ellipse(pose.x,Math.min(496,dropPose(1).y+radius(out)),radius(out)*.8,3,'#4a354b28');cap(pose.x,pose.y,radius(out)*.96,out.color,pose.a);g.restore()}
  if(phase==='zoom'||phase==='ready'||phase==='opening'||phase==='result'||phase==='return'){
   let z=phase==='zoom'?smooth(age/times.zoom):1,ret=phase==='return'?smooth(age/times.return):0;g.fillStyle='rgba(45,30,49,'+(.65*z*(1-ret))+')';g.fillRect(0,0,400,500);
   if(phase==='zoom'||phase==='ready')cap(mix(dropPose(1).x,200,z),mix(dropPose(1).y,245,z),mix(radius(out)*.96,67,z),out.color,dropPose(1).a*(1-z));
   else if(phase==='return')cap(mix(200,P.launch(out).x,ret),mix(245,art()?yMap(P.B.t+P.targetRadius(balls.length+1)):P.B.t+P.targetRadius(balls.length+1),ret),mix(67,P.targetRadius(balls.length+1),ret),out.color,ret*2);
   else{
    let t=phase==='result'?times.opening:age,sep=smooth((t-.22)/.63),reveal=smooth((t-.45)/1.13),wobble=t<.18?Math.sin(t*55)*.06:0;
    if(sep<.001)cap(200,245,67,out.color,wobble);else{
      const glow=g.createRadialGradient(200,245,0,200,245,128);glow.addColorStop(0,out.color+'cc');glow.addColorStop(1,out.color+'00');g.fillStyle=glow;g.fillRect(65,110,270,270);
      cap(200-14*sep,245-90*sep,67,out.color,-.48*sep,'top');cap(200+13*sep,245+82*sep,67,out.color,.28*sep,'bottom');
      const pt=clamp((t-1.0)/.95);if(pt>0)for(const p of particles){let r=p.v*pt;g.save();g.globalAlpha=1-.25*pt;g.translate(200+Math.cos(p.a)*r,235+Math.sin(p.a)*r+pt*pt*35);g.rotate(p.a+p.w*pt);g.fillStyle=p.col;g.fillRect(-2,-5,4,10);g.restore()}
      paper(reveal);
    }
   }
  }
  if(phase==='remove'){let p=smooth(age/times.remove);g.save();g.globalAlpha=1-p;cap(mix(out.x,200,p),mix(out.y,20,p),radius(out)*(1-.5*p),out.color,out.a+p*3);g.restore()}
 }
 g.restore();
}
function frame(t){if(!foreground()||globalThis.GachaShell?.isGameVisible?.()===false){last=0;acc=0;requestAnimationFrame(frame);return}let dt=last?Math.min(.08,(t-last)/1000):0;last=t;acc+=dt;while(acc>=P.DT){tick(P.DT);acc-=P.DT}globalThis.GachaOnline?.timeline?.();draw();requestAnimationFrame(frame)}
function open(resultText){if(!foreground())return false;S.unlock();if(phase==='ready'){if(typeof resultText==='string'){const value=resultText.trim();if(!value||value.length>60)return false;out.text=value}confetti();setPhase('opening');return true}else if(phase==='result'){next();return true}return false}
// Use a direct button action instead of depending on native form submission.
let composing=false;
const input=$('candidate');
function submitCandidate(){
 if(globalThis.GachaShell?.isHiddenShare?.())return false;
 S.unlock();
 if(composing)return false;
 const value=input.value.trim();
 if(!value){input.focus();return false}
 if(globalThis.GachaShell?.isOnline?.()){globalThis.GachaOnline?.submitSingle(value);return false}
 if(!enqueue(value,globalThis.GachaShell?.candidateId?.()??null))return false;
 input.value='';input.focus();return true;
}
$('add').onclick=submitCandidate;
input.oncompositionstart=()=>{composing=true};
input.oncompositionend=()=>{composing=false};
input.onkeydown=e=>{
 if(e.key!=='Enter'||e.isComposing||composing||e.keyCode===229)return;
 e.preventDefault();submitCandidate();
};
$('sample').onclick=()=>{if(globalThis.GachaShell?.isHiddenShare?.())return;S.unlock();['ラーメン','焼肉','寿司','カレー','パスタ'].forEach(text=>enqueue(text))};
$('mix').onclick=()=>{S.unlock();requestMix()};
$('spin').onclick=()=>{S.unlock();if(globalThis.GachaShell?.isOnline?.())globalThis.GachaOnline?.draw();else startSpin()};$('open').onclick=()=>globalThis.GachaShell?.isOnline?.()?globalThis.GachaOnline?.open():open();
function seek(kind,seconds){
 const phases=kind==='draw'?['spin','route','drop','zoom']:kind==='mix'?['mix']:['opening'];
 if(!phases.includes(phase)||!Number.isFinite(seconds))return;
 let target=Math.max(0,seconds);for(const name of phases){if(name===phase)break;target-=times[name]}
 while(phases.includes(phase)&&target>=times[phase]){target-=times[phase];finish()}
 if(phases.includes(phase)&&target-age>.045){age=Math.max(age,target-P.DT);tick(P.DT)}
}
function skip(){if(phase==='mix'||phase==='opening'||phase==='remove'||phase==='return')finish();else if(['spin','route','drop','zoom'].includes(phase)){while(['spin','route','drop','zoom'].includes(phase))finish()}}
$('skip').onclick=skip;
function reset(){balls=[];queue=[];feed=null;out=null;drag=null;manualDrive=0;angle=0;particles=[];serial=0;selectedId=null;$('result').textContent='';setPhase('idle')}
$('reset').onclick=()=>{if(!globalThis.GachaShell?.isHiddenShare?.())reset()};
function pos(e){const r=c.getBoundingClientRect();return [(e.clientX-r.left)*400/r.width,(e.clientY-r.top)*500/r.height]}
c.onpointerdown=e=>{if(!foreground())return;S.unlock();const [x,y]=pos(e);if(phase==='ready'&&Math.hypot(x-200,y-245)<100){if(globalThis.GachaShell?.isOnline?.())globalThis.GachaOnline?.open();else open();return}if(active()&&balls.length&&Math.hypot(x-200,y-artCrankY())<65){drag={a:Math.atan2(y-artCrankY(),x-200),sum:0,id:e.pointerId};c.setPointerCapture(e.pointerId)}};
c.onpointermove=e=>{if(!drag||drag.id!==e.pointerId)return;const [x,y]=pos(e);if(Math.hypot(x-200,y-artCrankY())<9)return;const a=Math.atan2(y-artCrankY(),x-200),d=Math.atan2(Math.sin(a-drag.a),Math.cos(a-drag.a));drag.a=a;drag.sum+=d;angle+=d;const notch=Math.floor(angle/(Math.PI/6));if(notch!==lastNotch){lastNotch=notch;cue('ratchet')}manualDrive=clamp(Math.abs(d)*7);if(Math.abs(drag.sum)>=Math.PI*1.5){drag=null;if(globalThis.GachaShell?.isOnline?.())globalThis.GachaOnline?.draw();else startSpin(true)}};
c.onpointerup=c.onpointercancel=c.onlostpointercapture=()=>drag=null;
$('gear').onclick=()=>{$('settings').open=!$('settings').open;if($('settings').open)$('settings').scrollIntoView?.({behavior:'smooth',block:'nearest'})};
const prefs=globalThis.GachaPreferences,initialPrefs=prefs?.get?.();
if(initialPrefs){$('sound').checked=initialPrefs.sound;$('haptics').checked=initialPrefs.haptics;$('volume').value=String(Math.round(initialPrefs.volume*100));S.setEnabled(initialPrefs.sound,false);S.setVolume?.(initialPrefs.volume);feedback.setEnabled(initialPrefs.haptics)}
$('sound').onchange=()=>{S.setEnabled($('sound').checked);prefs?.save({sound:$('sound').checked})};
$('volume').oninput=()=>{const volume=Number($('volume').value)/100;S.setVolume?.(volume);prefs?.save({volume})};
$('haptics').onchange=()=>{feedback.setEnabled($('haptics').checked);prefs?.save({haptics:$('haptics').checked})};
let motionActive=false,motionBusy=false;
$('enable-motion').onclick=async()=>{
 if(motionBusy)return;
 if(motionActive){feedback.disableMotion();motionActive=false;$('enable-motion').textContent='シェイクを有効にする';return}
 motionBusy=true;S.unlock();try{motionActive=await feedback.enableMotion();$('enable-motion').textContent=motionActive?'シェイクを無効にする':'シェイクを有効にする'}finally{motionBusy=false}
};
$('test-shake').onclick=()=>{S.unlock();feedback.tryShake()};
$('test-feedback').onclick=()=>{if(foreground()){S.unlock();cue('insert')}};
function stopGameFeedback(){feedback.disableMotion();motionActive=false;$('enable-motion').textContent='シェイクを有効にする';S.setForeground?.(false);S.setForeground?.(foreground());drag=null;manualDrive=0}
function onForeground(value){last=0;acc=0;drag=null;manualDrive=0;S.setForeground?.(value);feedback.setForeground?.(value)}
globalThis.GachaLifecycle?.subscribe(onForeground);
if(globalThis.GachaLifecycle)onForeground(globalThis.GachaLifecycle.isActive());
else globalThis.addEventListener?.('pagehide',()=>{feedback.disableMotion();motionActive=false;$('enable-motion').textContent='シェイクを有効にする'});
function seedVisual(n){
 if(!Number.isInteger(n)||n<0||n>30)return false;
 reset();const r=P.targetRadius(n),cols=Math.max(1,Math.floor((P.B.r-P.B.l)/(2*r)));
 for(let i=0;i<n;i++){
  const row=Math.floor(i/cols),col=i%cols,k=Math.min(cols,n-row*cols),entry={id:++serial,text:'カプセル',externalId:'visual:'+serial,color:palette[(serial-1)%5]};
  const b=P.create(entry,P.launch(entry),r);b.x=(P.B.l+P.B.r)/2+(col-(k-1)/2)*2*r;b.y=P.B.b-r-row*2*r;b.vx=b.vy=b.w=0;balls.push(b);
 }
 ui();emit('settled');return true;
}
// Integration API: caller owns network and result authority; visuals never
// choose a different winner when a valid external ID has been supplied.
globalThis.GachaEngine=Object.freeze({
 addCandidate:enqueue,addCandidates:enqueueBatch,
 removeCandidate:id=>{const b=balls.find(b=>typeof id==='string'?b.externalId===id:b.id===id);if(!b||!active())return false;remove(b.id);return true},
 mix:startMix,seek,startDraw:options=>startSpin(false,options||{}),
 open,next,skip,reset,seedVisual,stopGameFeedback,getState:snapshot,
 subscribe:fn=>{if(typeof fn!=='function')return ()=>{};listeners.add(fn);return ()=>listeners.delete(fn)}
});
ui();requestAnimationFrame(frame);
