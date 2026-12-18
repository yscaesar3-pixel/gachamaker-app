/* Midpoint server clock estimation; low-latency samples dominate. */
(function(root){
'use strict';
function createClock(local=()=>Date.now()){
 let offset=0,samples=[];
 return {sample(server,sent,received){if(!Number.isFinite(server)||!Number.isFinite(sent)||!Number.isFinite(received)||received<sent)return;const rtt=received-sent;if(rtt>5000)return;samples.push({rtt,offset:server-(sent+received)/2});if(samples.length>8)samples.shift();offset=samples.reduce((a,b)=>b.rtt<=a.rtt?b:a).offset},now:()=>local()+offset,reset(){offset=0;samples=[]}};
}
const api={createClock};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.GachaClock=api;
})(globalThis);
