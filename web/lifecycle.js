/* Browser and optional Capacitor App lifecycle, with deduplicated state transitions. */
(function(root){
'use strict';
function createLifecycle({doc=root.document,win=root,app=root.Capacitor?.Plugins?.App}={}){
 let visible=!doc?.hidden,nativeActive=true,pageActive=true,active=visible,closed=false,appEventSeen=false,handle=null;
 const subscribers=new Set();
 function update(){
  const next=visible&&nativeActive&&pageActive;
  if(closed||next===active)return;active=next;
  for(const fn of [...subscribers])try{fn(active)}catch(_){}
 }
 const visibility=()=>{visible=!doc?.hidden;update()};
 const hide=()=>{pageActive=false;update()};
 const show=()=>{pageActive=true;visible=!doc?.hidden;update()};
 doc?.addEventListener?.('visibilitychange',visibility);
 win?.addEventListener?.('pagehide',hide);win?.addEventListener?.('pageshow',show);
 if(app?.addListener){
  try{Promise.resolve(app.addListener('appStateChange',s=>{appEventSeen=true;nativeActive=s?.isActive!==false;update()})).then(h=>{if(closed)h?.remove?.();else handle=h}).catch(()=>{})}catch(_){}
  try{Promise.resolve(app.getState?.()).then(s=>{if(!appEventSeen&&s&&!closed){nativeActive=s.isActive!==false;update()}}).catch(()=>{})}catch(_){}
 }
 return Object.freeze({isActive:()=>active,subscribe(fn){subscribers.add(fn);return ()=>subscribers.delete(fn)},dispose(){closed=true;subscribers.clear();doc?.removeEventListener?.('visibilitychange',visibility);win?.removeEventListener?.('pagehide',hide);win?.removeEventListener?.('pageshow',show);try{handle?.remove?.()}catch(_){}}});
}
if(typeof module!=='undefined'&&module.exports)module.exports={createLifecycle};else root.GachaLifecycle=createLifecycle();
})(globalThis);
