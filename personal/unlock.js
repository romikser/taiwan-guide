'use strict';
const byId=id=>document.getElementById(id);
const form=byId('unlock'),statusLine=byId('status'),frame=byId('guide'),pin=byId('pin'),submit=form.querySelector('button');
const locationKey=()=>location.hash.slice(1);
const keyOK=()=>/^[A-Za-z0-9_-]{32}$/.test(locationKey());
const enc=new TextEncoder(), decoder=new TextDecoder('utf-8',{fatal:true});
let files=null,sid=null,epoch=0;
function from64(text){const raw=atob(text);return Uint8Array.from(raw,x=>x.charCodeAt(0))}
function toHex(bytes){return Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('')}
function intro(){
 const ok=keyOK();
 form.hidden=!ok;
 byId('intro').textContent=ok?'Enter the PIN to open the guide. It’s unlocked on this device, not on a server.':'Open the full personal link you were sent. The short address by itself can’t unlock the guide.';
}
async function control(){
 const registration=await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'});
 await navigator.serviceWorker.ready;
 if(navigator.serviceWorker.controller)return;
 await new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(new Error('worker initialization')),8500);
  navigator.serviceWorker.addEventListener('controllerchange',()=>{clearTimeout(timer);resolve()},{once:true});
  if(navigator.serviceWorker.controller){clearTimeout(timer);resolve()}
 });
}
navigator.serviceWorker?.addEventListener('message',ev=>{
 const q=ev.data,port=ev.ports[0];
 if(!port||!q||q.kind!=='personal-guide-file'||!files||q.sid!==sid||typeof q.path!=='string'||!Object.hasOwn(files,q.path))return;
 const bytes=from64(files[q.path]);port.postMessage(bytes.buffer,[bytes.buffer]);
});
form.addEventListener('submit',async e=>{
 e.preventDefault();if(!keyOK()||submit.disabled)return;
 const entered=pin.value;pin.value='';submit.disabled=true;
 statusLine.textContent='Unlocking your guide…';const run=++epoch;
 try{
  if(!('serviceWorker' in navigator)||!window.DecompressionStream||!crypto.subtle){statusLine.textContent='Open this link in Safari, Chrome, or Firefox to unlock the guide.';return}
  const [meta,r]=await Promise.all([fetch('./edition.json',{cache:'no-store'}).then(x=>{if(!x.ok)throw Error('metadata');return x.json()}),fetch('./edition.bin',{cache:'no-store'})]);
  if(!r.ok||meta.version!==1)throw Error('edition');
  const material=await crypto.subtle.importKey('raw',enc.encode(locationKey()+'\n'+entered),'PBKDF2',false,['deriveKey']);
  const aes=await crypto.subtle.deriveKey({name:'PBKDF2',salt:from64(meta.salt),iterations:meta.iterations,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['decrypt']);
  let plain;
  try{plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:from64(meta.iv),additionalData:enc.encode('taiwan-personal-edition-v1')},aes,await r.arrayBuffer())}
  catch(e){statusLine.textContent=e.name==='OperationError'?'That PIN and link don’t match. Check the PIN and try again.':'Couldn’t open the encrypted file. Please reload and try again.';pin.focus();return;}
  const unpacked=await new Response(new Blob([plain]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const next=JSON.parse(decoder.decode(unpacked));
  if(!Object.hasOwn(next,'index.html'))throw Error('archive');
  await control();if(run!==epoch)return;
  files=next;sid=toHex(crypto.getRandomValues(new Uint8Array(16)));
  frame.src='content/'+sid+'/index.html';byId('reader').hidden=false;byId('welcome').hidden=true;statusLine.textContent='';
 }catch(e){if(run===epoch)statusLine.textContent='The guide couldn’t open. Try reloading, or open the link in Safari or Chrome.';console.warn('Guide could not open:',e.name,e.message)}
 finally{submit.disabled=false}
});
function lock(){
 epoch++;files=null;sid=null;frame.src='about:blank';byId('reader').hidden=true;byId('welcome').hidden=false;pin.value='';statusLine.textContent='Guide locked.';intro();if(keyOK())pin.focus();
}
byId('lock').addEventListener('click',lock);
window.addEventListener('hashchange',lock);
window.addEventListener('pagehide',()=>{files=null;sid=null});
window.addEventListener('pageshow',ev=>{if(ev.persisted)lock()});
intro();
