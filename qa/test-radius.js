'use strict';
const assert=require('node:assert/strict');
const P=require('./physics');
function simulate(P,n,seed,legacy=false){
 let rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32};
 const a=[];
 for(let i=1;i<=n;i++){a.push(P.create({id:i},undefined,P.targetRadius(i)));for(let k=0;k<51;k++){P.resize(a,P.targetRadius(i),P.DT);P.step(a,P.DT)}}
 for(let k=0;k<240;k++)P.step(a,P.DT);
 let pulse=0,totalX=0,totalY=0,top=0,topIds=new Set(),maxOverlap=0;
 for(let k=0;k<276;k++){
  const age=(k+1)*P.DT,drive=legacy?Math.sin(Math.PI*Math.min(1,age/2.3))*.95:age<2.08?1:.45;
  if(!legacy){pulse-=P.DT;if(pulse<=0){P.agitate(a,drive,rnd);pulse=.16+rnd()*.07}}
  const previous=a.map(b=>[b.x,b.y]);P.step(a,P.DT,drive,age*7);
  for(let i=0;i<a.length;i++){const b=a[i];totalX+=Math.abs(b.x-previous[i][0]);totalY+=Math.abs(b.y-previous[i][1]);if(b.y<153.5){top++;topIds.add(b.id)}
   assert.ok([b.x,b.y,b.vx,b.vy,b.w,b.a].every(Number.isFinite));
   assert.ok(b.x>=P.B.l+P.radius(b)-1e-6&&b.x<=P.B.r-P.radius(b)+1e-6&&b.y>=P.B.t+P.radius(b)-1e-6&&b.y<=P.B.b-P.radius(b)+1e-6);
  }
 }
 for(let k=0;k<720;k++)P.step(a,P.DT);
 for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++)maxOverlap=Math.max(maxOverlap,P.radius(a[i])+P.radius(a[j])-Math.hypot(a[i].x-a[j].x,a[i].y-a[j].y));
 assert.ok(maxOverlap<2.5);
 return {horizontal:totalX/n,vertical:totalY/n,topFraction:top/(n*276),topReach:topIds.size/n};
}
module.exports=simulate;
if(require.main===module){
 for(const n of [5,10,20,30]){
  let totals={horizontal:0,vertical:0,topFraction:0,topReach:0};
  for(let s=1;s<=10;s++){const v=simulate(P,n,s);for(let k in totals)totals[k]+=v[k]/10;}
  assert.ok(totals.horizontal>100&&totals.vertical>200&&totals.topReach>.5);
  console.log(n,totals);
 }
}
if(require.main===module){
 const a=[];for(let i=1;i<=30;i++){a.push(P.create({id:i},undefined,P.targetRadius(i)));for(let k=0;k<51;k++){P.resize(a,P.targetRadius(i),P.DT);P.step(a,P.DT)}}
 for(let k=0;k<240;k++)P.step(a,P.DT);a.splice(5);
 for(let k=0;k<600;k++){P.resize(a,P.targetRadius(5),P.DT);P.step(a,P.DT)}
 for(const b of a){assert.equal(b.r,32);assert.ok(b.x>=P.B.l+b.r&&b.x<=P.B.r-b.r&&b.y>=P.B.t+b.r&&b.y<=P.B.b-b.r)}
 for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++)assert.ok(a[i].r+a[j].r-Math.hypot(a[i].x-a[j].x,a[i].y-a[j].y)<2.5);
 console.log('resize after removal: pass');
}
