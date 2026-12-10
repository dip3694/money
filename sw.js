// Lets Money & Wishes open without internet. Always tries the newest version first.
const CACHE='mw-offline-2';
self.addEventListener('install',e=>{
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c=>c.addAll(['./','apple-touch-icon.png?v=4','css/main.css?v=1','css/extras.css?v=1','js/data-store.js?v=1','js/app-core.js?v=1','js/app-home-lock.js?v=1','js/patch-layout.js?v=1','js/patch-entry.js?v=1','js/features-split-report.js?v=1','js/limit-account.js?v=1','js/wish-accounts.js?v=1'])).catch(()=>{}));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('mw-')&&n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',e=>{
  const r=e.request, u=new URL(r.url);
  const font=u.hostname==='fonts.googleapis.com'||u.hostname==='fonts.gstatic.com';
  if(r.method!=='GET'||(u.origin!==location.origin&&!font)) return;
  e.respondWith(
    fetch(r, r.mode==='navigate'?{cache:'no-cache'}:undefined).then(res=>{
      if(res.ok||res.type==='opaque'){ const copy=res.clone(); caches.open(CACHE).then(c=>c.put(r,copy)); }
      return res;
    }).catch(()=>caches.match(r,{ignoreSearch:true}).then(m=>m||(r.mode==='navigate'?caches.match('./'):Response.error())))
  );
});
