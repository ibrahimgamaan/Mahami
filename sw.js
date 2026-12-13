/* مهامي: عامل الخدمة للعمل دون إنترنت والإشعارات */
const CACHE='mahami-v9';
const SHELL=['./','index.html','css/app.css?v=8','js/app.js','js/core.js','js/store.js','js/ui.js','js/pages.js','js/shared.js','manifest.webmanifest','icon.svg','favicon-32.png','icon-192.png','icon-512.png','icon-maskable-192.png','icon-maskable-512.png','apple-touch-icon.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
  if(u.origin===location.origin){
    /* الشبكة أولاً مع التحقق من الخادم في كل مرة (لا نعتمد على ذاكرة المتصفح) لتصل التحديثات فوراً، ثم النسخة المحفوظة عند انقطاع الاتصال */
    e.respondWith(Promise.race([fetch(r,{cache:'no-cache'}).then(res=>{if(res.ok){const c=res.clone();caches.open(CACHE).then(x=>x.put(r,c))}return res}),new Promise((_,rej)=>setTimeout(rej,4000))])
      .catch(()=>caches.match(r,{ignoreSearch:true}).then(m=>m||caches.match('index.html'))));
    return;
  }
  if(u.hostname==='www.gstatic.com'||u.hostname==='fonts.googleapis.com'||u.hostname==='fonts.gstatic.com'){
    e.respondWith(caches.match(r).then(m=>m||fetch(r).then(res=>{if(res.ok||res.type==='opaque'){const c=res.clone();caches.open(CACHE).then(x=>x.put(r,c))}return res})));
  }
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();const id=e.notification.data?.id;
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{
    const c=cs[0];if(c){c.focus();if(id&&id!=='test')c.postMessage({open:id});return}
    return self.clients.openWindow('./'+(id&&id!=='test'?'?open='+encodeURIComponent(id):''));
  }));
});
