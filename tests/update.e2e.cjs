/* عامل الخدمة والتحديث: فتح دون اتصال، شبكة متصلة لا تستجيب، تحديث يختلط فيه ملف قديم، تحديث أثناء الكتابة.
   يحتاج: محاكيات Firebase (npm run emu). يشغّل خوادم ملفات خاصة به على 5181-5184 */
const http=require('http'),fs=require('fs'),path=require('path'),os=require('os');const {chromium,devices}=require('playwright');
const ROOT=path.join(__dirname,'..');const sleep=ms=>new Promise(r=>setTimeout(r,ms));const SHOT=process.env.SHOTS;
const res=[];const ok=(n,c,i='')=>res.push((c?'PASS ':'FAIL ')+n+(i!==''?' — '+i:''));
const T={'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
/* خادم بلا ذاكرة مؤقتة، كفتح التطبيق بعد انتهاء مهلة GitHub Pages */
function serve(port,dir){const s={dir,delay:()=>0};s.h=http.createServer(async(q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u==='/')u='/index.html';const d=s.delay(u);if(d)await sleep(d);const f=path.join(s.dir,u);if(!f.startsWith(s.dir)||!fs.existsSync(f)){r.writeHead(404);return r.end()}
  r.writeHead(200,{'content-type':T[path.extname(f)]||'text/plain','cache-control':'max-age=0'});r.end(fs.readFileSync(f))}).listen(port,'127.0.0.1');s.stop=()=>{s.h.close();s.h.closeAllConnections()};return s}
function variant(edit){const d=fs.mkdtempSync(path.join(os.tmpdir(),'mahami-'));for(const f of ['index.html','sw.js','manifest.webmanifest','icon.svg','favicon-32.png','icon-192.png','icon-512.png','icon-maskable-192.png','icon-maskable-512.png','apple-touch-icon.png','js','css'])fs.cpSync(path.join(ROOT,f),path.join(d,f),{recursive:true});edit(d);return d}
const rw=(d,f,fn)=>fs.writeFileSync(path.join(d,f),fn(fs.readFileSync(path.join(d,f),'utf8')));
const started=p=>p.evaluate(()=>!!window.__emu&&!!document.querySelector('#content')?.innerText.trim()&&!document.querySelector('#content [onclick]')).catch(()=>false);
const until=async(f,ms)=>{const t=Date.now();while(Date.now()-t<ms){if(await f())return Date.now()-t||1;await sleep(80)}return 0};
const ready=async p=>{await until(()=>started(p),15000);await p.waitForFunction(()=>navigator.serviceWorker.controller,{},{timeout:15000});await sleep(1200)};
(async()=>{const b=await chromium.launch();const dirs=[];
  const run=async(port,dir,fn)=>{const s=serve(port,dir),c=await b.newContext({...devices['Pixel 7'],locale:'ar'});try{const p=await c.newPage();await p.goto('http://127.0.0.1:'+port+'/?emu');await ready(p);await fn(s,c,p)}catch(e){ok('scenario on '+port,false,e.message.slice(0,160))}finally{await c.close();s.stop()}};
  /* النسخة السابقة: عاملها يجلب من الشبكة أولاً ملفاً ملفاً، وملف core.js فيها ينقصه تصدير تحتاجه الجديدة */
  const old=variant(d=>{fs.writeFileSync(path.join(d,'sw.js'),`const CACHE='mahami-v8';const SHELL=['./','index.html','css/app.css','js/app.js','js/core.js','js/store.js','js/ui.js','js/pages.js','js/shared.js'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())));self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{const r=e.request;if(new URL(r.url).origin!==location.origin)return;e.respondWith(Promise.race([fetch(r,{cache:'no-cache'}),new Promise((_,j)=>setTimeout(j,4000))]).catch(()=>caches.match(r,{ignoreSearch:true})))});`);
    rw(d,'js/core.js',s=>s.replace('export function applyAnswers','function applyAnswers'));for(const f of ['js/pages.js','js/app.js','js/extra.js'])rw(d,f,s=>s.replace('parseQuick,applyAnswers,','parseQuick,').replace(/C\.applyAnswers\(/g,'((r)=>r)(').replace(/=applyAnswers\(/g,'=((r)=>r)('))});
  const next=variant(d=>{rw(d,'js/app.js',s=>s+'\nwindow.__ver=2;');rw(d,'sw.js',s=>s.replace(/(mahami-v\d+)-[0-9a-f]{8}/,'$1-22222222'))});dirs.push(old,next);
  await Promise.all([
    run(5181,ROOT,async(s,c,p)=>{await c.setOffline(true);await p.reload({waitUntil:'commit'}).catch(()=>{});const t=await until(()=>started(p),8000);ok('opens offline after the first visit',t>0,t+' ms')}),
    run(5182,ROOT,async(s,c,p)=>{s.delay=()=>20000;const t0=Date.now();await p.reload({waitUntil:'commit'});await until(()=>started(p),20000);const t=Date.now()-t0;ok('opens within 2s on a connected but dead network',t<2000,t+' ms')}),
    run(5183,old,async(s,c,p)=>{s.dir=ROOT;s.delay=u=>u.endsWith('/core.js')?6000:0;await p.reload({waitUntil:'commit'});await sleep(5200);
      const m=await p.evaluate(()=>document.querySelector('#content')?.innerText||'');if(SHOT)await p.screenshot({path:SHOT+'/upgrade.png'});ok('mixed versions: a message is shown, not a blank page',/تجهيز/.test(m)||await started(p),m.slice(0,40));
      const t=await until(()=>started(p),25000);ok('and the app recovers by itself',t>0,t+' ms')}),
    run(5184,ROOT,async(s,c,p)=>{await p.evaluate(()=>window.__emu.login('up'+Date.now()+'@t.com','I'));await p.waitForFunction(()=>window.__emu.store.ready);await p.evaluate(async()=>{const C=await import('/js/core.js');C.putMeta({started:true});C.newTask({title:'مهمة'})});await sleep(700);
      await p.evaluate(()=>{location.hash='today'});await sleep(300);await p.fill('#qaIn','مراجعة عقد طويل');s.dir=next;await p.evaluate(async()=>{await (await navigator.serviceWorker.getRegistration()).update()});await sleep(5000);
      ok('update does not reload while typing',await p.evaluate(()=>document.querySelector('#qaIn').value==='مراجعة عقد طويل'&&!window.__ver));
      /* الانتقال إلى تطبيق آخر أثناء الكتابة لا يمسح النص */
      await p.evaluate(()=>{Object.defineProperty(document,'hidden',{get:()=>true,configurable:true});document.dispatchEvent(new Event('visibilitychange'))});await sleep(1200);
      ok('nor when switching to another app mid-sentence',await p.evaluate(()=>document.querySelector('#qaIn').value==='مراجعة عقد طويل'&&!window.__ver).catch(()=>false));
      await p.fill('#qaIn','');ok('update applies once typing is done',await until(()=>p.evaluate(()=>window.__ver===2).catch(()=>false),9000)>0);
      ok('data still there after the update',await until(()=>p.evaluate(()=>Object.values(window.__emu.S.t).some(t=>t.title==='مهمة')).catch(()=>false),8000)>0)}),
  ]);
  for(const d of dirs)fs.rmSync(d,{recursive:true,force:true});
  console.log(res.join('\n'));const f=res.filter(r=>r.startsWith('FAIL')).length;console.log(`${res.length-f} PASS, ${f} FAIL`);await b.close();process.exit(f?1:0);
})().catch(e=>{console.error(res.join('\n'),e);process.exit(1)});
