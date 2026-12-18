/* Original synthesized sound effects; no external audio or network. */
(function(root){
'use strict';
function createAudio(){
 let ctx=null,master=null,enabled=true,volume=.75,noise=null,last=Object.create(null),foreground=true;
 function unlock(){
  if(!enabled||!foreground)return;
  try{
   if(!ctx){const AC=root.AudioContext||root.webkitAudioContext;if(!AC)return;ctx=new AC();master=ctx.createGain();master.gain.value=.32*volume;if(typeof ctx.createDynamicsCompressor==='function'){const limiter=ctx.createDynamicsCompressor();limiter.threshold.value=-16;limiter.ratio.value=5;limiter.knee.value=12;master.connect(limiter);limiter.connect(ctx.destination)}else master.connect(ctx.destination);
    noise=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.22),ctx.sampleRate);const a=noise.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;}
   if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  }catch(_){/* audio is optional; never interfere with the draw */}
 }
 function tone(t,f,end,d,v,type='sine'){
  const o=ctx.createOscillator(),a=ctx.createGain();o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,end),t+d);
  a.gain.setValueAtTime(.0001,t);a.gain.exponentialRampToValueAtTime(Math.max(.001,v),t+.006);a.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(a);a.connect(master);o.start(t);o.stop(t+d+.02);
 }
 function click(t,d,v,f){
  const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),a=ctx.createGain();src.buffer=noise;filter.type='bandpass';filter.frequency.value=f;filter.Q.value=.75;
  a.gain.setValueAtTime(v,t);a.gain.exponentialRampToValueAtTime(.0001,t+d);src.connect(filter);filter.connect(a);a.connect(master);src.start(t);src.stop(t+d);
 }
 function play(kind,power=1){
  if(!enabled||!foreground||!ctx||ctx.state!=='running')return;
  try{
   const now=ctx.currentTime,limit={impact:.105,ratchet:.085,mix:.15}[kind]||.025;
   if(last[kind]!==undefined&&now-last[kind]<limit)return;last[kind]=now;
   const v=Math.min(1,Math.max(.2,power));
   if(kind==='insert'){click(now,.065,.32,1700);tone(now,480,265,.11,.24)}
   else if(kind==='impact'){click(now,.045,.18*v,1700);tone(now,300,145,.065,.13*v)}
   else if(kind==='mix'){click(now,.09,.13*v,2300)}
   else if(kind==='ratchet'){click(now,.028,.22,2900);tone(now,820,440,.045,.15,'triangle')}
   else if(kind==='drop'){tone(now,390,115,.18,.29,'triangle');click(now+.11,.08,.28,1200)}
   else if(kind==='land'){click(now,.075,.3,900);tone(now,230,95,.13,.22)}
   else if(kind==='open'){click(now,.105,.25,2000);tone(now,660,1050,.15,.18,'triangle')}
   else if(kind==='reveal'){[523,659,784,1047].forEach((f,i)=>tone(now+i*.075,f,f*.99,.27,.14,'sine'))}
  }catch(_){}
 }
 function applyVolume(){if(master&&ctx)master.gain.setValueAtTime(enabled?.32*volume:0,ctx.currentTime)}
 function setEnabled(value,gesture=true){enabled=!!value;applyVolume();if(enabled&&gesture)unlock()}
 function setForeground(active){
  if(foreground===!!active)return;foreground=!!active;
  if(!foreground&&ctx){
   // Close rather than suspend: queued sounds must not play after returning.
   const old=ctx;try{master?.gain.setValueAtTime(0,old.currentTime)}catch(_){}
   ctx=null;master=null;noise=null;last=Object.create(null);
   try{Promise.resolve(old.close?.()).catch(()=>{})}catch(_){}
  }
 }
 function setVolume(value){if(Number.isFinite(value)){volume=Math.min(1,Math.max(0,value));applyVolume()}}
 return {unlock,play,setEnabled,setVolume,setForeground};
}
if(typeof module!=='undefined')module.exports={createAudio};else root.GachaSound=createAudio();
})(globalThis);
