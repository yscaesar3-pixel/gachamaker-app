'use strict';
const assert=require('node:assert/strict'),P=require('./physics');
let worst=0,maxOverlap=0,seed=20261216;
const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32};
for(let trial=0;trial<20;trial++){
 const balls=[];
 for(let i=0;i<30;i++){const b=P.create({id:i});b.x+=rand()*28-14;b.vx=rand()*70-35;balls.push(b);for(let k=0;k<50;k++)P.step(balls,P.DT)}
 for(let k=0;k<360;k++)P.step(balls,P.DT,.9,k*P.DT*7+trial*.71);
 for(let k=0;k<720;k++)P.step(balls,P.DT);
 for(const b of balls){assert.ok([b.x,b.y,b.vx,b.vy,b.a,b.w].every(Number.isFinite));assert.ok(b.x>=P.B.l+P.R-1e-6&&b.x<=P.B.r-P.R+1e-6);assert.ok(b.y>=P.B.t+P.R-1e-6&&b.y<=P.B.b-P.R+1e-6);worst=Math.max(worst,Math.hypot(b.vx,b.vy))}
 for(let i=0;i<balls.length;i++)for(let j=i+1;j<balls.length;j++)maxOverlap=Math.max(maxOverlap,2*P.R-Math.hypot(balls[i].x-balls[j].x,balls[i].y-balls[j].y))
}
console.log({trials:20,capsules:30,maxRestSpeed:worst,maxRestOverlap:maxOverlap});
assert.ok(maxOverlap<2.5);assert.ok(worst<45);

// Actual sample feed sequence, without artificial perturbation or stirring.
for(const n of [5,10,30]){
 const a=[];
 for(let i=1;i<=n;i++){a.push(P.create({id:i}));for(let k=0;k<51;k++)P.step(a,P.DT)}
 for(let k=0;k<720;k++)P.step(a,P.DT);
 const spread=Math.max(...a.map(b=>b.x))-Math.min(...a.map(b=>b.x));
 const floor=a.filter(b=>b.y>240).length;
 assert.ok(spread>150);assert.ok(floor>=Math.min(n,7));
 console.log({actualFeed:n,spread:spread.toFixed(2),floor});
}
