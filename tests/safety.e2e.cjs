/* حماية البيانات من الواجهة (مقاس جوال): الاستيراد، المحذوفات، حذف المشروع، الكتابة أثناء المزامنة، الإضافة المتتالية.
   يحتاج: محاكيات Firebase (npm run emu) وخادماً محلياً على 5173 */
const {chromium,devices}=require('playwright');
const URL=(process.env.APP_URL||'http://127.0.0.1:5173/')+'?emu&nosw';const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const res=[];const ok=(n,c,i='')=>res.push((c?'PASS ':'FAIL ')+n+(i!==''?' — '+i:''));const SHOT=process.env.SHOTS;
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({...devices['Pixel 7'],locale:'ar'});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  const E=(f,a)=>p.evaluate(f,a);const shot=n=>SHOT?p.screenshot({path:SHOT+'/'+n+'.png'}):0;
  await p.goto(URL+'#home');await p.waitForFunction(()=>window.__emu);await E(e=>window.__emu.login(e,'I'),'sf'+Date.now()+'@t.com');await p.waitForFunction(()=>window.__emu.store.ready);
  await E(async()=>{window.C=await import('/js/core.js');window.P=await import('/js/pages.js');window.C.putMeta({started:true})});
  const go=async h=>{await E(h=>{location.hash=h},h);await sleep(250)};const tap=async s=>{await p.click(s);await sleep(250)};
  const toast=()=>E(()=>document.querySelector('.toast')?.innerText||'');
  /* ---------- الاستيراد ---------- */
  const ids=await E(()=>{const a=C.newTask({title:'مهمة أ'}).id,c=C.newTask({title:'مهمة ب'}).id;window.bk=JSON.stringify({p:C.S.p,t:C.S.t,n:{},meta:{}});return[a,c]});await sleep(50);
  await E(([a,c])=>{C.edit(a,t=>{t.title='مهمة أ معدلة';t.notes='عمل يومين'});C.hardDrop('t',c)},ids);
  const imp=async(txt)=>{await E(x=>{P.importDialog();document.querySelector('#impTx').value=x},txt);await tap('.modal [data-go]')};
  await imp(await E(()=>window.bk));ok('import asks before replacing newer edits',await E(()=>!!document.querySelector('.modal [data-keep]')));await shot('import');
  await tap('.modal [data-keep]');ok('keep: newer edit stays, missing task is added',await E(([a,c])=>C.S.t[a].title==='مهمة أ معدلة'&&!!C.S.t[c],ids));
  await imp(await E(()=>window.bk));await tap('.modal [data-over]');ok('replace: file version is used when chosen',await E(([a])=>C.S.t[a].title==='مهمة أ',ids));
  await tap('.toast [data-u]');ok('import can be undone',await E(([a])=>C.S.t[a].title==='مهمة أ معدلة'&&C.S.t[a].notes==='عمل يومين',ids));
  await imp(JSON.stringify({p:{},t:{bad1:{id:'bad1',title:'تالفة',steps:'x',links:[{u:'javascript:alert(1)',n:'x'}],pids:null,log:5,rem:{}}},n:{}}));
  ok('malformed task from a file is repaired, unsafe link dropped',await E(()=>{const t=C.S.t.bad1;return t&&!(t.links||[]).length&&!t.steps}));
  await go('all');await E(()=>document.querySelector('[data-id=bad1] .rbody').click());await sleep(300);ok('and it opens without errors',await E(()=>!!document.querySelector('#detail'))&&!errs.length,errs.join('|'));await E(()=>document.querySelector('#detail [data-act=close]').click());await sleep(300);
  /* ---------- الملاحظات في المحذوفات ---------- */
  const nid=await E(()=>C.newNote({title:'ملاحظة مهمة',html:'<p>نص</p>'}).id);await go('n-'+nid);await tap('[data-act=nmenu]');await tap('.menu [data-m=del]');
  ok('deleted note goes to trash',await E(id=>!!C.S.n[id]?.deleted,nid));await go('notes');ok('and leaves the notes list',!(await E(()=>document.querySelector('#content').innerText.includes('ملاحظة مهمة'))));
  await go('trash');ok('trash lists the note',await E(()=>document.querySelector('#content').innerText.includes('ملاحظة مهمة')));await shot('trash');
  await tap('[data-act=nrestore]');ok('note is restored',await E(id=>!C.S.n[id].deleted,nid));
  await E(id=>C.editN(id,n=>n.deleted=Date.now()),nid);await sleep(200);await tap('[data-act=emptytrash]');await tap('.modal [data-y]');ok('emptying trash purges notes too',await E(id=>!C.S.n[id],nid));
  /* ---------- حذف المشروع ---------- */
  const pr=await E(()=>{const mk=(n,i)=>{const o={id:C.nid(),name:n,color:'#2563c9',createdAt:Date.now()+i,order:i,num:i+1};C.put('p',o);return o.id};const a=mk('عمق الربوة 2',0),c=mk('عمق السليمانية',1);
    return{a,c,own:C.newTask({title:'خاصة',scope:'some',pids:[a]}).id,sh:C.newTask({title:'مشتركة',scope:'some',pids:[a,c],mode:'each'}).id}});
  const del=async()=>{await E(id=>P.projectDialog(C.S.p[id]),pr.a);await tap('.modal [data-del]');await tap('.modal [data-y]')};
  await del();ok('project deleted with its own task',await E(x=>!C.S.p[x.a]&&!!C.S.t[x.own].deleted&&C.S.t[x.sh].pids.length===1,pr));ok('undo is offered',/تراجع/.test(await toast()));
  await tap('.toast [data-u]');ok('undo restores project, its task and the shared link',await E(x=>C.S.p[x.a]?.name==='عمق الربوة 2'&&!C.S.t[x.own].deleted&&C.S.t[x.sh].pids.includes(x.a),pr));
  await del();await go('trash');await E(id=>document.querySelector('[data-id="'+id+'"] .rmore').click(),pr.own);await sleep(200);await tap('.menu [data-m=restore]');
  ok('restoring a task of a deleted project moves it to company tasks',await E(x=>C.S.t[x.own].scope==='company'&&!C.S.t[x.own].deleted,pr),await toast());
  /* ---------- الكتابة أثناء وصول تحديثات ---------- */
  await go('settings');await tap('[data-set=people]');
  for(const n of ['خالد','سعد']){await p.fill('#pplNew',n);await tap('[data-sa=ppadd]');await sleep(500)}
  ok('two people added in a row, field empty and focused',await E(()=>{const n=C.S.meta.people.map(x=>x.name);const i=document.querySelector('#pplNew');return n.includes('خالد')&&n.includes('سعد')&&i.value===''&&document.activeElement===i}));
  await p.type('#pplNew','المدير الم');await E(id=>{C.edit(id,t=>{t.notes='من جهاز آخر'},null,true)},ids[0]);await sleep(900);await p.type('#pplNew','الي');
  ok('typed text survives a sync update',await E(()=>document.querySelector('#pplNew').value)==='المدير المالي',await E(()=>document.querySelector('#pplNew').value));
  /* ---------- التقويم: عدة إضافات متتالية ---------- */
  await go('cal');await tap('[data-act=caladd]');const day=await E(()=>document.querySelector('[data-act=caladd]').dataset.v);
  for(const x of ['صب السقف 7 الصباح','زيارة الموقع 4 العصر']){await p.fill('#cdIn',x);await tap('.modal [data-y]')}
  ok('calendar dialog stays open for several tasks',await E(()=>!!document.querySelector('#cdIn')&&document.querySelector('#cdIn').value===''));
  ok('both tasks saved on that day with their times',await E(d=>{const g=n=>Object.values(C.S.t).find(t=>t.title===n);const a=g('صب السقف'),c=g('زيارة الموقع');return a?.due===d&&a.time==='07:00'&&c?.due===d&&c.time==='16:00'},day));
  await p.fill('#cdIn','اتصال بالمورد العصر');await tap('.modal [data-y]');ok('calendar add asks which hour',await E(()=>!!document.querySelector('.modal [data-ans]')));await shot('caladd');
  await p.dispatchEvent('.modal [data-ans=slot]','pointerdown');await tap('.modal [data-y]');ok('and saves the chosen hour',await E(()=>Object.values(C.S.t).find(t=>t.title==='اتصال بالمورد')?.time)==='15:30');
  await tap('.modal [data-n]');
  /* ---------- مسح البيانات دون اتصال ---------- */
  await go('settings');await tap('[data-set=privacy]');await ctx.setOffline(true);await tap('[data-sa=wipe]');await shot('wipe');await p.fill('#wipeIn','احذف');await tap('.modal [data-y]');
  ok('wipe refuses to run offline and says why',/اتصال/.test(await toast())&&await E(()=>Object.keys(C.S.t).length>0),await toast());await ctx.setOffline(false);
  ok('no page errors',!errs.length,errs.join('|'));
  /* ---------- شاشة ٣٦٠ بكسل مع اسم مشروع طويل ومزامنة جارية ---------- */
  const c3=await b.newContext({viewport:{width:360,height:740},isMobile:true,hasTouch:true,locale:'ar'});const p3=await c3.newPage();const e3=[];p3.on('pageerror',e=>e3.push(e.message));await p3.goto(URL+'#today');await p3.waitForFunction(()=>window.__emu);await p3.evaluate(e=>window.__emu.login(e,'I'),'s3'+Date.now()+'@t.com');await p3.waitForFunction(()=>window.__emu.store.ready);
  await p3.evaluate(async()=>{const C=await import('/js/core.js');C.putMeta({started:true});C.put('p',{id:'pl',name:'مشروع عمق السليمانية Tower B المرحلة الثانية من التطوير العقاري',color:'#2563c9',createdAt:1,order:0,num:1});C.newTask({title:'مهمة',scope:'some',pids:['pl'],due:C.today()});C.newTask({title:'متأخرة',due:C.addD(C.today(),-3)});location.hash='today'});await sleep(400);
  const g=await p3.evaluate(()=>{window.__emu.store.pend++;document.querySelector('#msync').hidden=false;document.querySelector('#msDot').className='sd busy';document.querySelector('#msTxt').textContent='مزامنة…';const R=e=>e.getBoundingClientRect();const k=[...document.querySelectorAll('#vSub>*')].map(R);let over=false;for(let i=1;i<k.length;i++)if(k[i].right>k[i-1].left+1)over=true;const ct=[...document.querySelectorAll('.row .ct')].find(x=>x.textContent.length>40);const row=R(ct.closest('.rbody'));window.__emu.store.pend--;return{over,cut:R(ct).left<row.left-1,dots:ct.scrollWidth>ct.clientWidth}});
  ok('360px: header line not garbled while syncing',!g.over,JSON.stringify(g));ok('360px: long project name shortened with dots, not cut',!g.cut&&g.dots);if(SHOT)await p3.screenshot({path:SHOT+'/sm-fixed.png'});
  /* ---------- توقف مكتبة المزامنة: رسالة صريحة بدل انتظار بلا نهاية ---------- */
  await p3.evaluate(async()=>{const C=await import('/js/core.js');Storage.prototype.setItem=function(){throw new DOMException('full','QuotaExceededError')};C.newTask({title:'أثناء الخلل'})});
  await p3.waitForFunction(()=>/توقفت المزامنة/.test(document.querySelector('#banner').innerText),null,{timeout:9000}).catch(()=>{});
  ok('a stopped sync library is announced with a reopen button',await p3.evaluate(()=>!!document.querySelector('#banner [data-act=reopen]')),e3.length+' internal errors');
  console.log(res.join('\n'));const f=res.filter(r=>r.startsWith('FAIL')).length;console.log(`${res.length-f} PASS, ${f} FAIL`);await b.close();process.exit(f?1:0);
})().catch(e=>{console.error(res.join('\n'),'\n',e.message);process.exit(1)});
