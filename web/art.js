/* Approved original artwork; load both textures atomically. */
(function(root){
 if(typeof root.Image!=='function')return;
 function load(src){return new Promise((resolve,reject)=>{const im=new root.Image();im.onload=()=>resolve(im);im.onerror=reject;im.src=src})}
 Promise.all([load('assets/machine.webp'),load('assets/capsules.webp')]).then(([machine,capsules])=>{root.GachaArt={machine,capsules}}).catch(()=>{/* retain procedural renderer if files cannot be loaded */});
})(globalThis);
