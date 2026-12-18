const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'gachamaker-qa-'));
try{
 fs.cpSync(path.join(root,'web'),tmp,{recursive:true});fs.writeFileSync(path.join(tmp,'network-config.js'),'globalThis.GachaNetworkConfig=Object.freeze({enabled:false,url:"",anonKey:"",batchEndpoint:false,shakeEndpoint:false});');
 for(const f of fs.readdirSync(path.join(root,'qa')))if(f.endsWith('.js'))fs.copyFileSync(path.join(root,'qa',f),path.join(tmp,f));
 for(const f of fs.readdirSync(tmp).filter(f=>f.startsWith('test-')&&f.endsWith('.js'))){
  if(f==='test-render.js'){console.log('Optional Canvas render test: skipped (separate tool dependency).');continue}
  const r=spawnSync(process.execPath,[path.join(tmp,f)],{stdio:'inherit',cwd:tmp});if(r.status!==0)throw Error(f+' failed');
 }
}finally{fs.rmSync(tmp,{recursive:true,force:true})}
