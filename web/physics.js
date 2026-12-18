/* Fixed-step 2D sphere physics. No drawing, network or draw selection. */
(function(root){
'use strict';
const R=15, B={l:75,r:325,t:47,b:260}, DT=1/120;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const radius=b=>Number.isFinite(b.r)?b.r:R;
function targetRadius(n){return n<=5?32:n<=8?29:n<=12?25:n<=16?22:n<=22?19:17}
function resize(balls,target,dt){
  for(let i=0;i<balls.length;i++){
    const b=balls[i],old=radius(b),r=old+clamp(target-old,-48*dt,48*dt);
    // A growing row on a flat floor can otherwise lock in perfect horizontal symmetry.
    if(r>old&&i%2===0&&b.y>=B.b-old-1&&balls.some(c=>c!==b&&Math.abs(c.y-b.y)<2&&Math.abs(c.x-b.x)<r+radius(c)+1)){
      b.vy=Math.min(b.vy,-140);
    }
    b.r=r;constrain(b);
  }
}
function constrain(b) {
  const R=radius(b);
  if(b.x<B.l+R){b.x=B.l+R;if(b.vx<0)b.vx*=-.46}
  if(b.x>B.r-R){b.x=B.r-R;if(b.vx>0)b.vx*=-.46}
  if(b.y<B.t+R){b.y=B.t+R;if(b.vy<0)b.vy*=-.35}
  if(b.y>B.b-R){b.y=B.b-R;if(b.vy>0)b.vy=b.vy>35?-b.vy*.31:0;}
}
function step(balls,dt,drive=0,theta=0){
  for(const b of balls){
    const R=radius(b);
    b.vy+=920*dt;
    // Subtle lateral carrier motion: the main agitation is driven by
    // intermittent mechanical kicks, rather than uniform vertical lift.
    if(drive>0) {
      b.vx+=Math.cos(theta+(b.x-200)*.018)*150*drive*dt;
    }
    b.vx=clamp(b.vx*Math.exp(-.6*dt),-460,460);
    b.vy=clamp(b.vy,-520,700);
    b.x+=b.vx*dt;b.y+=b.vy*dt;
    b.w+=(b.vx/R-b.w)*Math.min(1,dt*(drive>0?2:5));
    b.w*=Math.exp(-1.4*dt);b.a+=b.w*dt;
    if(b.y>=B.b-R){b.vx*=Math.exp(-6*dt);if(Math.abs(b.vx)<.8)b.vx=0;}
    constrain(b);
  }
  for(let k=0;k<12;k++){
    for(let i=0;i<balls.length;i++)for(let j=i+1;j<balls.length;j++){
      const a=balls[i],b=balls[j],dx=b.x-a.x,dy=b.y-a.y,d2=dx*dx+dy*dy;
      const diameter=radius(a)+radius(b);
      if(d2>=diameter*diameter)continue;
      const d=Math.sqrt(d2),nx=d>1e-6?dx/d:1,ny=d>1e-6?dy/d:0;
      const o=Math.max(0,diameter-d-.035)*.5;
      a.x-=nx*o;a.y-=ny*o;b.x+=nx*o;b.y+=ny*o;
      const rvx=b.vx-a.vx,rvy=b.vy-a.vy,v=rvx*nx+rvy*ny;
      if(v<0){
        const jn=-(1+(v<-45?.36:0))*v*.5;
        const tx=-ny,ty=nx,jt=clamp(-(rvx*tx+rvy*ty)*.5,-jn*.15,jn*.15);
        a.vx-=jn*nx+jt*tx;a.vy-=jn*ny+jt*ty;b.vx+=jn*nx+jt*tx;b.vy+=jn*ny+jt*ty;
      }
    }
    for(const b of balls)constrain(b);
  }
}
// Each entry leaves the central chute with a small alternating offset and
// lateral velocity. This breaks the mathematically perfect vertical stack.
function launch(entry){
  const i=Math.max(0,(Number(entry.id)||1)-1)%8;
  const sign=i%2===0?-1:1, strength=[1,.94,.72,.78,1.1,1,.62,.66][i];
  return {x:200+sign*(8+4*strength),vx:sign*170*strength};
}
function create(entry,initial=launch(entry),r=R){return {...entry,r,x:initial.x,y:B.t+r,vx:initial.vx,vy:75,a:0,w:initial.vx/r*.35}}
// V1-inspired agitation: irregular, bounded impulses lift and scatter
// individual capsules. The collision solver remains the V2.1 solver.
function agitate(balls,strength=1,random=Math.random) {
  if(strength<=0)return;
  for(const b of balls){
    if(balls.length>1&&random()<.16)continue;
    const sign=random()<.5?-1:1;
    const nearTop=clamp((b.y-(B.t+radius(b)))/75,0,1);
    const lift=(250+random()*185)*strength*nearTop;
    b.vx=clamp(b.vx*.55+sign*(135+random()*175)*strength,-460,460);
    b.vy=clamp(b.vy-lift,-520,700);
    b.w=clamp(b.w+(random()-.5)*18*strength,-24,24);
  }
}
const api={R,B,DT,step,create,launch,agitate,radius,targetRadius,resize};
if(typeof module!=='undefined')module.exports=api;else root.GachaPhysics=api;
})(globalThis);
