/* مهامي: عامل الخدمة للعمل دون إنترنت والإشعارات */
/* الجزء الأخير بصمة محتوى الملفات، يكتبه: node tests/stamp.mjs — ويفشل الاختبار إن تغيّر ملف دون تحديثها */
const CACHE='mahami-v9-e7b41e4b';
const SHELL=['./','index.html','css/app.css?v=8','js/app.js','js/core.js','js/store.js','js/ui.js','js/pages.js','js/shared.js','manifest.webmanifest','icon.svg','favicon-32.png','icon-192.png','icon-512.png','icon-maskable-192.png','icon-maskable-512.png','apple-touch-icon.png'];
/* مكتبة Firebase والخط: روابطها ثابتة لا تتغير، فتبقى في مخزن مستقل لا يُحذف مع تحديث التطبيق */
const EXT='mahami-ext-1';
const FB='https://www.gstatic.com/firebasejs/11.10.0/firebase-';
const EXT_URLS=[FB+'app.js',FB+'auth.js',FB+'firestore.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:'reload'}))))
  .then(()=>caches.open(EXT)).then(c=>Promise.allSettled(EXT_URLS.map(async u=>{if(!await c.match(u))await c.add(new Request(u,{mode:'cors'}))})))
  .then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE&&k!==EXT).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
  if(u.origin===location.origin){
    /* ملفات النسخة كلها من المخزن دفعة واحدة: فتح فوري حتى على شبكة ضعيفة، ولا تختلط ملفات نسختين.
       التحديث يصل بتغيّر هذا الملف: تُنزّل النسخة الجديدة كاملة ثم يُعاد تحميل الصفحة تلقائياً (انظر app.js). */
    const nav=r.mode==='navigate';
    e.respondWith(caches.open(CACHE).then(c=>c.match(nav?'index.html':r,{ignoreSearch:true})).then(m=>m||fetch(r)));
    return;
  }
  if(u.hostname==='www.gstatic.com'||u.hostname==='fonts.googleapis.com'||u.hostname==='fonts.gstatic.com'){
    e.respondWith(caches.match(r).then(m=>m||fetch(r).then(res=>{if(res.ok||res.type==='opaque'){const c=res.clone();caches.open(EXT).then(x=>x.put(r,c))}return res})));
  }
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();const id=e.notification.data?.id;
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{
    const c=cs[0];if(c){c.focus();if(id&&id!=='test')c.postMessage({open:id});return}
    return self.clients.openWindow('./'+(id&&id!=='test'?'?open='+encodeURIComponent(id):''));
  }));
});
