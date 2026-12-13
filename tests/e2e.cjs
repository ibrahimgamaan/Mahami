const {chromium,devices}=require('playwright');
const URL=(process.env.APP_URL||'http://127.0.0.1:5173/')+'?emu&nosw';const OUT=__dirname+'/out/';
const res=[];const ok=(name,cond,info='')=>{res.push((cond?'PASS ':'FAIL ')+name+(info?' — '+info:''));};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function dev(b,opts,email,name,errs,tag){const c=await b.newContext({...opts,locale:'ar'});const p=await c.newPage();
  p.on('pageerror',e=>errs.push(tag+' PAGE: '+e.message));p.on('console',m=>{if(m.type()==='error'&&!/ERR_INTERNET_DISCONNECTED|net::|WebChannelConnection|Could not reach Cloud Firestore|FirebaseError: \[code=unavailable/.test(m.text()))errs.push(tag+' '+m.text())});
  await p.goto(URL);await p.waitForTimeout(1200);await p.evaluate(([e,n])=>window.__emu.login(e,n),[email,name]);await p.waitForTimeout(2500);return {c,p}}
const S=(p,f)=>p.evaluate(f);
const tasks=p=>S(p,()=>Object.values(window.__emu.S.t).map(t=>({id:t.id,title:t.title,due:t.due,time:t.time,pri:t.pri,scope:t.scope,pids:t.pids,rep:t.rep,ser:t.ser,status:t.status,done:t.done,deleted:t.deleted})));
async function waitFor(p,fn,arg,ms=8000){const t0=Date.now();while(Date.now()-t0<ms){if(await p.evaluate(fn,arg))return true;await sleep(250)}return false}
(async()=>{
  const b=await chromium.launch();const errs=[];const email='sync'+Date.now()+'@test.com';
  const A=await dev(b,{viewport:{width:1360,height:860}},email,'إبراهيم',errs,'A');
  const pa=A.p;
  // ---- parser unit tests (fixed date: Tuesday 2026-12-08)
  const pr=await pa.evaluate(async()=>{const C=await import('/js/core.js');const now=new Date(2026,11,8,9,0);const f=s=>{const r=C.parseQuick(s,now);return{t:r.title,due:r.due||'',time:r.time||'',pri:r.pri||0,rep:r.rep||'',type:r.type||'',tags:r.tags,sug:r.sug.map(x=>x.scope||x.pid)}};
    return{a:f('اتصل بالمورد غداً الساعة 10 صباحاً عاجل'),b:f('اعتماد مخطط المشروع يوم الأحد مهم'),c:f('شراء مستلزمات المنزل يوم الخميس'),d:f('متابعة المقاول كل أسبوع'),e:f('مراجعة العقد بعد يومين 4 العصر'),f:f('موعد طبيب الأسنان 15/12 9:30 مساءً'),g:f('تجديد الاستمارة سنوياً'),h:f('تقرير ٢٠/١ منخفضة')}});
  ok('parse: غداً 10 صباحاً عاجل',pr.a.t==='اتصل بالمورد'&&pr.a.due==='2026-12-09'&&pr.a.time==='10:00'&&pr.a.pri===4,JSON.stringify(pr.a));
  ok('parse: يوم الأحد مهم',pr.b.t==='اعتماد مخطط المشروع'&&pr.b.due==='2026-12-13'&&pr.b.pri===3,JSON.stringify(pr.b));
  ok('parse: الخميس + اقتراح العائلة',pr.c.due==='2026-12-10'&&pr.c.sug.includes('family'),JSON.stringify(pr.c));
  ok('parse: كل أسبوع',pr.d.rep==='weekly'&&pr.d.t==='متابعة المقاول'&&pr.d.due==='2026-12-08',JSON.stringify(pr.d));
  ok('parse: بعد يومين 4 العصر',pr.e.due==='2026-12-10'&&pr.e.time==='16:00',JSON.stringify(pr.e));
  ok('parse: موعد 15/12 9:30 مساءً',pr.f.type==='appt'&&pr.f.due==='2026-12-15'&&pr.f.time==='21:30'&&pr.f.t==='طبيب الأسنان',JSON.stringify(pr.f));
  ok('parse: سنوياً',pr.g.rep==='yearly',JSON.stringify(pr.g));
  ok('parse: أرقام عربية ٢٠/١ منخفضة',pr.h.due==='2027-01-20'&&pr.h.pri===1,JSON.stringify(pr.h));
  // ---- device A creates a project via UI and a task via quick add
  await pa.click('[data-act=blank]');await pa.fill('#pName','برج الأعمال');await pa.click('[data-save]');await pa.waitForTimeout(600);
  ok('project created + routed',(await S(pa,()=>location.hash)).startsWith('#p-'));
  await pa.fill('#qaIn','اتصل بالمورد غداً الساعة 10 صباحاً عاجل #1');await pa.press('#qaIn','Enter');await pa.waitForTimeout(500);
  let ts=await tasks(pa);const t1=ts.find(t=>t.title==='اتصل بالمورد');
  ok('quick add creates task with project/date/time/priority',!!t1&&t1.scope==='some'&&t1.pids.length===1&&t1.time==='10:00'&&t1.pri===4,JSON.stringify(t1));
  // ---- device B (phone) same account
  const B=await dev(b,devices['Pixel 7'],email,'إبراهيم',errs,'B');const pb=B.p;
  ok('B sees task created on A',await waitFor(pb,id=>!!window.__emu.S.t[id],t1.id));
  // B edits title through UI
  await pb.evaluate(()=>location.hash='all');await pb.waitForTimeout(500);
  await pb.click(`.row[data-id="${t1.id}"] .rbody`);await pb.waitForTimeout(400);
  await pb.fill('#dTitle','اتصل بالمورد بخصوص الحديد');await pb.press('#dTitle','Enter');await pb.waitForTimeout(300);
  await pb.click('#detail [data-act=close]');
  ok('A sees title edited on B',await waitFor(pa,id=>window.__emu.S.t[id]?.title==='اتصل بالمورد بخصوص الحديد',t1.id));
  await pb.screenshot({path:OUT+'e-b-all.png'});
  // ---- offline on both, concurrent edits to different fields
  await A.c.setOffline(true);await B.c.setOffline(true);await sleep(800);
  await pa.evaluate(id=>{const C=window.__emu;},t1.id);
  await pa.evaluate(async id=>{const C=await import('/js/core.js');C.edit(id,x=>x.due='2027-01-05','due')},t1.id);
  await pb.evaluate(async id=>{const C=await import('/js/core.js');C.edit(id,x=>x.pri=2,'pri')},t1.id);
  // B offline: create tasks and a note through UI
  await pb.evaluate(()=>location.hash='today');await pb.waitForTimeout(300);
  for(const x of ['مهمة دون إنترنت ١','مهمة دون إنترنت ٢ غداً']){await pb.fill('#qaIn',x);await pb.press('#qaIn','Enter');await pb.waitForTimeout(300)}
  await pb.click('[data-qm=note]');await pb.fill('#qaIn','فكرة: تحسين جدول الدفعات');await pb.press('#qaIn','Enter');await pb.waitForTimeout(300);await pb.click('[data-qm=task]');
  const syncTxt=await pb.textContent('#syncTxt');ok('offline status shown',/غير متصل/.test(syncTxt),syncTxt);
  await pb.screenshot({path:OUT+'e-b-offline.png'});
  // recurring task completed on both devices while offline
  await A.c.setOffline(false);await sleep(300);
  const rid=await pa.evaluate(async()=>{const C=await import('/js/core.js');return C.newTask({title:'تقرير أسبوعي',rep:'weekly',due:C.today(),scope:'company'}).id});
  await waitFor(pb,()=>true,null,100);await B.c.setOffline(false);
  ok('B gets recurring task',await waitFor(pb,id=>!!window.__emu.S.t[id],rid));
  await A.c.setOffline(true);await B.c.setOffline(true);await sleep(500);
  await pa.evaluate(async id=>{const C=await import('/js/core.js');C.setDone(id,null,true)},rid);
  await pb.evaluate(async id=>{const C=await import('/js/core.js');C.setDone(id,null,true)},rid);
  await sleep(500);await A.c.setOffline(false);await B.c.setOffline(false);
  await sleep(5000);
  const ta=await tasks(pa),tb=await tasks(pb);
  const m1=ta.find(t=>t.id===t1.id);ok('field-level merge keeps both offline edits',m1.due==='2027-01-05'&&m1.pri===2,JSON.stringify(m1));
  ok('offline-created tasks reached A',ta.some(t=>t.title==='مهمة دون إنترنت ١')&&ta.some(t=>t.title==='مهمة دون إنترنت ٢'));
  ok('offline note reached A',await waitFor(pa,()=>Object.values(window.__emu.S.n).some(n=>n.title==='فكرة: تحسين جدول الدفعات')));
  const series=ta.filter(t=>t.title==='تقرير أسبوعي'&&!t.deleted);
  ok('recurring completed on 2 devices → exactly one next copy',series.length===2&&series.filter(t=>!t.done).length===1,JSON.stringify(series.map(t=>[t.id,t.due,t.done])));
  ok('both devices identical',JSON.stringify(ta.map(t=>t.id+t.title+t.due+t.pri).sort())===JSON.stringify(tb.map(t=>t.id+t.title+t.due+t.pri).sort()),ta.length+' vs '+tb.length);
  ok('no duplicate titles',new Set(ta.map(t=>t.title+t.due)).size===ta.length);
  // ---- reload B (cold start from cache) shows data
  await pb.reload();await pb.waitForTimeout(3000);ok('reload keeps data',(await tasks(pb)).length===ta.length);
  // ---- detail edits: status, recurrence custom, reminders, link, steps
  await pa.evaluate(()=>location.hash='all');await pa.waitForTimeout(500);
  await pa.click(`.row[data-id="${t1.id}"] .rbody`);await pa.waitForTimeout(300);
  await pa.click('#detail [data-act=dstatus][data-v=waiting]');await pa.fill('#dWait','الاستشاري');await pa.press('#dWait','Tab');
  ok('advanced options start collapsed',await pa.evaluate(()=>!document.querySelector('#detail details[data-ds=adv]').open));
  await pa.click('#detail details[data-ds=adv] > summary');await pa.click('#detail details[data-ds=more] > summary');await pa.waitForTimeout(200);
  await pa.click('#detail [data-act=drep][data-v=days]');await pa.click('#detail [data-act=drepday][data-v="1"]');
  await pa.click('#detail [data-act=drem][data-v="60"]');
  await pa.fill('#dStep','طلب عرض سعر');await pa.press('#dStep','Enter');
  await pa.waitForTimeout(300);await pa.fill('#dLink','drive.google.com/file/abc');console.log('LINKVAL',await pa.inputValue('#dLink'));await pa.press('#dLink','Enter');await pa.waitForTimeout(500);console.log('LINKS',await pa.evaluate(id=>JSON.stringify(window.__emu.S.t[id].links),t1.id));
  await pa.screenshot({path:OUT+'e-a-detail.png'});
  const d1=await pa.evaluate(id=>window.__emu.S.t[id],t1.id);
  ok('detail edits saved',d1.status==='waiting'&&d1.waitFor==='الاستشاري'&&d1.rep==='days'&&d1.repDays.length>=1&&d1.rem.includes(60)&&d1.steps.length===1&&d1.links[0].u.startsWith('https://drive.google.com'),JSON.stringify({s:d1.status,w:d1.waitFor,r:d1.rep,rd:d1.repDays,rem:d1.rem,l:d1.links}));
  await pa.click('#detail [data-act=close]');
  // ---- row quick menu: postpone to tomorrow, then soft delete + restore
  await pa.click(`.row[data-id="${t1.id}"] .rmore`);await pa.waitForTimeout(200);await pa.screenshot({path:OUT+'e-a-menu.png'});
  await pa.click('.menu [data-m^="due:"] >> nth=1');await pa.waitForTimeout(300);
  ok('quick menu postpone',(await pa.evaluate(id=>window.__emu.S.t[id].due,t1.id))===(await pa.evaluate(async()=>{const C=await import('/js/core.js');return C.addD(C.today(),1)})));
  await pa.click(`.row[data-id="${t1.id}"] .rmore`);await pa.click('.menu [data-m=del]');await pa.waitForTimeout(300);
  ok('soft delete',!!(await pa.evaluate(id=>window.__emu.S.t[id].deleted,t1.id)));
  await pa.evaluate(()=>location.hash='trash');await pa.waitForTimeout(400);
  await pa.click(`.row[data-id="${t1.id}"] .rmore`);await pa.click('.menu [data-m=restore]');await pa.waitForTimeout(300);
  ok('restore from trash',!(await pa.evaluate(id=>window.__emu.S.t[id].deleted,t1.id)));
  // ---- bulk edit
  await pa.evaluate(()=>location.hash='today');await pa.waitForTimeout(400);
  await pa.click('[data-act=selmode]');await pa.click('#content .row >> nth=0');await pa.click('#content .row >> nth=1');
  await pa.click('.selbar [data-bulk=pri]');await pa.click('.menu [data-m="pri:3"]');await pa.waitForTimeout(300);
  ok('bulk priority',(await pa.evaluate(()=>Object.values(window.__emu.S.t).filter(t=>t.pri===3).length))>=2);
  // ---- review page decisions
  await pa.evaluate(async()=>{const C=await import('/js/core.js');C.newTask({title:'مهمة قديمة متأخرة',due:C.addD(C.today(),-3)})});
  await pa.evaluate(()=>location.hash='review');await pa.waitForTimeout(500);await pa.screenshot({path:OUT+'e-a-review.png',fullPage:true});
  const lateId=await pa.evaluate(()=>Object.values(window.__emu.S.t).find(t=>t.title==='مهمة قديمة متأخرة').id);
  await pa.click(`.dec[data-id="${lateId}"] [data-v=carry]`);await pa.waitForTimeout(300);
  ok('review: carry to next week',(await pa.evaluate(id=>window.__emu.S.t[id].due,lateId))>(await pa.evaluate(async()=>(await import('/js/core.js')).today())));
  await pa.click('[data-act=revpick][data-v=open]');await pa.waitForTimeout(200);ok('review: clickable stats list',(await pa.$$('.sec .list .row')).length>0);
  await pa.click('[data-act=revwk][data-v="-1"]');await pa.waitForTimeout(200);ok('review: previous week nav',/–/.test(await pa.textContent('.wknav b')));
  // ---- notes editor autosave
  const nidv=await pa.evaluate(()=>Object.values(window.__emu.S.n)[0].id);
  await pa.evaluate(id=>location.hash='n-'+id,nidv);await pa.waitForTimeout(400);
  await pa.click('#nBody');await pa.keyboard.type('السطر الأول');await pa.click('.ntb [data-fmt=cl]');await pa.keyboard.type('بند للمتابعة غداً');
  await pa.evaluate(()=>location.hash='notes');await pa.waitForTimeout(500);
  const nh=await pa.evaluate(id=>window.__emu.S.n[id].html,nidv);ok('note autosave on navigate (checklist)',/السطر الأول/.test(nh)&&/class="cl"/.test(nh),nh);
  ok('B receives note content',await waitFor(pb,id=>/بند للمتابعة/.test(window.__emu.S.n[id]?.html||''),nidv));
  await pa.evaluate(id=>location.hash='n-'+id,nidv);await pa.waitForTimeout(400);await pa.click('[data-act=n2t]');await pa.waitForTimeout(300);
  await pa.click('.modal [data-y]');await pa.waitForTimeout(400);
  ok('note → tasks',await pa.evaluate(id=>Object.values(window.__emu.S.t).some(t=>t.noteId===id&&t.title.includes('بند للمتابعة')),nidv));
  await pa.screenshot({path:OUT+'e-a-note.png'});
  // ---- search
  await pa.keyboard.press('Control+k');await pa.fill('#gq','الحديد');await pa.waitForTimeout(300);
  ok('global search finds task',(await pa.$$('.gres [data-gi]')).length>=1);await pa.screenshot({path:OUT+'e-a-search.png'});await pa.keyboard.press('Escape');
  // ---- calendar
  await pa.evaluate(()=>location.hash='cal');await pa.waitForTimeout(400);ok('calendar month renders events',(await pa.$$('.month .ev')).length>0);
  await pa.click('[data-act=calmode][data-v=week]');await pa.waitForTimeout(300);await pa.screenshot({path:OUT+'e-a-week.png'});
  // ---- family sharing with a third account
  await pa.evaluate(()=>{location.hash='family'});await pa.waitForTimeout(300);await pa.click('[data-act=famtab][data-v=members]');await pa.waitForTimeout(300);
  await pa.click('[data-act=famcreate]');ok('family space created',await waitFor(pa,()=>!!window.__emu.store.fam));
  const fe='wife'+Date.now()+'@test.com';
  await pa.waitForTimeout(800);await pa.screenshot({path:OUT+'e-a-fam.png'});console.log('FAMSTATE',await pa.evaluate(()=>JSON.stringify({h:location.hash,tab:document.querySelector('.tabs .on')?.textContent,err:window.__emu.store.spacesErr,fam:!!window.__emu.store.fam})));await pa.fill('#famEmail',fe);await pa.click('[data-act=faminv]');await sleep(800);
  const famTask=await pa.evaluate(async()=>{const C=await import('/js/core.js');return C.newTask({title:'شراء مستلزمات المنزل',scope:'family'}).id});
  const workCount=(await tasks(pa)).filter(t=>t.scope!=='family').length;
  const Cc=await dev(b,devices['Pixel 7'],fe,'أم محمد',errs,'C');const pc=Cc.p;
  ok('invitee sees invite',await waitFor(pc,()=>window.__emu.store.invites.length===1));
  await pc.click('[data-act=welcome-skip]').catch(()=>{});
  await pc.evaluate(async()=>{const s=await import('/js/store.js');await s.joinFamily(window.__emu.store.invites[0].id)});
  await sleep(500);console.log('CSTATE',await pc.evaluate(()=>JSON.stringify({fam:window.__emu.store.fam,err:window.__emu.store.spacesErr,fr:window.__emu.store.famReady,n:Object.keys(window.__emu.S.t).length})));
  ok('invitee sees family task',await waitFor(pc,id=>!!window.__emu.S.t[id],famTask,10000));
  ok('invitee does NOT see work tasks',(await tasks(pc)).filter(t=>t.scope!=='family').length===0,'work tasks of owner: '+workCount);
  const denied=await pc.evaluate(async uidMail=>{try{const {getFirestore}=await import('https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js');return 'n/a'}catch(e){return e.message}});
  // C completes family task → A sees
  await pc.evaluate(async id=>{const C=await import('/js/core.js');C.setDone(id,null,true)},famTask);
  ok('owner sees family task completed by member',await waitFor(pa,id=>window.__emu.S.t[id]?.done===true,famTask));
  // C shopping list
  const lid=await pc.evaluate(async()=>{const C=await import('/js/core.js');return C.newNote({title:'مقاضي',kind:'list',scope:'family',items:[{id:'a',t:'حليب',d:false}]}).id});
  ok('owner sees member shopping list',await waitFor(pa,id=>!!window.__emu.S.n[id],lid));
  await pc.evaluate(()=>{location.hash='family'});await pc.waitForTimeout(400);await pc.screenshot({path:OUT+'e-c-family.png'});
  // security: C tries to read A's private collection directly
  const uidA=await pa.evaluate(()=>window.__emu.store.user.uid);
  const sec=await pc.evaluate(async uid=>{const fs=await import('https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js');const app=(await import('https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js')).getApp();try{await fs.getDocsFromServer(fs.collection(fs.getFirestore(app),'users/'+uid+'/items'));return 'READ-ALLOWED'}catch(e){return e.code}},uidA);
  ok('rules block reading another user data',sec==='permission-denied',sec);
  console.log(res.join('\n'));console.log('ERRORS:\n'+(errs.join('\n')||'none'));
  await b.close();
})().catch(e=>{console.log(res.join('\n'));console.log('CRASH',e.message);process.exit(1)});
