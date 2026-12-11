'use strict';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',ev=>ev.waitUntil(self.clients.claim()));
const scopeURL=new URL(self.registration.scope);
const base=scopeURL.pathname+'content/';
const mime={html:'text/html; charset=utf-8',js:'application/javascript; charset=utf-8',css:'text/css; charset=utf-8',json:'application/json; charset=utf-8',csv:'text/csv; charset=utf-8',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',svg:'image/svg+xml'};
function locked(){
 return new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex,nofollow"><title>Guide locked</title><h1>Guide locked</h1><p>Open the full personal link and enter the PIN.</p>',{status:404,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
}
async function readFile(sid,path){
 const tabs=(await self.clients.matchAll({type:'window',includeUncontrolled:true})).filter(c=>{
   const u=new URL(c.url);
   return u.origin===scopeURL.origin&&(u.pathname===scopeURL.pathname||u.pathname===scopeURL.pathname+'index.html');
 });
 if(!tabs.length)return null;
 return new Promise(resolve=>{
  let done=false;const ports=[];
  const end=value=>{if(done)return;done=true;clearTimeout(timer);ports.forEach(p=>p.close());resolve(value)};
  const timer=setTimeout(()=>end(null),1500);
  for(const tab of tabs){const pair=new MessageChannel();ports.push(pair.port1);pair.port1.onmessage=e=>{if(e.data instanceof ArrayBuffer)end(e.data)};tab.postMessage({kind:'personal-guide-file',sid,path},[pair.port2]);}
 });
}
self.addEventListener('fetch',ev=>{
 const url=new URL(ev.request.url);
 if(url.origin!==scopeURL.origin||!url.pathname.startsWith(base))return;
 ev.respondWith((async()=>{
  const parts=url.pathname.slice(base.length).match(/^([a-f0-9]{32})\/([A-Za-z0-9._/-]+)$/);
  if(!parts||ev.request.method!=='GET'||parts[2].split('/').some(s=>!s||s==='.'||s==='..'))return locked();
  const typ=mime[parts[2].split('.').pop()];if(!typ)return locked();
  const bytes=await readFile(parts[1],parts[2]);if(!bytes)return locked();
  return new Response(bytes,{headers:{'Content-Type':typ,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex,nofollow'}});
 })());
});
