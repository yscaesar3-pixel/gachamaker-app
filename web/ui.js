/* Standalone screen prototype. No network calls or real room membership. */
(function(){
'use strict';
const el=id=>document.getElementById(id),E=globalThis.GachaEngine;
let screen='home',mode='solo',room=null,seq=0,gameOrigin='mode',pendingConfirm=null,drawPresetItems=null,shareOrigin=null,shareFocus=null,shareBusy=false,shareDraft=null,hiddenShare=false;
let storage=null;try{storage=globalThis.localStorage}catch(_){}
const saved=GachaStore.create(storage);
const saveWarning='保存領域を利用できません。データは現在の画面を開いている間のみ保持されます。';
const screens=['home','help','mode','group','room','game','presets','history','online','import'];
let pendingLink=null;
function show(name){
 if(!screens.includes(name))return;
 if(screen==='online'&&name!=='online'&&name!=='game')globalThis.GachaOnline?.cancelSetup?.();
 for(const n of screens)el('screen-'+n).hidden=n!==name;
 screen=name;if(name==='home'||name==='import')openPendingLink();if(name==='presets')renderPresets();if(name==='history')renderHistory();window.scrollTo(0,0);
}
const on=(id,fn)=>el(id).addEventListener('click',fn);
for(const b of document.querySelectorAll('[data-back]'))b.addEventListener('click',()=>show(b.dataset.back));
on('play',()=>show('mode'));on('home-help',()=>show('help'));
on('home-solo',()=>startGame('solo','home'));on('home-group',()=>show('group'));
on('solo-mode',()=>startGame('solo'));on('group-mode',()=>show('group'));
on('home-import',()=>{el('import-text').value='';clearImport();show('import')});
on('home-presets',()=>show('presets'));on('home-history',()=>show('history'));on('new-preset-game',()=>startGame('solo','presets'));
const normalize=(value,max)=>value.trim().slice(0,max);
function createCode(){const n=new Uint32Array(1);crypto.getRandomValues(n);return String(n[0]%900000+100000)}
function startRoom(join){
 const name=normalize(el('player-name').value,20);
 if(!name){el('group-error').textContent='名前を入力してください。';el('player-name').focus();return}
 const code=el('join-code').value.trim();
 if(join&&!/^\d{6}$/.test(code)){el('group-error').textContent='6桁のルームコードを入力してください。';el('join-code').focus();return}
 el('group-error').textContent='';
 room={code:join?code:createCode(),members:[{id:'p1',name,role:join?'あなた':'ホスト'}],next:2};
 el('room-code').textContent=room.code;renderMembers();show('room');
}
on('create-room',()=>startRoom(false));on('join-room',()=>startRoom(true));
function renderMembers(){
 el('member-count').textContent=room.members.length+'人';
 const rows=room.members.map((m,i)=>{
  const row=document.createElement('div');row.className='member';
  const avatar=document.createElement('span');avatar.className='avatar';avatar.textContent=Array.from(m.name)[0]||'？';
  const name=document.createElement('span');name.className='member-name';name.textContent=m.name;row.append(avatar,name);
  if(i===0){const pill=document.createElement('span');pill.className='small-pill';pill.textContent=m.role;row.append(pill)}
  else{const b=document.createElement('button');b.textContent='削除';b.setAttribute('aria-label',m.name+'を削除');b.onclick=()=>{room.members=room.members.filter(x=>x.id!==m.id);renderMembers()};row.append(b)}
  return row;
 });el('members').replaceChildren(...rows);
}
on('add-member',()=>{
 const input=el('new-member'),name=normalize(input.value,20);
 if(!name){el('room-error').textContent='参加者名を入力してください。';return}
 if(room.members.length>=8){el('room-error').textContent='体験版では8人まで追加できます。';return}
 if(room.members.some(m=>m.name===name)){el('room-error').textContent='同じ名前の参加者がいます。';return}
 room.members.push({id:'p'+room.next++,name});input.value='';el('room-error').textContent='';renderMembers();
});
on('leave-room',()=>{room=null;el('room-error').textContent='';show('group')});
function startGame(nextMode,origin=nextMode==='group'?'room':'mode',secret=false){
 gameOrigin=origin;mode=nextMode;hiddenShare=nextMode==='solo'&&secret===true;seq=0;drawPresetItems=null;E.reset();el('candidate').value='';el('settings').open=false;
 el('bulk-text').value='';el('bulk-details').open=false;el('preset-panel').open=false;el('game-history-panel').open=false;el('preset-name').value='';message('input-message','');message('preset-message','');
 const online=mode==='online',group=mode==='group';
 el('game-title').textContent=group||online?'みんなで遊ぶ':'ひとりで遊ぶ';
 el('game-subtitle').textContent=online?'オンライン検証':group?'体験ルーム '+room.code:'';
 el('player-picker').hidden=!group;el('entry-note').hidden=!group;el('input-limit-label').textContent=online?'1候補30文字':'最大30個';el('candidate').maxLength=online?30:60;
 el('hidden-share-note').hidden=!hiddenShare;el('input-panel').hidden=hiddenShare;el('candidates').hidden=group||online||hiddenShare;el('sample').hidden=group||online||hiddenShare;el('preset-panel').hidden=group||online||hiddenShare;el('online-room-panel').hidden=!online;el('online-candidates').hidden=!online;el('reset').hidden=online||hiddenShare;el('skip').hidden=online;el('keep').disabled=online;el('bulk-details').hidden=online&&!globalThis.GachaNetworkConfig?.batchEndpoint;
 if(group){el('active-player').replaceChildren(...room.members.map(m=>{const o=document.createElement('option');o.value=m.id;o.textContent=m.name;return o}))}
 show('game');refreshSelect();refreshControls();renderGameHistory();
}
on('room-start',()=>startGame('group'));
function confirmAction(title,body,label,action){
 if(pendingConfirm||shareOrigin)return;
 pendingConfirm={action,origin:screen,focus:document.activeElement};
 el('confirm-title').textContent=title;el('confirm-body').textContent=body;el('confirm-ok').textContent=label;
 el('screen-'+screen).inert=true;el('confirm-layer').hidden=false;el('confirm-cancel').focus();
}
function resolveConfirm(accepted){
 const pending=pendingConfirm;if(!pending)return;
 pendingConfirm=null;el('confirm-layer').hidden=true;el('screen-'+pending.origin).inert=false;
 if(accepted)pending.action();else pending.focus?.focus?.();
}
on('confirm-cancel',()=>resolveConfirm(false));on('confirm-ok',()=>resolveConfirm(true));
document.addEventListener?.('keydown',e=>{if(!pendingConfirm)return;if(e.key==='Escape'){e.preventDefault();resolveConfirm(false)}else if(e.key==='Tab'){e.preventDefault();(document.activeElement===el('confirm-cancel')?el('confirm-ok'):el('confirm-cancel')).focus()}});
on('game-back',()=>{
 if(screen!=='game'||pendingConfirm)return;
 const st=E.getState(),leave=()=>{
  if(mode==='online')globalThis.GachaOnline?.leave();E.stopGameFeedback?.();E.reset();hiddenShare=false;drawPresetItems=null;el('candidate').value='';el('bulk-text').value='';show(gameOrigin);
 };
 if(mode==='online'&&globalThis.GachaOnline?.isTerminal?.()){leave();return}
 if(mode==='online'||st.count||st.phase!=='idle'||el('candidate').value.trim()||el('bulk-text').value.trim()){
  confirmAction(mode==='online'?'ルームから退出しますか？':'ガチャを終了しますか？',mode==='online'?'オンライン接続を終了して戻ります。':'入れた候補・未送信の入力は消去されます。保存済みプリセットと抽選履歴は残ります。','終了して戻る',leave);
 }else leave();
});
function message(id,value,error=false){const e=el(id);e.textContent=value;e.className='inline-message'+(error?' invalid':'')}
function make(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function btn(text,cls,action){const b=make('button',cls,text);b.type='button';b.onclick=action;return b}
function storageNote(id){const e=el(id);e.hidden=saved.persistent();e.textContent=e.hidden?'':saveWarning}
function batch(items){
 if(!items.length)return false;
 globalThis.GachaSound?.unlock();
 const prepared=items.map(text=>({text,externalId:mode==='group'?el('active-player').value+':'+(++seq):null}));
 return E.addCandidates(prepared);
}
function validateBulk(){
 const parsed=GachaStore.parseLines(el('bulk-text').value),st=E.getState(),free=mode==='online'?(globalThis.GachaOnline?.remaining?.()??0):30-st.count;
 let error='';
 if(parsed.tooLong>=0)error=(parsed.tooLong+1)+'件目が60文字を超えています。';
 else if(parsed.items.length>free)error='あと'+free+'個まで投入できます。候補数を減らしてください。';
 else if(st.phase!=='idle')error='抽選・演出の完了をお待ちください。';
 return {...parsed,free,error};
}
function presetItems(st){
 if(mode!=='solo'||hiddenShare)return [];
 if(st.phase==='idle')return st.candidates.map(x=>x.text);
 if(st.phase==='result'&&st.result)return drawPresetItems?.slice()??[...st.candidates.map(x=>x.text),st.result.text];
 return [];
}
function refreshControls(){
 const p=validateBulk(),st=E.getState(),count=el('bulk-count');
 count.textContent=p.items.length+'件 ／ 残り'+p.free+'個'+(p.error?'　'+p.error:'');count.className='bulk-count'+(p.error?' invalid':'');
 el('bulk-add').disabled=hiddenShare||!!p.error||!p.items.length;
 const preset=saved.presets().find(x=>x.id===el('preset-select').value);
 const items=presetItems(st),result=mode==='solo'&&!hiddenShare&&st.phase==='result';
 el('save-preset').disabled=!items.length;
 el('game-share').hidden=mode!=='solo'||hiddenShare;el('game-share').disabled=!items.length;
 el('result-save-preset').hidden=!result;
 el('preset-save-label').textContent=result?'抽選前の候補（当選を含む '+items.length+'個）を保存':'現在の候補一覧を保存';
 el('preset-load-area').hidden=result;
 el('preset-panel').hidden=mode!=='solo'||hiddenShare||['ready','opening'].includes(st.phase);
 el('load-preset').disabled=hiddenShare||mode!=='solo'||st.phase!=='idle'||!preset||preset.items.length>p.free;
 el('preset-fit').textContent=preset&&preset.items.length>p.free?'空き容量は'+p.free+'個です。プリセット全体を追加するには空きが不足しています。':'';
}
el('bulk-text').oninput=()=>{message('input-message','');refreshControls()};
el('preset-select').onchange=()=>{message('preset-message','');refreshControls()};
on('bulk-add',()=>{
 if(hiddenShare)return;
 const p=validateBulk();
 if(p.error||!p.items.length)return;
 if(mode==='online'){globalThis.GachaOnline?.submitBulk(p.items);return}
 if(!batch(p.items)){message('input-message','投入できませんでした。候補は入力欄に残しています。',true);return}
 el('bulk-text').value='';el('bulk-details').open=false;message('input-message',p.items.length+'個のカプセルを投入します。');refreshControls();
});
function refreshSelect(){
 const select=el('preset-select'),old=select.value,presets=saved.presets(),placeholder=make('option',null,presets.length?'プリセットを選択':'保存済みプリセットなし');
 placeholder.value='';select.replaceChildren(placeholder,...presets.map(p=>{const o=make('option',null,p.name+'（'+p.items.length+'個）');o.value=p.id;return o}));
 select.value=presets.some(p=>p.id===old)?old:'';
}
on('save-preset',()=>{
 const st=E.getState(),items=presetItems(st);if(!items.length)return;
 const res=saved.savePreset(el('preset-name').value,items);
 if(!res.ok){message('preset-message',res.error,true);return}
 el('preset-name').value='';refreshSelect();el('preset-select').value=res.id;refreshControls();
 message('preset-message',res.persistent?'プリセットを保存しました。':'一時保存しました。'+saveWarning,!res.persistent);
});
on('result-save-preset',()=>{if(hiddenShare||mode!=='solo'||E.getState().phase!=='result')return;el('preset-panel').open=true;el('preset-name').focus();el('preset-panel').scrollIntoView?.({behavior:'smooth',block:'center'})});
on('load-preset',()=>{
 const p=saved.presets().find(x=>x.id===el('preset-select').value);
 if(hiddenShare||mode!=='solo'||E.getState().phase!=='idle'||!p)return;
 if(!batch(p.items)){message('preset-message','全候補を追加できません。空き容量と演出の状態を確認してください。',true);return}
 el('preset-panel').open=false;message('input-message',p.items.length+'個のカプセルを投入します。');refreshControls();
});
// Explicitly share only the solo candidate snapshot; no room metadata or history.
function updateShare(){
 if(!shareDraft)return;
 const hidden=el('share-visibility').value==='hidden';
 const value=GachaStore.shareMessage(shareDraft.name,shareDraft.items,hidden);
 const link=GachaStore.encodeShareLink(shareDraft.name,shareDraft.items,hidden);
 el('share-format-note').textContent=link?'リンクを押してアプリを開けます。開かない場合はホームの「共有ガチャを読み込む」に貼り付けてください。':'内容が長いため共有コードで送信します。相手はホームの「共有ガチャを読み込む」に貼り付けてください。';
 el('share-text').value=value||'';
 el('share-visibility-note').textContent=hidden?'候補は開封時までアプリに表示しません。共有データは暗号化されません。個人情報は含めないでください。':'候補の内容も相手に伝わります。個人情報は含めないでください。';
 message('share-note',value?'':'共有メッセージを作成できませんでした。',!value);
 el('share-send').disabled=el('share-copy').disabled=!value||shareBusy;
}
function openShare(name,items){
 if(shareOrigin||pendingConfirm||!GachaStore.encodeShare(name,items))return;
 shareOrigin=screen;shareFocus=document.activeElement;shareDraft={name,items:items.slice()};
 el('share-visibility').value='public';el('share-count').textContent=name+' ・ '+items.length+'個の候補';updateShare();
 el('share-layer').hidden=false;el('screen-'+screen).inert=true;el('share-visibility').focus();
}
function closeShare(){
 if(!shareOrigin||shareBusy)return;
 el('screen-'+shareOrigin).inert=false;shareOrigin=null;shareDraft=null;el('share-layer').hidden=true;el('share-text').value='';shareFocus?.focus?.();shareFocus=null;
}
function setShareBusy(value){
 shareBusy=value;el('share-visibility').disabled=value;el('share-send').disabled=el('share-copy').disabled=value||!el('share-text').value;el('share-close').disabled=value;
}
el('share-visibility').onchange=()=>{if(!shareBusy)updateShare()};
function nativeShare(){return globalThis.Capacitor?.Plugins?.GachaShare}
function selectShare(){const field=el('share-text');field.focus();field.select?.();field.setSelectionRange?.(0,field.value.length)}
async function shareCopy(){
 if(!shareOrigin||shareBusy||!el('share-text').value)return;
 const text=el('share-text').value;setShareBusy(true);
 try{
  if(nativeShare()?.copy)await nativeShare().copy({text});
  else if(globalThis.navigator?.clipboard?.writeText)await globalThis.navigator.clipboard.writeText(text);
  else{selectShare();if(!document.execCommand?.('copy'))throw Error('copy unavailable')}
  message('share-note','コピーしました。LINEなどで送信できます。');
 }catch(_){selectShare();message('share-note','自動コピーできませんでした。選択されたテキストをコピーしてください。',true)}
 finally{setShareBusy(false)}
}
async function shareSend(){
 if(!shareOrigin||shareBusy||!el('share-text').value)return;
 const text=el('share-text').value;
 if(!nativeShare()?.share&&!globalThis.navigator?.share){await shareCopy();return}
 setShareBusy(true);
 try{
  if(nativeShare()?.share){const r=await nativeShare().share({text});if(r?.completed)message('share-note','共有が完了しました。')}
  else await globalThis.navigator.share({text});
 }catch(e){if(e?.name!=='AbortError')message('share-note','共有できませんでした。「コピー」で送信できます。',true)}
 finally{setShareBusy(false)}
}
on('game-share',()=>{if(hiddenShare||mode!=='solo'||screen!=='game')return;const items=presetItems(E.getState());openShare(el('preset-name').value.trim()||'共有ガチャ',items)});
on('share-send',shareSend);on('share-copy',shareCopy);on('share-close',closeShare);
el('share-layer').hidden=true;
let imported=null;
function clearImport(){imported=null;el('import-preview').hidden=true;el('import-items').replaceChildren();message('import-error','')}
el('import-text').oninput=clearImport;
function previewImport(){
 clearImport();const data=GachaStore.decodeShare(el('import-text').value);
 if(!data){message('import-error','共有メッセージを正しく読み込めませんでした。全文をコピーして貼り付けてください。',true);return}
 imported=data;el('import-name').textContent=data.name;el('import-count').textContent=data.items.length+'個の候補';el('import-items').replaceChildren(...(data.hidden?[make('p',null,'中身は秘密です。開封して確認しましょう！')]:data.items.map(t=>make('p',null,t))));el('import-preview').hidden=false;
}
on('import-preview-button',previewImport);
on('import-play',()=>{
 if(screen!=='import'||!imported)return;
 const data=GachaStore.decodeShare(el('import-text').value);
 if(!data||JSON.stringify(data)!==JSON.stringify(imported)){clearImport();message('import-error','内容を再確認してください。',true);return}
 startGame('solo','import',data.hidden===true);
 if(batch(data.items)){el('game-subtitle').textContent=data.name;if(!data.hidden)el('preset-name').value=data.name;message('input-message',data.items.length+'個のカプセルを投入します。');refreshControls()}
});
const GUIDE_KEY='gachamaker.guide.v1';
let guideSeen=false;try{guideSeen=storage?.getItem(GUIDE_KEY)==='1'}catch(_){}
el('guide-layer').hidden=guideSeen;
if(!guideSeen){el('screen-home').inert=true;el('guide-close').focus()}
function closeGuide(){el('guide-layer').hidden=true;el('screen-home').inert=false;try{storage?.setItem(GUIDE_KEY,'1')}catch(_){}el('play').focus();openPendingLink()}
on('guide-close',closeGuide);
function openPendingLink(){
 if(!pendingLink||!['home','import'].includes(screen)||!el('guide-layer').hidden||pendingConfirm||shareOrigin)return;
 const url=pendingLink;pendingLink=null;el('incoming-share-note').hidden=true;
 el('import-text').value=url;
 if(screen!=='import')show('import');
 previewImport();
}
function receiveShareLink(url){
 if(!GachaStore.decodeShareLink(url))return false;
 pendingLink=url;
 openPendingLink();
 el('incoming-share-note').hidden=!pendingLink;
 return true;
}
async function installShareLinks(){
 const plugin=nativeShare();
 if(!plugin?.takePendingLink)return;
 const drain=async()=>{try{const result=await plugin.takePendingLink();if(result?.url)receiveShareLink(result.url)}catch(_){}};
 try{if(plugin.addListener)await plugin.addListener('incomingShare',drain)}catch(_){}
 await drain();
}

document.addEventListener?.('keydown',e=>{
 if(!el('guide-layer').hidden){if(e.key==='Tab'){e.preventDefault();el('guide-close').focus()}else if(e.key==='Escape'){e.preventDefault();closeGuide()}return}
 if(!shareOrigin)return;
 if(e.key==='Escape'){e.preventDefault();closeShare()}
 if(e.key==='Tab'){const ids=['share-visibility','share-text','share-send','share-copy','share-close'],at=ids.findIndex(id=>el(id)===document.activeElement);e.preventDefault();el(ids[(at+(e.shiftKey?-1:1)+ids.length)%ids.length]).focus()}
});
function renderPresets(){
 storageNote('preset-storage-note');
 const all=saved.presets();
 if(!all.length){el('preset-list').replaceChildren(make('p','empty-state','プリセットはまだありません。ひとりで遊ぶ画面で候補を入力すると保存できます。'));return}
 el('preset-list').replaceChildren(...all.map(p=>{
  const card=make('article','panel'),title=make('h2','saved-title',p.name),meta=make('p','saved-meta',p.items.length+'個の候補'),preview=make('p','saved-summary',p.items.slice(0,6).join('・')+(p.items.length>6?' …':'')),actions=make('div','saved-actions');
  actions.append(btn('このガチャで遊ぶ','primary',()=>{startGame('solo','presets');if(batch(p.items)){message('input-message',p.items.length+'個のカプセルを投入します。');refreshControls()}}),btn('共有','secondary',()=>openShare(p.name,p.items)),btn('削除','secondary',()=>{confirmAction('プリセットを削除しますか？','「'+p.name+'」を削除します。','削除する',()=>{saved.deletePreset(p.id);renderPresets()})}));card.append(title,meta,preview,actions);return card;
 }));
}
function historyMeta(h){return new Date(h.at).toLocaleString('ja-JP',{month:'numeric',day:'numeric',year:'numeric',hour:'2-digit',minute:'2-digit'})+' ・ '+(h.mode==='solo'?'ひとり':'みんな')}
function renderGameHistory(){
 const all=saved.history();el('game-history-count').textContent=all.length+'件';
 storageNote('game-history-storage-note');
 el('game-history-list').replaceChildren(...(all.length?all.map(h=>{
  const row=make('div','game-history-item');row.append(make('strong',null,h.text),make('small',null,historyMeta(h)));return row;
 }):[make('p','empty-state','まだ抽選履歴はありません。')]));
}
function renderHistory(){
 storageNote('history-storage-note');const all=saved.history();el('history-count').textContent=all.length+'件（最新200件）';el('clear-history').disabled=!all.length;
 if(!all.length){el('history-list').replaceChildren(make('p','empty-state','まだ抽選履歴はありません。ガチャを開封すると結果が記録されます。'));return}
 el('history-list').replaceChildren(...all.map(h=>{
  const card=make('article','panel history-row'),info=make('div'),title=make('h2','saved-title',h.text),meta=make('p','saved-meta',historyMeta(h));
  info.append(title,meta);card.append(info,btn('削除','secondary',()=>{saved.deleteHistory(h.id);renderHistory()}));return card;
 }));
}
on('clear-history',()=>{if(saved.history().length)confirmAction('抽選履歴を削除しますか？','すべての履歴が消去されます。','削除する',()=>{saved.clearHistory();renderHistory()})});
E.subscribe(evt=>{
 if(!hiddenShare&&evt.type==='phase'&&evt.state.phase==='spin'&&evt.mode==='solo')drawPresetItems=evt.state.candidates.map(x=>x.text);
 if(evt.type==='phase'&&evt.state.phase==='result'&&evt.state.result){
  saved.record(evt.state.result.text,evt.mode==='group'||evt.mode==='online'?'group':'solo');
  if(!saved.persistent())message('history-result-note',saveWarning,true);
  if(screen==='history')renderHistory();
  if(screen==='game')renderGameHistory();
 }
 if(screen==='game'){if(E.getState().phase!=='result')message('history-result-note','');refreshControls()}
});
refreshSelect();refreshControls();
void installShareLinks();
// Only the candidate ID is decorated with local player identity;
// drawing selection, timing and animation remain in the existing engine.
globalThis.GachaShell=Object.freeze({
 candidateId:()=>screen==='game'&&mode==='group'?el('active-player').value+':'+(++seq):null,
 isHiddenShare:()=>hiddenShare,isGameVisible:()=>screen==='game',getMode:()=>mode,isOnline:()=>mode==='online'&&screen==='game',showOnline:()=>show('online'),startOnline:()=>startGame('online','online'),onlineRefresh:refreshControls,confirmAction,
 getState:()=>({screen,mode,room:room?{code:room.code,members:room.members.map(m=>({...m}))}:null})
});
})();
