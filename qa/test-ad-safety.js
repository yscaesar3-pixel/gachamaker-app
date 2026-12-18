'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8'),scripts=[...html.matchAll(/<script src="([^"]+)"/g)].map(m=>m[1]);
assert.ok(scripts.length>0);
for(const name of scripts){
 const s=fs.readFileSync(path.join(__dirname,name),'utf8');
 assert.doesNotMatch(s,/ca-app-pub-\d+|\.AdMob\b|showBanner\s*\(|requestTrackingAuthorization\s*\(|prepareRewardVideoAd\s*\(|showInterstitial\s*\(/i,name+' must remain ad-free');
}
const ctx={};vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.join(__dirname,'network-config.js'),'utf8'),ctx);
assert.equal(ctx.GachaNetworkConfig.enabled,false);assert.equal(ctx.GachaNetworkConfig.anonKey,'');
assert.doesNotMatch(html,/ca-app-pub-\d+|googleadservices|googlesyndication|doubleclick/i);
console.log('PASS: no ad unit IDs, AdMob load/display/ATT calls or ad network resource in runtime; default network config disabled');
