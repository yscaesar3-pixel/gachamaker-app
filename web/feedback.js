/* Optional device feedback. Explicit permission gesture and local-only sensor use. */
(function(root){
'use strict';
function createFeedback({now=()=>Date.now(),onShake=()=>false,onStatus=()=>{}}={}){
 let enabled=true,motionOn=false,foreground=true,epoch=0,lastImpact=-Infinity,lastShake=-Infinity,lastHit=-Infinity,gravity=null;
 const cooldown=1900,patterns={insert:['LIGHT',18],ratchet:['LIGHT',9],land:['MEDIUM',25],open:['MEDIUM',23],reveal:['LIGHT',15]};
 function pulse(kind){
  if(!enabled||!foreground||!patterns[kind])return false;
  const t=now();if(t-lastImpact<(kind==='ratchet'?100:65))return false;
  const [style,duration]=patterns[kind],native=root.Capacitor?.Plugins?.Haptics;
  try{
   if(native&&typeof native.impact==='function'){lastImpact=t;Promise.resolve(native.impact({style})).catch(()=>{});return true}
   if(typeof root.navigator?.vibrate==='function'){lastImpact=t;return !!root.navigator.vibrate(duration)}
  }catch(_){}
  return false;
 }
 function setEnabled(v){enabled=!!v;if(!enabled)try{root.navigator?.vibrate?.(0)}catch(_){}}
 function tryShake(){
  if(!foreground)return false;const t=now();if(t-lastShake<cooldown)return false;
  if(onShake()){lastShake=t;return true}return false;
 }
 function motion(e){
  if(!motionOn||!foreground)return;
  const a=e.acceleration,ag=e.accelerationIncludingGravity;let x,y,z;
  if(a&&[a.x,a.y,a.z].every(Number.isFinite)){({x,y,z}=a);}
  else if(ag&&[ag.x,ag.y,ag.z].every(Number.isFinite)){
   if(!gravity){gravity=[ag.x,ag.y,ag.z];return}
   const v=[ag.x,ag.y,ag.z];[x,y,z]=v.map((n,i)=>n-gravity[i]);gravity=gravity.map((n,i)=>.85*n+.15*v[i]);
  }else return;
  if(Math.hypot(x,y,z)<15)return;
  const t=now();if(t-lastHit>=70&&t-lastHit<=480){lastHit=-Infinity;tryShake()}else if(t-lastHit>=70)lastHit=t;
 }
 function disableMotion(){epoch++;motionOn=false;gravity=null;lastHit=-Infinity;root.removeEventListener?.('devicemotion',motion);onStatus('シェイクOFF')}
 async function enableMotion(){
  if(!foreground)return false;
  if(motionOn)return true;
  const ticket=++epoch;
  if(!root.DeviceMotionEvent||typeof root.addEventListener!=='function'){onStatus('この環境ではセンサーを利用できません');return false}
  try{
   if(typeof root.DeviceMotionEvent.requestPermission==='function'){
    const result=await root.DeviceMotionEvent.requestPermission();
    if(ticket!==epoch)return false;
    if(result!=='granted'){onStatus('センサーの使用が許可されていません');return false}
   }
   if(ticket!==epoch)return false;
   motionOn=true;gravity=null;lastHit=-Infinity;root.addEventListener('devicemotion',motion);onStatus('シェイクON（端末対応時）');return true;
  }catch(_){if(ticket===epoch)onStatus('センサーを有効にできません');return false}
 }
 function setForeground(active){
  active=!!active;if(active===foreground)return;foreground=active;epoch++;gravity=null;lastHit=-Infinity;
  if(!active){root.removeEventListener?.('devicemotion',motion);try{root.navigator?.vibrate?.(0)}catch(_){}if(motionOn)onStatus('シェイク一時停止')}
  else if(motionOn){root.addEventListener?.('devicemotion',motion);onStatus('シェイクON（端末対応時）')}
 }
 return {pulse,setEnabled,enableMotion,disableMotion,tryShake,setForeground};
}
if(typeof module!=='undefined')module.exports={createFeedback};else root.createGachaFeedback=createFeedback;
})(globalThis);
