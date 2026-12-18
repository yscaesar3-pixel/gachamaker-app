/* Supabase Edge transport + coalescing invalidation. Realtime messages are hints only. */
(function(root){
'use strict';
const events=['participant_joined','participant_left','participant_kicked','participant_online_changed','nickname_changed','candidate_added','candidate_removed','room_status_changed','room_shaken','draw_started','ready_count_changed','draw_opened','room_reset_for_replay'];
function createSync({read,apply,onStatus=()=>{},onError=()=>{},delay=80,setTimer=setTimeout,clearTimer=clearTimeout}){
 let gen=0,room=null,timer=null,inFlight=false,dirty=false,paused=false,readCycle=0;
 function stop(){gen++;room=null;dirty=false;inFlight=false;paused=false;if(timer!==null)clearTimer(timer);timer=null}
 function start(id){stop();room=id;invalidate(true)}
 function invalidate(immediate=false){
  if(!room)return;dirty=true;if(inFlight||paused)return;
  if(timer!==null){if(!immediate)return;clearTimer(timer);timer=null}
  if(immediate){void flush();return}
  timer=setTimer(()=>{timer=null;void flush()},delay);
 }
 async function flush(){
  if(!room||inFlight||!dirty||paused)return;
  const g=gen,id=room,cycle=readCycle;dirty=false;inFlight=true;
  try{const data=await read(id);if(g!==gen)return;if(paused||cycle!==readCycle){dirty=true;return}apply(data);onStatus('synced')}
  catch(err){if(g===gen){if(paused||cycle!==readCycle)dirty=true;else{onStatus('stale');onError(err)}}}
  finally{if(g===gen){inFlight=false;if(dirty)invalidate()}}
 }
 function setPaused(value){value=!!value;if(value===paused)return;paused=value;if(paused){readCycle++}if(paused){if(timer!==null)clearTimer(timer);timer=null;dirty=true}else invalidate(true)}
 return {start,stop,invalidate,setPaused,getState:()=>({room,inFlight,dirty,paused})};
}
function transport(config,{fetcher=root.fetch?.bind(root),clientFactory=()=>root.supabase?.createClient,timeout=10000}={}){
 let session=null,channel=null,client=null;
 async function call(name,body={},token=session?.token){
  const localAllowed=config.lanTest===true&&config.url===root.location?.origin&&/^http:\/\/(localhost|127\.0\.0\.1|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2[0-9]|3[01])\.\d{1,3}\.\d{1,3})(?::\d+)?$/.test(config.url)&&config.anonKey==='lan-test-only';
  if(!config.enabled||(!localAllowed&&!/^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(config.url))||!config.anonKey)throw {code:'config_missing',message:'検証用Supabaseの設定が必要です。'};
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
  try{
   const headers={'Content-Type':'application/json','apikey':config.anonKey,'Authorization':'Bearer '+config.anonKey};
   if(token)headers['x-participant-token']=token;
   const r=await fetcher(config.url+'/functions/v1/'+name,{method:'POST',headers,body:JSON.stringify(body),signal:controller.signal});
   const data=await r.json().catch(()=>({}));if(!r.ok)throw data.error||{code:'http_'+r.status,message:'通信に失敗しました。'};
   return data;
  }catch(e){if(e?.code)throw e;throw {code:'network_error',message:'通信できませんでした。接続状態をご確認ください。'}}
  finally{clearTimeout(timer)}
 }
 function disconnect(){const prev=channel;channel=null;if(prev&&client)Promise.resolve(client.removeChannel(prev)).catch(()=>{});session=null}
 function attach(roomId,token,onInvalidate,onStatus){
  disconnect();session={roomId,token};
  const factory=config.lanTest?null:clientFactory();if(!factory){onStatus('polling');return}
  try{
   client=client||factory(config.url,config.anonKey,{auth:{persistSession:false,autoRefreshToken:false}});
   const ch=client.channel('room:'+roomId,{config:{broadcast:{self:false}}});channel=ch;
   for(const event of events)ch.on('broadcast',{event},()=>{if(channel===ch)onInvalidate()});
   ch.subscribe(status=>{if(channel!==ch)return;onStatus(status==='SUBSCRIBED'?'realtime':'polling');onInvalidate()});
  }catch(_){onStatus('polling')}
 }
 return {call,attach,disconnect,session:()=>session?{roomId:session.roomId}:null};
}
const api={createSync,transport,events};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.GachaRoomSync=api;
})(globalThis);
