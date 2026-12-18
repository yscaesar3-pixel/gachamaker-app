'use strict';
const assert=require('node:assert/strict'),{createLifecycle}=require('./lifecycle'),{createPreferences}=require('./preferences'),{createSync}=require('./room-sync');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function surface(){const events=new Map();return {events,addEventListener:(n,f)=>events.set(n,f),removeEventListener:n=>events.delete(n),fire:n=>events.get(n)?.()}}
(async()=>{
 const doc={...surface(),hidden:false},win=surface();let native,removed=false;
 const life=createLifecycle({doc,win,app:{addListener(_n,fn){native=fn;return Promise.resolve({remove(){removed=true}})},getState:async()=>({isActive:true})}});
 const changes=[];life.subscribe(v=>changes.push(v));
 doc.hidden=true;doc.fire('visibilitychange');native({isActive:false});win.fire('pagehide');assert.deepEqual(changes,[false]);
 doc.hidden=false;doc.fire('visibilitychange');win.fire('pageshow');assert.equal(life.isActive(),false);native({isActive:true});assert.deepEqual(changes,[false,true]);
 await Promise.resolve();life.dispose();assert.equal(removed,true);
 const db=new Map(),storage={getItem:k=>db.get(k)||null,setItem:(k,v)=>db.set(k,v)};
 const p=createPreferences(storage);assert.deepEqual(p.get(),{sound:true,haptics:true,volume:.75});p.save({sound:false,volume:2,haptics:false});
 assert.deepEqual(createPreferences(storage).get(),{sound:false,haptics:false,volume:1});
 assert.equal(createPreferences({getItem(){throw 0},setItem(){throw 0}}).save({volume:.2}),false);
 let requests=[],applied=[];
 const sync=createSync({delay:2,read:()=>new Promise(r=>requests.push(r)),apply:x=>applied.push(x)});
 sync.start('room');sync.setPaused(true);sync.invalidate();sync.setPaused(false);requests[0]('before background');await sleep(10);
 assert.deepEqual(applied,[]);assert.equal(requests.length,2);requests[1]('fresh');await sleep(10);assert.deepEqual(applied,['fresh']);sync.stop();
 console.log('PASS: deduplicated browser/native background transitions, safe re-entry, preferences persistence/fallback, stale pre-background snapshot discarded');
})().catch(e=>{console.error(e);process.exitCode=1});
