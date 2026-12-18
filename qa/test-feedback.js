'use strict';
const assert=require('node:assert/strict');
const {createFeedback}=require('./feedback');
let t=0,count=0,events=[],sensor=null,nativeCalls=[],allow=true;
global.DeviceMotionEvent={requestPermission:async()=>allow?'granted':'denied'};
global.addEventListener=(n,fn)=>{if(n==='devicemotion')sensor=fn};
global.removeEventListener=(n,fn)=>{if(sensor===fn)sensor=null};
global.Capacitor={Plugins:{Haptics:{impact:async x=>nativeCalls.push(x.style)}}};
const f=createFeedback({now:()=>t,onShake:()=>{count++;return true},onStatus:s=>events.push(s)});
(async()=>{
 assert.equal(f.pulse('insert'),true);assert.deepEqual(nativeCalls,['LIGHT']);assert.equal(f.pulse('ratchet'),false);
 t=120;assert.equal(f.pulse('land'),true);assert.deepEqual(nativeCalls,['LIGHT','MEDIUM']);
 f.setEnabled(false);t=500;assert.equal(f.pulse('open'),false);f.setEnabled(true);assert.equal(f.pulse('open'),true);
 assert.equal(await f.enableMotion(),true);
 const fire=(x,y,z)=>sensor({acceleration:{x,y,z}});
 t=1000;fire(3,1,2);assert.equal(count,0);t=1100;fire(18,0,0);assert.equal(count,0);t=1250;fire(-18,0,0);assert.equal(count,1);
 t=1350;fire(20,0,0);t=1500;fire(-20,0,0);assert.equal(count,1);
 t=3400;fire(20,0,0);t=3550;fire(-20,0,0);assert.equal(count,2);
 f.setForeground(false);assert.equal(sensor,null);assert.equal(f.pulse('open'),false);assert.equal(f.tryShake(),false);f.setForeground(true);assert.equal(typeof sensor,'function');f.disableMotion();assert.equal(sensor,null);
 allow=false;assert.equal(await f.enableMotion(),false);assert.equal(sensor,null);
 // Simulate permission request pending then explicitly disable.
 let resolve;global.DeviceMotionEvent.requestPermission=()=>new Promise(r=>{resolve=r});
 const pending=f.enableMotion();f.disableMotion();resolve('granted');assert.equal(await pending,false);assert.equal(sensor,null);
 console.log('PASS: native haptic dispatch, throttle, mute, motion permission, low acceleration rejection, repeated-shake cooldown, cancel pending permission');
})().catch(e=>{console.error(e);process.exitCode=1});
