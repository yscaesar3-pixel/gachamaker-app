'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),web=path.join(root,'web');
function stageConfig(env){
 const url=(env.GACHA_STAGE_URL||'').trim(),key=(env.GACHA_STAGE_ANON_KEY||'').trim();
 if(!url&&!key)return {enabled:false,url:'',anonKey:'',batchEndpoint:false,shakeEndpoint:false};
 const m=/^https:\/\/([a-z0-9]{20})\.supabase\.co\/?$/.exec(url);
 if(!m||m[1]==='arpkjnbnyyytdcbzeitk')throw Error('Use a separate staging Supabase project URL, not the original production project.');
 let jwt;try{const parts=key.split('.');if(parts.length!==3)throw Error();jwt=JSON.parse(Buffer.from(parts[1],'base64url').toString('utf8'))}catch(_){throw Error('Use the staging project legacy anon JWT (not service_role, secret or publishable key).')}
 if(jwt.role!=='anon'||jwt.ref!==m[1]||!Number.isFinite(jwt.exp)||jwt.exp<=Date.now()/1000)throw Error('The legacy anon JWT must be valid for the same staging project.');
 return {enabled:true,url:'https://'+m[1]+'.supabase.co',anonKey:key,batchEndpoint:true,shakeEndpoint:true};
}
function prepare(env=process.env){
 const config=stageConfig(env);
 const dir=path.join(root,'node_modules/@supabase/supabase-js'),vendor=path.join(web,'vendor');fs.mkdirSync(vendor,{recursive:true});
 fs.copyFileSync(path.join(dir,'dist/umd/supabase.js'),path.join(vendor,'supabase.js'));
 fs.copyFileSync(path.join(dir,'LICENSE'),path.join(vendor,'supabase-LICENSE.txt'));
 fs.writeFileSync(path.join(web,'network-config.js'),'/* Generated for this build. No production credentials. */\nglobalThis.GachaNetworkConfig=Object.freeze('+JSON.stringify(config)+');\n');
 console.log('Web ready: '+(config.enabled?'staging online enabled':'offline verification only')+'; ad-free; locally bundled Supabase client.');
}
module.exports={stageConfig,prepare};if(require.main===module){try{prepare()}catch(e){console.error(e.message);process.exitCode=1}}
