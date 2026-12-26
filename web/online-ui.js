/* Opt-in staging integration. All mutations and revealed results come from Edge Functions. */
(function(root){
'use strict';
const cfg=root.GachaNetworkConfig||{},el=id=>document.getElementById(id),E=root.GachaEngine,U=root.GachaShell;
const api=root.GachaRoomSync.transport(cfg),clock=root.GachaClock.createClock();
let drawSchedule=null,shakeSchedule=null,seenShake=null,openingAt=null;
const ms=value=>typeof value==='number'?value:Date.parse(value);
let snapshot=null,roomId=null,epoch=0,busy=false,readySent=false,seenDraw=null,pendingReveal=null,initial=true,status='polling',timer=null,lastRead=0,visualSeq=0,setupBusy=false,stale=true,mutationRevision=0,pendingRevision=null,renderKey='',terminal=false,foreground=root.GachaLifecycle?.isActive?.()!==false;
const on=(id,fn)=>el(id).addEventListener('click',fn);
const say=t=>{el('online-note').textContent=t};
const valid=()=>roomId&&U.isOnline();
function isHost(){return snapshot?.participants?.some(p=>p.participantId===snapshot.yourParticipantId&&p.isHost)===true}
function accepting(){return foreground&&valid()&&!stale&&snapshot?.room?.status==='accepting'}
function remaining(){
 if(!accepting())return 0;
 const r=snapshot.room,own=(snapshot.candidates||[]).filter(x=>x.isMine).length;
 return Math.max(0,Math.min(30,200-r.candidateCount,r.maxCandidatesPerPerson==null?200:r.maxCandidatesPerPerson-own));
}
function controls(){
 if(!U.isOnline()||(!valid()&&!terminal))return;
 const r=snapshot?.room,st=E.getState(),host=isHost(),accept=accepting();
 el('count').textContent='カプセル '+(r?.candidateCount??0)+'個'+((r?.candidateCount??0)>30?'（表示30個）':'');
 el('add').disabled=busy||!accept||remaining()===0;
 el('spin').disabled=busy||!accept||!host||(r?.candidateCount??0)<2||!st.settled||!!shakeSchedule;
 el('mix').disabled=busy||!accept||!st.settled||!st.count||!!shakeSchedule;
 el('skip').hidden=true;
 el('test-shake').disabled=el('mix').disabled;
 el('online-manual-refresh').hidden=terminal;el('online-manual-refresh').disabled=terminal;
 el('online-finish').hidden=!host||terminal;el('online-finish').disabled=!foreground||busy||stale||!r;
 el('open').disabled=!foreground||busy||stale||!r||st.phase==='ready'&&readySent||st.phase==='result'&&!host||!['ready','result'].includes(st.phase);
 if(st.phase==='result')el('open').textContent=host?'もう一度抽選':'ホストの操作を待っています';
 else if(st.phase==='ready')el('open').textContent=r?.openMode==='all_together'?'開封の準備OK':'カプセルを開ける';
 U.onlineRefresh();el('bulk-add').disabled=el('bulk-add').disabled||busy||!accept||!cfg.batchEndpoint;
 if(snapshot)renderMembers();
}
function renderMembers(){
 const r=snapshot.room;
 const key=JSON.stringify([r.shareCode,r.status,r.showCandidates,snapshot.participants,snapshot.candidates,busy,stale,foreground]);
 if(key===renderKey)return;renderKey=key;
 el('online-room-code').textContent='共有コード '+r.shareCode;
 const members=(snapshot.participants||[]).map(p=>{
  const row=document.createElement('div');row.className='member';
  const name=document.createElement('span');name.className='member-name';name.textContent=(p.online?'● ':'○ ')+p.nickname+(p.isHost?'（ホスト）':'');row.append(name);
  if(isHost()&&!p.isHost&&p.participantId!==snapshot.yourParticipantId){
   const b=document.createElement('button');b.type='button';b.className='secondary online-kick';b.textContent='強制退出';b.setAttribute('aria-label',p.nickname+'を強制退出');b.disabled=!accepting()||busy;
   b.onclick=()=>{if(!accepting()||busy||!isHost())return;const g=epoch;U.confirmAction('参加者を強制退出しますか？','「'+p.nickname+'」をルームから退出させます。投入済みの候補は残ります。','強制退出する',()=>{if(g!==epoch||!accepting()||!isHost()||!snapshot.participants.some(m=>m.participantId===p.participantId&&!m.isHost))return;mutate('kick-participant',{targetParticipantId:p.participantId,deleteCandidates:false},()=>say('参加者を強制退出しました。'))})};row.append(b);
  }return row;
 });el('online-members').replaceChildren(...members);
 const list=(snapshot.candidates||[]).map(c=>{
  const item=document.createElement('div');item.className='online-candidate';
  const name=document.createElement('span');name.textContent=c.text;item.append(name);
  if(c.isMine||(isHost()&&r.showCandidates)){
   const b=document.createElement('button');b.type='button';b.textContent='削除';b.disabled=!accepting()||busy;b.onclick=()=>mutate('delete-candidate',{candidateId:c.candidateId});item.append(b);
  }return item;
 });el('online-candidate-list').replaceChildren(...list);
}
function syncVisual(){
 if(!foreground||!valid()||!snapshot)return;const r=snapshot.room,d=snapshot.currentDraw,st=E.getState(),n=Math.max(0,Math.min(30,r.candidateCount||0));
 if(r.status==='accepting'){
  pendingReveal=null;readySent=false;drawSchedule=null;openingAt=null;
  if(initial||seenDraw!==null||st.phase==='result'||st.phase==='ready'){
   if(seenDraw!==null&&snapshot.shake)seenShake=snapshot.shake.sequence;
   seenDraw=null;initial=false;E.seedVisual(n);
  }else if(st.phase==='idle'){
   const delta=n-st.count;
   if(delta>0)E.addCandidates(Array.from({length:delta},()=>({text:'カプセル',externalId:'net:'+ ++visualSeq})));
   else if(delta<0&&st.settled)E.seedVisual(n);
  }
  const sh=snapshot.shake;if(sh&&sh.sequence!==seenShake){seenShake=sh.sequence;const at=ms(sh.startsAt);if(Number.isFinite(at)&&clock.now()<at+2300)shakeSchedule={at,started:false};}
 }else if(d&&['drawing','awaiting_open','showing_result'].includes(r.status)){
  if(seenDraw!==d.drawNumber){
   seenDraw=d.drawNumber;readySent=false;pendingReveal=null;initial=false;
   const count=Number.isInteger(d.visualCapsuleCount)&&d.visualCapsuleCount>=2&&d.visualCapsuleCount<=30?d.visualCapsuleCount:n;
   // If joined midway or a burst has not settled, rebuild confirmed display count
   // rather than delaying the common draw by a long local feed queue.
   if(!st.settled||st.count!==count)E.seedVisual(count);
   shakeSchedule=null;if(E.getState().phase==='mix')E.skip();
   const ready=ms(d.awaitingOpenStartedAt),start=ms(d.startedAt);
   // Current server supplies a shared cosmetic color; old staging snapshots
   // use a deterministic fallback, never a device-local random selection.
   const maxColors=Math.max(1,Math.min(5,count));
   const color=Number.isInteger(d.visualColorIndex)&&d.visualColorIndex>=0&&d.visualColorIndex<maxColors?d.visualColorIndex:((Number(d.drawNumber)||1)-1+maxColors)%maxColors;
   drawSchedule={at:Number.isFinite(ready)?ready-4900:Number.isFinite(start)?start:clock.now(),started:false,color,count,timed:Number.isFinite(ready)};
  }
  if(d.revealed?.candidateText&&E.getState().phase!=='result'&&E.getState().phase!=='opening'){
   pendingReveal=d.revealed.candidateText;
   const when=ms(d.revealAt);openingAt=Number.isFinite(when)?when:null;
  }
 }
 timeline();
 controls();
}
function timeline(){
 if(!foreground||!valid()||stale||!snapshot)return;
 const t=clock.now(),r=snapshot.room;
 if(shakeSchedule&&r.status==='accepting'){
  const q=shakeSchedule;
  if(t>=q.at+2300){if(q.started&&E.getState().phase==='mix')E.seek('mix',2.3);shakeSchedule=null;controls()}
  else if(t>=q.at){if(!q.started){if(!E.getState().settled)E.seedVisual(Math.min(30,r.candidateCount));q.started=E.mix()}if(q.started)E.seek('mix',(t-q.at)/1000)}
 }
 if(drawSchedule&&t>=drawSchedule.at){
  const q=drawSchedule;if(!q.started){const options={keep:false,visualColorIndex:q.color};q.started=E.startDraw(options);if(!q.started){E.seedVisual(q.count);q.started=E.startDraw(options)}}
  if(q.started)E.seek('draw',(t-q.at)/1000);
 }
 if(E.getState().phase==='ready'&&pendingReveal&&(openingAt===null||t>=openingAt)){
  const text=pendingReveal;pendingReveal=null;E.open(text);
 }
 if(openingAt!==null&&E.getState().phase==='opening')E.seek('opening',(t-openingAt)/1000);
}
function apply(packet){
 if(!valid()||!foreground||packet.revision<mutationRevision)return;
 const data=packet.data;clock.sample(data.serverNow,packet.sent,packet.received);lastRead=Date.now();stale=false;
 if(pendingRevision!==null&&packet.revision>=pendingRevision){pendingRevision=null;busy=false}
 if(data.room?.roomId&&data.room.roomId!==roomId)return;
 if(data.membershipStatus==='room_finished'||data.room?.status==='finished'){endSession('ルームは終了しました。','終了');return}
 if(data.membershipStatus==='kicked'){endSession('ルームから退出しました（ホストによる強制退出など）。','退出済み');return}
 if(data.membershipStatus!=='active'){stale=true;say('参加状態を確認できませんでした。再同期してください。');controls();return}
 if(data.room?.roomId!==roomId)return;
 snapshot=data;renderMembers();syncVisual();
}
const sync=root.GachaRoomSync.createSync({
 read:async()=>{const revision=mutationRevision,sent=Date.now(),data=await api.call('resume-session');return {revision,data,sent,received:Date.now()}},apply,
 onStatus:s=>{if(!valid()||terminal)return;if(s==='synced'&&snapshot&&['接続中…','復帰時の再同期中…'].includes(el('online-note').textContent))say('');el('online-status').textContent=s==='stale'?'再接続待ち':status==='realtime'?'リアルタイム':cfg.lanTest?'LAN定期同期':'定期同期'},
 onError:e=>{if(valid()){stale=true;if(pendingRevision!==null){pendingRevision=null;busy=false}if(['unauthorized','not_a_member','room_not_found'].includes(e.code)){endSession(e.code==='room_not_found'?'ルームは終了または削除されました。':'ルームへの参加が終了しました。','退出済み');return}say(e.message||'同期に失敗しました。再同期できます。');controls()}}
});
function stop(){
 epoch++;sync.stop();api.disconnect();if(timer!==null)clearInterval(timer);timer=null;roomId=null;snapshot=null;busy=false;renderKey='';pendingRevision=null;mutationRevision=0;pendingReveal=null;seenDraw=null;readySent=false;drawSchedule=null;shakeSchedule=null;seenShake=null;openingAt=null;clock.reset();
}
function endSession(message,label){
 stop();terminal=true;stale=true;
 el('online-status').textContent=label;say(message+' 左上の戻るボタンで戻れます。');
 el('online-members').replaceChildren();el('online-candidate-list').replaceChildren();
 E.stopGameFeedback?.();E.reset();controls();
}
async function connect(join){
 if(setupBusy||!cfg.enabled)return;
 const name=el('online-name').value.trim(),code=el('online-code').value.trim().toUpperCase();
 if(!name||Array.from(name).length>15){el('online-error').textContent='15文字以内で名前を入力してください。';return}
 if(join&&!/^[A-Z0-9]{6}$/.test(code)){el('online-error').textContent='英数字6桁の共有コードを入力してください。';return}
 setupBusy=true;el('online-create').disabled=el('online-join').disabled=true;el('online-error').textContent='';
 const g=++epoch;
 try{
  const data=await api.call(join?'join-room':'create-room',join?{nickname:name,shareCode:code}:{hostNickname:name,showCandidates:el('online-visible').value!=='false',showSubmitter:el('online-submitter').value==='true',maxCandidatesPerPerson:[1,2,3,5,10].includes(Number(el('online-limit').value))?Number(el('online-limit').value):null,openMode:el('online-open-mode').value==='all_together'?'all_together':'own_pace'},null);
  if(g!==epoch||U.getState().screen!=='online'){if(data.participantToken)api.call('leave-room',{},data.participantToken).catch(()=>{});return}
  if(!data.room?.roomId||typeof data.participantToken!=='string')throw {message:'ルーム応答が正しくありません。'};
  terminal=false;roomId=data.room.roomId;snapshot=null;renderKey='';stale=true;initial=true;mutationRevision=0;pendingRevision=null;visualSeq=0;lastRead=0;status='polling';
  U.startOnline();el('game-subtitle').textContent=cfg.lanTest?'LAN通信テスト':'オンライン（検証）';el('online-room-code').textContent='共有コード '+data.room.shareCode;say('接続中…');
  api.attach(roomId,data.participantToken,()=>sync.invalidate(),s=>{status=s;sync.invalidate()});
  sync.start(roomId);if(!foreground)sync.setPaused(true);
  timer=setInterval(()=>{if(foreground&&!document.hidden&&valid()&&Date.now()-lastRead>=(status==='realtime'?15000:cfg.lanTest?220:cfg.shakeEndpoint?750:3000))sync.invalidate()},cfg.lanTest?100:cfg.shakeEndpoint?250:1000);
 }catch(e){if(g===epoch)el('online-error').textContent=e.message||'接続できませんでした。'}
 finally{setupBusy=false;el('online-create').disabled=el('online-join').disabled=false}
}
async function mutate(name,body={},after){
 if(!foreground||!valid()||busy||stale)return false;
 const g=epoch;busy=true;controls();
 try{
  const res=await api.call(name,body);if(g!==epoch)return false;
  pendingRevision=++mutationRevision;after?.(res);if(g===epoch)sync.invalidate(true);return true
 }catch(e){if(g===epoch){stale=true;pendingRevision=++mutationRevision;say((e.message||'通信に失敗しました。')+' 最新状態を確認してから再操作してください。');sync.invalidate(true)}return false}
 finally{if(g===epoch){if(pendingRevision===null)busy=false;controls();if(snapshot)renderMembers()}}
}
function submitSingle(value){
 if(!accepting()||remaining()<1)return;
 if(Array.from(value).length>30){say('オンライン候補は30文字以内です。');return}
 mutate('add-candidate',{text:value},()=>{if(el('candidate').value.trim()===value)el('candidate').value='';say('候補を送信しました。')});
}
function submitBulk(items){
 if(!cfg.batchEndpoint||!accepting()||items.length>remaining()||items.some(x=>Array.from(x).length>30)){say('オンラインでは30文字以内・空き容量以内の候補を入力してください。');return}
 const draft=el('bulk-text').value;mutate('add-candidates-v2',{texts:items},()=>{if(el('bulk-text').value===draft){el('bulk-text').value='';el('bulk-details').open=false;}say(items.length+'個の候補を送信しました。')});
}
function shake(){if(!accepting()||busy||shakeSchedule||!E.getState().settled||!E.getState().count)return false;if(!cfg.shakeEndpoint&&!cfg.lanTest)return E.mix();mutate('shake-room');return true}
function draw(){if(accepting()&&isHost()&&snapshot.room.candidateCount>=2&&E.getState().settled&&!shakeSchedule)mutate('start-draw',{},()=>say('抽選開始を同期しています。'))}
function open(){
 if(!foreground||!valid()||!snapshot||stale||busy)return;
 const phase=E.getState().phase;
 if(phase==='result'){if(isHost())mutate('restart-draw');return}
 if(phase!=='ready'||readySent||drawSchedule?.timed&&clock.now()<drawSchedule.at+4900)return;
 const together=snapshot.room.openMode==='all_together';
 mutate(together?'mark-ready':'open-capsule',{},res=>{
  if(res.candidateText&&!together){pendingReveal=res.candidateText;openingAt=null;syncVisual()}
  else if(together){readySent=true;say('準備OK。他の参加者を待っています。')}
 });
}
function leave(){
 if(terminal){terminal=false;return}
 if(!roomId)return;
 // Capture the token in call() before disconnecting. Never block back navigation.
 const leaving=api.call('leave-room',{});stop();const g=epoch;leaving.catch(()=>{if(g!==epoch)return;el('online-error').textContent='退出通知を送信できませんでした。サーバー側で接続がタイムアウトするまで待つ場合があります。'});
}
on('online-finish',()=>{if(valid()&&isHost()&&!stale)U.confirmAction('ルームを終了しますか？','全参加者のオンラインルームを終了します。','終了する',()=>mutate('finish-room',{},()=>endSession('ルームは終了しました。','終了')))});
on('online-setup',()=>U.showOnline());on('online-create',()=>connect(false));on('online-join',()=>connect(true));on('online-manual-refresh',()=>{if(valid()&&!terminal)sync.invalidate(true)});
el('online-setup').disabled=!cfg.enabled;
if(cfg.lanTest){el('online-setup').textContent='LANで遊ぶ';el('group-preview-notice').textContent='このPCのLANテストサーバーに接続するには、下の「LANで遊ぶ」を選んでください。上の体験ルームは端末内専用です。';el('online-test-notice').textContent='同じWi-Fi内の模擬サーバーです。本番通信・広告は使いません。実名や個人情報は入れないでください。';}
else if(cfg.enabled)el('group-preview-notice').textContent='上の体験ルームは端末内専用です。別端末で遊ぶには、下の「オンラインで遊ぶ」を選択してください。';el('online-availability').textContent=cfg.enabled?(cfg.lanTest?'同じWi-Fi内のLAN模擬サーバーに接続します。':'検証用Supabaseに接続します。'):'検証用サーバー設定が必要です（端末内体験は上から選択できます）。';
function lifecycle(active){foreground=active;if(active)clock.reset();if(!valid())return;stale=true;controls();sync.setPaused(!active);if(active)say('復帰時の再同期中…')}
if(root.GachaLifecycle)root.GachaLifecycle.subscribe(lifecycle);
else document.addEventListener?.('visibilitychange',()=>lifecycle(!document.hidden));
E.subscribe(()=>{if(valid()){syncVisual();controls()}});
root.GachaOnline=Object.freeze({submitSingle,submitBulk,draw,shake,timeline,open,leave,remaining,controls,isTerminal:()=>terminal,cancelSetup:()=>{if(setupBusy)epoch++}});
})(globalThis);
