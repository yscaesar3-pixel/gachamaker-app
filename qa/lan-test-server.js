/* Private-network, in-memory mock Edge API for multi-device QA only.
   No Supabase, AdMob, database, telemetry, or external requests. */
'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),os=require('node:os');
const FILES=new Set(['index.html','ui.css','vendor/supabase.js','lifecycle.js','preferences.js','physics.js','audio.js','feedback.js','art.js','engine.js','store.js','room-sync.js','clock-sync.js','ui.js','online-ui.js','assets/machine.webp','assets/capsules.webp','assets/hero.webp']);
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webp':'image/webp'};
const privateHost=h=>h==='localhost'||h==='127.0.0.1'||/^10\.(?:\d{1,3}\.){2}\d{1,3}$/.test(h)||/^192\.168\.\d{1,3}\.\d{1,3}$/.test(h)||/^172\.(?:1[6-9]|2[0-9]|3[01])\.\d{1,3}\.\d{1,3}$/.test(h);
const normalized=s=>s.normalize('NFKC').trim().toLowerCase();
const fail=(code,message,status=400)=>{throw {code,message,status}};
function clean(v,n){return typeof v==='string'&&!/[\r\n]/.test(v)&&v.trim()&&Array.from(v.trim()).length<=n?v.trim():null}
function createServer({now=()=>Date.now(),pick=n=>crypto.randomInt(n)}={}){
 const rooms=new Map(),tokens=new Map();
 const code=()=>Array.from({length:6},()=> '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'[crypto.randomInt(32)]).join('');
 function prune(){const t=now();for(const [id,r] of rooms)if(t-r.touched>8*3600000){rooms.delete(id);for(const p of r.members)tokens.delete(p.token)}}
 function roomSummary(r){return {roomId:r.id,shareCode:r.code,name:r.name,status:r.status,candidateCount:r.candidates.length,drawCount:r.drawCount,showCandidates:r.showCandidates,showSubmitter:r.showSubmitter,maxCandidatesPerPerson:r.limit,openMode:r.openMode}}
 function members(r){return r.members.filter(p=>!p.left).map(p=>({participantId:p.id,nickname:p.name,isHost:p.host,online:now()-p.seen<45000}))}
 function member(r,name,host){const p={id:crypto.randomUUID(),token:crypto.randomBytes(32).toString('base64url'),name,host,seen:now(),left:false,opened:false,ready:false};r.members.push(p);tokens.set(p.token,{r,p});return p}
 function settleTogether(r){const d=r.draw;if(r.status==='awaiting_open'&&r.openMode==='all_together'&&d&&(d.targetIds.every(id=>r.members.find(p=>p.id===id)?.ready||r.members.find(p=>p.id===id)?.left)||now()>=d.started+14900)){r.status='showing_result';d.revealAt=now()+1000}}
 function result(r){const w=r.draw.winner;return {candidateText:w.text,submitterNickname:r.showSubmitter?r.members.find(p=>p.id===w.pid)?.name??null:null}}
 function snapshot(r,p){
  settleTogether(r);
  if(p.left||r.status==='finished')return {membershipStatus:p.left?'kicked':'room_finished',room:roomSummary(r)};
  const d=r.status==='accepting'?null:r.draw,visible=r.showCandidates?r.candidates:r.candidates.filter(c=>c.pid===p.id);
  return {membershipStatus:'active',serverNow:now(),shake:r.shake??null,room:roomSummary(r),participants:members(r),yourParticipantId:p.id,candidates:visible.map(c=>({candidateId:c.id,text:c.text,isMine:c.pid===p.id,submitterNickname:r.showSubmitter||c.pid===p.id?r.members.find(m=>m.id===c.pid)?.name??null:null})),currentDraw:d?{drawNumber:d.number,visualCapsuleCount:d.visualCapsuleCount,visualColorIndex:d.visualColorIndex,startedAt:new Date(d.started).toISOString(),awaitingOpenStartedAt:new Date(d.started+4900).toISOString(),revealAt:d.revealAt?new Date(d.revealAt).toISOString():null,openMode:r.openMode,roomStatus:r.status,revealed:(r.openMode==='all_together'?r.status==='showing_result':p.opened)?result(r):null}:null};
 }
 function dispatch(name,body,token){
  prune();
  if(name==='create-room'){
   const n=clean(body.hostNickname,15);if(!n)fail('invalid_nickname','名前を確認してください。');
   if(rooms.size>=25)fail('room_limit','テストルームの上限です。PCのテストサーバーを再起動してください。',409);
   let c;do{c=code()}while([...rooms.values()].some(r=>r.code===c));
   const r={id:crypto.randomUUID(),code:c,name:'LANテスト',status:'accepting',showCandidates:body.showCandidates!==false,showSubmitter:body.showSubmitter===true,limit:[1,2,3,5,10].includes(body.maxCandidatesPerPerson)?body.maxCandidatesPerPerson:null,openMode:body.openMode==='all_together'?'all_together':'own_pace',drawCount:0,draw:null,candidates:[],members:[],touched:now()};rooms.set(r.id,r);
   const p=member(r,n,true);return {participantToken:p.token,room:roomSummary(r),yourParticipantId:p.id}
  }
  if(name==='join-room'){
   const n=clean(body.nickname,15),c=clean(body.shareCode,6)?.toUpperCase();if(!n||!c)fail('invalid_join','名前と共有コードを確認してください。');
   const r=[...rooms.values()].find(r=>r.code===c&&r.status!=='finished');if(!r)fail('room_not_found','ルームが見つかりません。',404);
   if(r.members.filter(p=>!p.left).length>=20||r.members.length>=100)fail('room_full','参加上限です。',409);
   const p=member(r,n,false);r.touched=now();return {participantToken:p.token,room:roomSummary(r),yourParticipantId:p.id}
  }
  const auth=typeof token==='string'&&tokens.get(token);if(!auth)fail('unauthorized','認証が無効です。',401);
  const {r,p}=auth;if(p.left&&name!=='resume-session'&&name!=='leave-room')fail('not_a_member','退出済みです。',403);
  if(name==='resume-session'){if(!p.left)p.seen=now();r.touched=now();return snapshot(r,p)}
  if(name==='leave-room'){p.left=true;r.touched=now();return {ok:true}}
  if(r.status==='finished')fail('room_finished','ルームは終了しています。',409);
  p.seen=now();r.touched=now();settleTogether(r);
  if(['add-candidate','add-candidates-v2'].includes(name)){
   if(r.status!=='accepting')fail('acceptance_closed','候補受付は終了しました。',409);
   const items=name==='add-candidate'?[body.text]:body.texts;
   if(!Array.isArray(items)||!items.length||items.length>30||items.some(t=>!clean(t,30)))fail('invalid_candidate','候補は1〜30文字です。');
   const texts=items.map(t=>clean(t,30)),keys=texts.map(normalized),own=r.candidates.filter(c=>c.pid===p.id);
   if(new Set(keys).size!==keys.length||keys.some(k=>own.some(c=>c.key===k)))fail('duplicate_candidate','同じ候補があります。',409);
   if(r.candidates.length+texts.length>200||r.limit!==null&&own.length+texts.length>r.limit)fail('candidate_limit','候補の上限を超えます。',409);
   const added=texts.map((text,i)=>({id:crypto.randomUUID(),pid:p.id,text,key:keys[i]}));r.candidates.push(...added);
   const response=added.map(c=>({candidateId:c.id,text:c.text}));return name==='add-candidate'?response[0]:{candidates:response}
  }
  if(name==='delete-candidate'){
   if(r.status!=='accepting')fail('acceptance_closed','候補受付は終了しました。',409);
   const i=r.candidates.findIndex(c=>c.id===body.candidateId);if(i<0)fail('candidate_not_found','候補が見つかりません。',404);
   if(r.candidates[i].pid!==p.id&&!(p.host&&r.showCandidates))fail('forbidden','削除権限がありません。',403);
   r.candidates.splice(i,1);return {ok:true}
  }
  if(name==='shake-room'){
   if(r.status!=='accepting'||!r.candidates.length)fail('invalid_state','候補受付中にシェイクできます。',409);
   if(!r.shake||now()>=Date.parse(r.shake.startsAt)+2300){r.shake={sequence:r.shakeSequence=(r.shakeSequence??0)+1,startsAt:new Date(now()+450).toISOString()}}
   return {shake:r.shake};
  }
  if(name==='start-draw'){
   if(!p.host)fail('forbidden','ホストのみ開始できます。',403);if(r.status!=='accepting'||r.candidates.length<2)fail('invalid_state','抽選には2候補以上必要です。',409);
   r.members.forEach(m=>{m.opened=false;m.ready=false});
   r.draw={number:++r.drawCount,started:now()+1100,visualCapsuleCount:Math.min(30,r.candidates.length),visualColorIndex:crypto.randomInt(Math.min(5,r.candidates.length)),winner:r.candidates[pick(r.candidates.length)],targetIds:r.members.filter(m=>!m.left&&now()-m.seen<45000).map(m=>m.id)};r.status='awaiting_open';
   return {drawNumber:r.drawCount,visualCapsuleCount:r.draw.visualCapsuleCount,visualColorIndex:r.draw.visualColorIndex,startedAt:new Date(r.draw.started).toISOString(),animationDurationMs:4900,openMode:r.openMode}
  }
  if(name==='open-capsule'||name==='mark-ready'){
   if(!r.draw||!['awaiting_open','showing_result'].includes(r.status))fail('invalid_state','まだ抽選していません。',409);
   if(now()<r.draw.started+4900)fail('too_early','排出演出が終わるまでお待ちください。',409);
   if(name==='open-capsule'){if(r.openMode!=='own_pace')fail('wrong_open_mode','一斉開封です。',409);p.opened=true;return result(r)}
   if(r.openMode!=='all_together')fail('wrong_open_mode','個別開封です。',409);
   p.ready=true;settleTogether(r);return r.status==='showing_result'?{opened:true,...result(r)}:{opened:false,readyCount:r.draw.targetIds.filter(id=>r.members.find(m=>m.id===id)?.ready).length,targetCount:r.draw.targetIds.length}
  }
  if(name==='restart-draw'||name==='finish-room'){
   if(!p.host)fail('forbidden','ホストのみ操作できます。',403);
   if(name==='restart-draw'){if(!['awaiting_open','showing_result'].includes(r.status))fail('invalid_state','再抽選できません。',409);r.status='accepting';r.draw=null;r.shake=null}else r.status='finished';return {ok:true}
  }
  fail('not_found','未対応のテストAPIです。',404);
 }
 const server=http.createServer(async(req,res)=>{
  const common={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'"};
  function send(status,type,value){res.writeHead(status,{...common,'Content-Type':type});res.end(value)}
  function json(status,value){send(status,'application/json; charset=utf-8',JSON.stringify(value))}
  try{
   const host=req.headers.host||'';
   const origin='http://'+host,u=new URL(req.url,origin);
   if(!privateHost(u.hostname)||!privateHost(host.split(':')[0]))return json(403,{error:{code:'local_only',message:'LAN内のアドレスだけ利用できます。'}});
   if(req.headers.origin&&req.headers.origin!==origin)return json(403,{error:{code:'origin',message:'別オリジンは禁止です。'}});
   if(req.method==='GET'){
    const name=u.pathname==='/'?'index.html':u.pathname.slice(1);
    if(name==='network-config.js')return send(200,TYPES['.js'], "globalThis.GachaNetworkConfig=Object.freeze({enabled:true,url:location.origin,anonKey:'lan-test-only',batchEndpoint:true,lanTest:true,shakeEndpoint:true});");
    if(!FILES.has(name))return json(404,{error:{code:'not_found',message:'ファイルがありません。'}});
    return send(200,TYPES[path.extname(name)],fs.readFileSync(path.join(__dirname,name)));
   }
   if(req.method!=='POST'||!/^\/functions\/v1\/[a-z-]+(?:v2)?$/.test(u.pathname))return json(404,{error:{code:'not_found',message:'未対応です。'}});
   if(req.headers.apikey!=='lan-test-only'||req.headers.authorization!=='Bearer lan-test-only')return json(401,{error:{code:'unauthorized',message:'テストキーが必要です。'}});
   let size=0,chunks=[];for await(const chunk of req){size+=chunk.length;if(size>16384){return json(413,{error:{code:'too_large',message:'入力が大きすぎます。'}})}chunks.push(chunk)}
   let body;try{body=JSON.parse(Buffer.concat(chunks).toString('utf8')||'{}')}catch(_){return json(400,{error:{code:'invalid_json',message:'入力形式を確認してください。'}})}
   if(!body||typeof body!=='object'||Array.isArray(body))return json(400,{error:{code:'invalid_json',message:'入力形式を確認してください。'}});
   const result=dispatch(u.pathname.split('/').pop(),body,req.headers['x-participant-token']);json(200,result);
  }catch(e){if(!res.headersSent)json(e.status||500,{error:{code:e.code||'server_error',message:e.message||'テストサーバーエラー'}})}
 });
 return server;
}
if(require.main===module){
 const args=process.argv.slice(2),at=args.indexOf('--host'),pt=args.indexOf('--port'),host=at<0?'127.0.0.1':args[at+1],port=pt<0?8787:Number(args[pt+1]);
 if(!privateHost(host)||!Number.isInteger(port)||port<1024||port>65535){console.error('Use a private IPv4 or 127.0.0.1 and a port 1024–65535.');process.exit(1)}
 const server=createServer();server.listen(port,host,()=>{console.log('LAN TEST ONLY / HTTP / NO REAL PERSONAL DATA');console.log('Open http://'+host+':'+port+'/ in each browser. Ctrl+C to stop.');if(host==='127.0.0.1')for(const list of Object.values(os.networkInterfaces()))for(const n of list||[])if(n.family==='IPv4'&&!n.internal&&privateHost(n.address))console.log('For other devices, restart with --host '+n.address+' (trusted Wi-Fi only).')});
}
module.exports={createServer,privateHost};
