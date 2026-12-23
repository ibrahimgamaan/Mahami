/* المشاركة من تطبيق آخر، رسالة المتابعة، تذكير النسخة الاحتياطية، القائمة المختصرة، والإشعارات (جزء الجهاز) — مقاس جوال.
   يحتاج: محاكيات Firebase وخادماً محلياً على 5173 */
const {chromium,devices}=require('playwright');const URL0=(process.env.APP_URL||'http://127.0.0.1:5173/');const sleep=ms=>new Promise(r=>setTimeout(r,ms));const SHOT=process.env.SHOTS;
const res=[];const ok=(n,c,i='')=>res.push((c?'PASS ':'FAIL ')+n+(i!==''?' — '+i:''));
(async()=>{/* المتصفح الكامل لأن النسخة المصغرة تمنع الإشعارات دائماً */
  const b=await chromium.launch({channel:'chromium'});const errs=[];
  const open=async(tag,q='?emu&nosw',perm)=>{const c=await b.newContext({...devices['Pixel 7'],locale:'ar',permissions:perm||[]});const p=await c.newPage();p.on('pageerror',e=>errs.push(tag+': '+e.message));await p.goto(URL0+q);await p.waitForFunction(()=>window.__emu);await p.evaluate(e=>window.__emu.login(e,'I'),tag+Date.now()+'@t.com');await p.waitForFunction(()=>window.__emu.store.ready);await p.evaluate(async()=>{window.C=await import('/js/core.js');window.X=await import('/js/extra.js');C.putMeta({started:true})});return{c,p,E:(f,a)=>p.evaluate(f,a),tap:async s=>{await p.click(s);await sleep(200)},shot:n=>SHOT?p.screenshot({path:SHOT+'/'+n+'.png'}):0}};
  const run=async(n,f)=>{try{await f()}catch(e){ok(n+' scenario',false,e.message.slice(0,200))}};
  await Promise.all([
  run('share',async()=>{const {c,p,E,tap,shot}=await open('sh','?emu');await p.waitForFunction(()=>navigator.serviceWorker.controller,null,{timeout:15000});
    await E(()=>{C.put('p',{id:'p1',name:'عمق السليمانية',color:'#2563c9',createdAt:1,order:0,num:1})});
    /* كما يرسل أندرويد: نموذج POST إلى ./share، يستلمه عامل الخدمة على الجهاز */
    const net=[];c.on('response',r=>{if(/\/share$/.test(r.url())&&!r.fromServiceWorker())net.push(r.status()+' '+r.url())});let handled=0;c.on('response',r=>{if(/\/share$/.test(r.url())&&r.fromServiceWorker())handled++});
    const text='السلام عليكم\nاجتماع مع مقاول الواجهات بكرة 10 الصباح\nنراجع عينات عمق السليمانية ونعتمد اللون\nhttps://maps.example.com/x?q=1';
    const send=async t=>{
      /* إطار بلا سكربتات: يمر النموذج بعامل الخدمة كما في الواقع، دون أن يفتح التطبيق خارج وضع المحاكي */
      const r=await E(async t=>{const f=document.createElement('iframe');f.name='shf';f.setAttribute('sandbox','allow-forms allow-same-origin');document.body.append(f);const m=document.createElement('form');m.action='./share';m.method='POST';m.enctype='multipart/form-data';m.target='shf';for(const[k,v]of[['title',''],['text',t]]){const x=document.createElement('textarea');x.name=k;x.value=v;m.append(x)}document.body.append(m);const done=new Promise(r=>f.onload=()=>{if(f.contentWindow.location.pathname!=='blank')r()});m.submit();await Promise.race([done,new Promise(r=>setTimeout(r,4000))]);await new Promise(r=>setTimeout(r,200));const u=f.contentWindow.location.search+'|'+!!f.contentDocument.querySelector('#content');f.remove();m.remove();return u},t);await p.goto(URL0+'?emu&shared=1');await p.waitForSelector('#shT',{timeout:15000});await E(async()=>{window.C=await import('/js/core.js')});return r};
    const r=await send(text);ok('shared text is received and the app opens on it',r==='?shared=1|true',r);ok('the text never leaves the phone',!net.length&&handled===1,handled+' '+net.join());
    ok('title skips the greeting',await p.inputValue('#shT')==='اجتماع مع مقاول الواجهات بكرة 10 الصباح',await p.inputValue('#shT'));await shot('share');
    ok('project named in the message is suggested, not assumed',/هل تقصد عمق السليمانية/.test(await E(()=>document.querySelector('#shP').innerText)));await p.dispatchEvent('#shP [data-sg]','pointerdown');await sleep(150);
    await tap('.modal [data-y]');const t=await E(()=>Object.values(C.S.t).find(t=>/مقاول الواجهات/.test(t.title)));
    ok('saved with date, time, project, full message and link',t&&t.due===await E(()=>C.addD(C.today(),1))&&t.time==='10:00'&&t.pids[0]==='p1'&&/ونعتمد اللون/.test(t.notes)&&/السلام عليكم/.test(t.notes)&&t.links[0].u==='https://maps.example.com/x?q=1',JSON.stringify(t&&[t.title,t.due,t.time,t.pids,t.links]));
    ok('address is clean and reload does not repeat it',await E(()=>!location.search.includes('shared')&&!document.querySelector('#shT')));
    await send('مقاضي\n- خبز\n- حليب\n2) بيض');await tap('.modal [data-k=list]');await tap('.modal [data-y]');ok('several lines become a checklist',await E(()=>{const n=Object.values(C.S.n).find(n=>n.title==='مقاضي');return n?.kind==='list'&&n.items.map(i=>i.t).join()==='خبز,حليب,بيض'}),await E(()=>JSON.stringify(Object.values(C.S.n).map(n=>[n.title,n.items.map(i=>i.t)]))));
    await send('<img src=x onerror="window.__x=1"> "تجربة"\nسطر');await tap('.modal [data-k=note]');await tap('.modal [data-y]');await E(()=>{location.hash='notes'});await sleep(300);ok('shared code is shown as text, not run',!(await E(()=>window.__x)));
    await c.close()}),
  run('late',async()=>{const c=await b.newContext({...devices['Pixel 7'],locale:'ar'});const p=await c.newPage();p.on('pageerror',e=>errs.push('late: '+e.message));const mail='lt'+Date.now()+'@t.com';
    /* وصل النص قبل تسجيل الدخول، ثم أُغلق التطبيق وفُتح من جديد */
    await p.goto(URL0+'?emu&nosw');await p.waitForFunction(()=>window.__emu);await p.evaluate(async()=>(await caches.open('mahami-share')).put('./shared',new Response(JSON.stringify({title:'',text:'فاتورة الكهرباء',url:''}))));
    await p.goto(URL0+'?emu&nosw&shared=1');await p.waitForFunction(()=>window.__emu);await sleep(900);await p.goto(URL0+'?emu&nosw');await p.waitForFunction(()=>window.__emu);await p.evaluate(e=>window.__emu.login(e,'I'),mail);
    ok('text shared before signing in is not lost',await p.waitForSelector('#shT',{timeout:7000}).then(()=>p.inputValue('#shT')).catch(()=>'')==='فاتورة الكهرباء');
    const id=await p.evaluate(async()=>{const C=await import('/js/core.js');C.putMeta({started:true});return C.newTask({title:'من الإشعار'}).id});await sleep(900);await c.close();
    /* فتح من الإشعار والبيانات تتأخر في الوصول */
    const c2=await b.newContext({...devices['Pixel 7'],locale:'ar'});const q=await c2.newPage();await q.goto(URL0+'?emu&nosw&open='+id);await q.waitForFunction(()=>window.__emu);await sleep(2200);await q.evaluate(e=>window.__emu.login(e,'I'),mail);
    ok('opening from a notification waits for slow data',await q.waitForFunction(()=>/من الإشعار/.test(document.querySelector('#detail')?.innerText||document.querySelector('#detail textarea,#detail input')?.value||'')||[...document.querySelectorAll('#detail textarea,#detail input')].some(x=>x.value==='من الإشعار'),null,{timeout:8000}).then(()=>true).catch(()=>false));await c2.close()}),
  run('follow',async()=>{const {c,p,E,tap,shot}=await open('fw');
    await E(()=>{const T=C.today();C.put('p',{id:'p1',name:'عمق الربوة 2',color:'#2563c9',createdAt:1,order:0,num:1});const k=C.addPerson('خالد');C.newTask({title:'مخططات الدور الأول',status:'waiting',waitFor:'الاستشاري',scope:'some',pids:['p1'],due:C.addD(T,-2)});C.newTask({title:'اعتماد العينات',status:'waiting',waitFor:'الإستشاري',due:T});C.newTask({title:'عرض السعر',ppl:[k.id],owner:k.id});C.newTask({title:'منجزة',status:'done',done:true,waitFor:'الاستشاري'});location.hash='home'});await sleep(400);
    await tap('[data-act=follow]');const m=await p.inputValue('#fwM');ok('message lists only open items for that person',/السلام عليكم الاستشاري/.test(m)&&/1\. مخططات الدور الأول \(عمق الربوة 2\)، وكان موعدها/.test(m)&&/2\. اعتماد العينات، وموعدها اليوم/.test(m)&&!/منجزة|عرض السعر/.test(m),m.replace(/\n/g,' / '));await shot('follow');
    await E(()=>{window.open=(u)=>{window.__u=u}});await p.click('#fwT input >> nth=1');await sleep(150);await tap('.modal [data-wa]');const u=await E(()=>decodeURIComponent(window.__u||''));ok('WhatsApp opens with the chosen items',u.startsWith('https://wa.me/?text=السلام عليكم')&&/مخططات/.test(u)&&!/العينات/.test(u));
    await p.click('#fwP [data-g] >> nth=1');await sleep(150);ok('switching person rewrites the message',/السلام عليكم خالد[\s\S]*عرض السعر/.test(await p.inputValue('#fwM')));
    await E(()=>document.querySelector('.modal [data-mx]').click());
    /* القائمة المختصرة */
    await E(()=>{location.hash='today'});await sleep(300);await tap('#content .row .rmore');const x=await E(()=>[...document.querySelectorAll('.menu [data-m]')].map(b=>b.dataset.m));ok('row menu keeps postpone, move and delete only',x.every(k=>/^due:|^pickdate$|^move$|^del$/.test(k))&&x.includes('move')&&x.includes('del')&&x.some(k=>/^due:\d/.test(k)),x.join());await shot('rowmenu');await p.keyboard.press('Escape');
    const id=await E(()=>document.querySelector('#content .row').dataset.id);await p.click('#content .row .rbody');await sleep(350);const d=await E(()=>({st:document.querySelectorAll('#detail [data-act=dstatus]').length,pr:document.querySelectorAll('#detail [data-act=dpri]').length}));await tap('#detail [data-act=dmenu]');const dm=await E(()=>[...document.querySelectorAll('.menu [data-m]')].map(b=>b.dataset.m));ok('everything removed from it is inside the task',d.st>=6&&d.pr===5&&dm.includes('dup')&&dm.includes('arch'),JSON.stringify([d,dm]));
    await c.close()}),
  run('backup',async()=>{const {c,p,E,tap,shot}=await open('bk');const card=()=>E(()=>document.querySelector('#bkCard')?.innerText||'');
    await E(()=>{for(let i=0;i<9;i++)C.newTask({title:'م'+i});location.hash='today'});await E(()=>{location.hash='home'});await sleep(300);ok('no reminder for a nearly empty account',!(await card()));
    await E(()=>{C.newTask({title:'العاشرة'})});await sleep(300);ok('reminder when no backup was ever recorded',/لم تُسجَّل/.test(await card()));await shot('backup');
    await tap('[data-act=bklater]');ok('later hides it',!(await card()));await E(()=>{C.ui.bkLater=Date.now()-8*864e5;C.IO.render()});ok('and it returns after a week',!!(await card()));
    const[dl]=await Promise.all([p.waitForEvent('download'),p.click('[data-act=bknow]')]);await sleep(300);const j=JSON.parse(require('fs').readFileSync(await dl.path(),'utf8'));ok('download saves the data and hides the reminder',Object.keys(j.t).length===10&&!(await card()));
    await E(()=>{C.putMeta({bkAt:Date.now()-31*864e5});C.IO.render()});ok('returns after a month',/31 يوماً/.test(await card()),await card());await c.close()}),
  run('push',async()=>{const {c,p,E,tap,shot}=await open('pu','?emu',['notifications']);await p.waitForFunction(()=>navigator.serviceWorker.controller,null,{timeout:15000});const uid=await E(()=>window.__emu.store.user.uid);
    const D='http://127.0.0.1:8080/v1/projects/mahami-3bcf2/databases/(default)/documents/users/'+uid+'/push/main',H={Authorization:'Bearer owner','content-type':'application/json'};const raw=async()=>(await(await fetch(D,{headers:H})).json()).fields||{};
    const Q=async()=>((await raw()).queue?.arrayValue?.values||[]).map(v=>v.mapValue.fields).map(f=>[f.title.stringValue,+f.at.integerValue]);
    /* المتصفح التجريبي لا يصل إلى خدمة الدفع، فيُستبدل التسجيل وحده */
    await E(()=>{const K=new Uint8Array(65).fill(4);PushManager.prototype.getSubscription=async()=>window.__sub||null;PushManager.prototype.subscribe=async o=>{window.__opt=[o.userVisibleOnly,o.applicationServerKey.length];return window.__sub={options:{applicationServerKey:o.applicationServerKey},toJSON:()=>({endpoint:'https://fcm.googleapis.com/fcm/send/x',keys:{p256dh:'BB',auth:'AA'}}),unsubscribe:async()=>{window.__sub=null;return true}}};location.hash='settings'});await sleep(300);await tap('[data-set=notify]');
    ok('off by default',/متوقفة/.test(await E(()=>document.querySelector('#content').innerText)));await tap('[data-sa=pushon]');await sleep(500);
    ok('honest state while the service is not connected',/بانتظار ربط خدمة الإرسال/.test(await E(()=>document.querySelector('#content').innerText)));await shot('push1');
    /* الخادم يكتب المفتاح العام */
    const pub=Buffer.concat([Buffer.from([4]),Buffer.alloc(64,7)]).toString('base64url');await fetch(D+'?updateMask.fieldPaths=pub',{method:'PATCH',headers:H,body:JSON.stringify({fields:{pub:{stringValue:pub}}})});
    const w=async(f,ms=6000)=>{const t=Date.now();while(Date.now()-t<ms){if(await f())return true;await sleep(100)}return false};
    ok('no claim of being on before the service is connected',!/فُعّلت على/.test(await E(()=>document.querySelector('.toast')?.innerText||'')));ok('device registers itself once the service is up',await w(async()=>Object.keys((await raw()).subs?.mapValue?.fields||{}).length===1)&&(await E(()=>window.__opt.join()))==='true,65');await sleep(400);ok('and the page says so',/مسجّل لدى خدمة الإرسال/.test(await E(()=>document.querySelector('#content').innerText)));await shot('push2');
    const id=await E(()=>C.newTask({title:'صب السقف',due:C.addD(C.today(),1),time:'07:00',rem:[0,30]}).id);const at=await E(()=>new Date(C.addD(C.today(),1)+'T07:00:00').getTime());
    ok('reminders of a new task are scheduled',await w(async()=>{const q=await Q();return q.length===2&&q[0][1]===at-18e5&&q[1][1]===at}),JSON.stringify(await Q()));
    await E(id=>C.edit(id,t=>{t.time='09:00'}),id);ok('changing the time reschedules',await w(async()=>(await Q())[1]?.[1]===at+72e5));
    await E(id=>C.setDone(id,null,true),id);ok('finishing the task cancels them',await w(async()=>(await Q()).length===0));
    /* وصول رسالة من الخادم إلى عامل الخدمة */
    const cdp=await c.newCDPSession(p);let reg='';cdp.on('ServiceWorker.workerRegistrationUpdated',e=>{for(const r of e.registrations)if(!r.isDeleted)reg=r.registrationId});await cdp.send('ServiceWorker.enable');await w(async()=>!!reg);
    const push=o=>cdp.send('ServiceWorker.deliverPushMessage',{origin:new URL(URL0).origin,registrationId:reg,data:JSON.stringify(o)});const N=()=>E(async()=>(await(await navigator.serviceWorker.getRegistration()).getNotifications()).map(n=>[n.title,n.body,n.tag,n.silent]));
    await push({k:id+'|x|0',id,title:'صب السقف',body:'7:00 ص · الآن'});ok('push message shows the reminder',await w(async()=>(await N()).some(n=>n[0]==='صب السقف'&&n[2]==='t-'+id&&!n[3])),JSON.stringify(await N()));
    await push({k:id+'|x|0',id,title:'صب السقف',body:'7:00 ص · الآن'});await sleep(400);const n2=(await N()).filter(n=>n[2]==='t-'+id);ok('the same reminder twice stays one, silently',n2.length===1&&n2[0][3]===true,JSON.stringify(n2));
    /* تذكير وصل والتطبيق مغلق لا يتكرر عند الفتح */
    const k=await E(()=>{const d=new Date(Date.now()-12e4);const t=C.newTask({title:'وصل مغلقاً',due:C.ymd(d),time:C.pad(d.getHours())+':'+C.pad(d.getMinutes()),rem:[0]});return[C.remKey(t,0,0),t.id]});await push({k:k[0],id:k[1],title:'وصل مغلقاً',body:''});await sleep(300);await E(async()=>{for(const n of await(await navigator.serviceWorker.getRegistration()).getNotifications())n.close();document.dispatchEvent(new Event('visibilitychange'))});await sleep(900);
    ok('a reminder that arrived while closed is not repeated on opening',!(await N()).some(n=>n[0]==='وصل مغلقاً')&&!/وصل مغلقاً/.test(await E(()=>document.querySelector('.toast')?.innerText||'')),JSON.stringify(await N()));
    await tap('[data-sa=pushoff]');ok('turning it off removes the device and the schedule',await w(async()=>{const f=await raw();return f.want.booleanValue===false&&!Object.keys(f.subs?.mapValue?.fields||{}).length}));
    await c.close()}),
  ]);
  ok('no page errors',!errs.length,errs.join(' | '));console.log(res.join('\n'));const f=res.filter(r=>r.startsWith('FAIL')).length;console.log(`${res.length-f} PASS, ${f} FAIL`);await b.close();process.exit(f?1:0);
})().catch(e=>{console.error(res.join('\n'),e);process.exit(1)});
