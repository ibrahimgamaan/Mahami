/* مهامي: عامل الخدمة للعمل دون إنترنت والإشعارات */
/* الجزء الأخير بصمة محتوى الملفات، يكتبه: node tests/stamp.mjs — ويفشل الاختبار إن تغيّر ملف دون تحديثها */
const CACHE='mahami-v9-37ec0be5';
const SHELL=['./','index.html','css/app.css?v=8','js/app.js','js/core.js','js/store.js','js/ui.js','js/pages.js','js/shared.js','js/extra.js','manifest.webmanifest','icon.svg','favicon-32.png','icon-192.png','icon-512.png','icon-maskable-192.png','icon-maskable-512.png','apple-touch-icon.png'];
/* مكتبة Firebase والخط: روابطها ثابتة لا تتغير، فتبقى في مخزن مستقل لا يُحذف مع تحديث التطبيق */
const EXT='mahami-ext-1';
const FB='https://www.gstatic.com/firebasejs/11.10.0/firebase-';
const EXT_URLS=[FB+'app.js',FB+'auth.js',FB+'firestore.js'];
/* مخزنان صغيران مشتركان مع التطبيق: نص وصل بالمشاركة، والتذكيرات التي عُرضت */
const SHARE='mahami-share',FIRED='mahami-fired';
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:'reload'}))))
  .then(()=>caches.open(EXT)).then(c=>Promise.allSettled(EXT_URLS.map(async u=>{if(!await c.match(u))await c.add(new Request(u,{mode:'cors'}))})))
  .then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>![CACHE,EXT,SHARE,FIRED].includes(k)).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request;const u=new URL(r.url);
  /* نص مشارَك من تطبيق آخر: يبقى على الجهاز ولا يُرسل إلى أي خادم */
  if(r.method==='POST'&&u.origin===location.origin&&u.pathname.endsWith('/share')){
    e.respondWith((async()=>{try{const f=await r.formData();const g=k=>{const v=f.get(k);return typeof v==='string'?v.slice(0,20000):''};
      await (await caches.open(SHARE)).put('./shared',new Response(JSON.stringify({title:g('title'),text:g('text'),url:g('url')})))}catch(x){}
      return Response.redirect('./?shared=1',303)})());return}
  if(r.method!=='GET')return;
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
/* تذكير من خدمة الإرسال والتطبيق مغلق. إن كان التطبيق قد عرضه قبل لحظات يتحدث بصمت بدل أن يرن مرتين */
self.addEventListener('push',e=>{
  let d={};try{d=e.data.json()}catch(x){}
  e.waitUntil((async()=>{let seen=false;
    if(d.k)try{const c=await caches.open(FIRED),u=new URL('./fired/'+encodeURIComponent(d.k),self.registration.scope).href;seen=!!await c.match(u);await c.put(u,new Response(String(Date.now())))}catch(x){}
    await self.registration.showNotification(d.title||'مهامي',{body:d.body||'',tag:'t-'+(d.id||'push'),data:{id:d.id||'test',k:d.k},icon:'icon-192.png',badge:'icon-192.png',dir:'rtl',lang:'ar',renotify:!seen,silent:seen})})());
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();const id=e.notification.data?.id;
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{
    const c=cs[0];if(c){c.focus();if(id&&id!=='test')c.postMessage({open:id});return}
    return self.clients.openWindow('./'+(id&&id!=='test'?'?open='+encodeURIComponent(id):''));
  }));
});
