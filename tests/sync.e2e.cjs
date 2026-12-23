/* اختبار المزامنة: جهازان للحساب نفسه (أحدهما دون اتصال)، ترحيل عناصر العائلة، صلاحيات الحذف، التعديلات المرفوضة.
   يحتاج: محاكيات Firebase (npm run emu) وخادماً محلياً للتطبيق على 5173 (python3 -m http.server 5173) */
const {chromium}=require('playwright');
const URL=(process.env.APP_URL||'http://127.0.0.1:5173/')+'?emu&nosw';
const res=[];const ok=(name,cond,info='')=>{res.push((cond?'PASS ':'FAIL ')+name+(info?' — '+info:''))};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const NOISE=/ERR_INTERNET_DISCONNECTED|net::|WebChannelConnection|Could not reach Cloud Firestore|code=unavailable|permission-denied|Missing or insufficient permissions|PERMISSION_DENIED/;
async function dev(b,email,name,errs,tag){const c=await b.newContext({viewport:{width:1280,height:820},locale:'ar'});const p=await c.newPage();
  p.on('pageerror',e=>errs.push(tag+' PAGE: '+e.message));p.on('console',m=>{if(m.type()==='error'&&!NOISE.test(m.text()))errs.push(tag+' '+m.text())});
  await p.goto(URL);await p.waitForTimeout(1200);await p.evaluate(([e,n])=>window.__emu.login(e,n),[email,name]);
  await waitFor(p,()=>window.__emu.store.ready,null,15000);return {c,p}}
async function waitFor(p,fn,arg,ms=10000){const t0=Date.now();while(Date.now()-t0<ms){if(await p.evaluate(fn,arg))return true;await sleep(250)}return false}
const T=(p,id)=>p.evaluate(id=>JSON.parse(JSON.stringify(window.__emu.S.t[id]||null)),id);
/* قراءة مباشرة من المحاكي متجاوزة القواعد */
async function raw(path){const r=await fetch('http://127.0.0.1:8080/v1/projects/mahami-3bcf2/databases/(default)/documents/'+path,{headers:{Authorization:'Bearer owner'}});return r.status===200?r.json():null}

(async()=>{
  const b=await chromium.launch();const errs=[];const em='sy'+Date.now()+'@t.com';
  const A=await dev(b,em,'جهاز أ',errs,'A'),B=await dev(b,em,'جهاز ب',errs,'B');
  const pa=A.p,pb=B.p;const UID=await pa.evaluate(()=>window.__emu.store.user.uid);

  /* ---------- ١. تعديلات متزامنة من جهازين على حقول متقاربة ---------- */
  const ids=await pa.evaluate(async()=>{const C=await import('/js/core.js');
    const p1={id:'p1'+C.nid(),name:'مشروع ١',color:'#2563c9',createdAt:Date.now()},p2={id:'p2'+C.nid(),name:'مشروع ٢',color:'#18865a',createdAt:Date.now()+1};
    C.put('p',p1);C.put('p',p2);
    const t=C.newTask({title:'مهمة مشتركة لمشروعين',scope:'some',pids:[p1.id,p2.id],mode:'each',steps:[{id:'s0',t:'خطوة أولى',d:false}]});
    return {t:t.id,p1:p1.id,p2:p2.id}});
  ok('B receives task',await waitFor(pb,id=>!!window.__emu.S.t[id],ids.t));
  await A.c.setOffline(true);await sleep(500);
  await pa.evaluate(async x=>{const C=await import('/js/core.js');C.setDone(x.t,x.p1,true);
    C.edit(x.t,t=>{t.steps=[...t.steps,{id:'sa',t:'خطوة من أ',d:false}]},'تعديل من أ')},ids);
  await pb.evaluate(async x=>{const C=await import('/js/core.js');C.setDone(x.t,x.p2,true);
    C.edit(x.t,t=>{t.steps=[...t.steps,{id:'sb',t:'خطوة من ب',d:false}]},'تعديل من ب')},ids);
  await sleep(1500);
  const offA=await T(pa,ids.t);ok('offline device keeps its edit locally',offA.doneP?.[ids.p1]&&offA.steps.some(s=>s.id==='sa'));
  await A.c.setOffline(false);
  const merged=x=>{const t=window.__emu.S.t[x.t];return !!(t&&t.doneP?.[x.p1]&&t.doneP?.[x.p2]&&['s0','sa','sb'].every(i=>t.steps.some(s=>s.id===i))&&t.log.some(l=>l.x==='تعديل من أ')&&t.log.some(l=>l.x==='تعديل من ب'))};
  ok('A converges: both project completions, both steps, both log lines',await waitFor(pa,merged,ids,20000),JSON.stringify(await T(pa,ids.t)).slice(0,300));
  ok('B converges to the same merged task',await waitFor(pb,merged,ids,20000));
  const sv=await raw('users/'+UID+'/items/t_'+ids.t);
  ok('server copy has both completions',!!(sv&&sv.fields.doneP.mapValue.fields[ids.p1]&&sv.fields.doneP.mapValue.fields[ids.p2]));
  ok('task done for both projects',await pa.evaluate(async x=>{const C=await import('/js/core.js');return C.isDone(window.__emu.S.t[x.t])},ids));

  /* ---------- ٢. تعديل حقل مختلف من كل جهاز ---------- */
  await A.c.setOffline(true);
  await pa.evaluate(async x=>{const C=await import('/js/core.js');C.edit(x.t,t=>{t.title='عنوان من أ'})},ids);
  await pb.evaluate(async x=>{const C=await import('/js/core.js');C.edit(x.t,t=>{t.due='2027-01-05'})},ids);
  await sleep(1200);await A.c.setOffline(false);
  ok('different fields from two devices both kept',await waitFor(pb,x=>{const t=window.__emu.S.t[x.t];return t.title==='عنوان من أ'&&t.due==='2027-01-05'},ids,20000));

  /* ---------- ٣. ترحيل عناصر العائلة ---------- */
  const fam=await pa.evaluate(async()=>{const C=await import('/js/core.js');return C.newTask({title:'مهمة عائلية قبل إنشاء المساحة',scope:'family'}).id});
  await sleep(1500);
  ok('family task first saved in personal account',!!(await raw('users/'+UID+'/items/t_'+fam)));
  await pa.evaluate(async()=>{const s=await import('/js/store.js');await s.createFamily('عائلتي')});
  ok('space created',await waitFor(pa,()=>!!window.__emu.store.fam));
  ok('family task migrated to the space',await waitFor(pa,id=>window.__emu.S.t[id]?._src==='f',fam,15000));
  const sid=await pa.evaluate(()=>window.__emu.store.fam.id);
  await sleep(1500);
  const moved=await raw('spaces/'+sid+'/items/t_'+fam);
  ok('migrated copy exists on server with its creator',!!(moved&&moved.fields.cby?.stringValue));
  ok('original removed only after copy exists',!(await raw('users/'+UID+'/items/t_'+fam)));
  ok('migrated task still visible once (no duplicate)',await pa.evaluate(id=>Object.values(window.__emu.S.t).filter(t=>t.title==='مهمة عائلية قبل إنشاء المساحة').length===1,fam));

  /* ---------- ٤. صلاحيات عضو آخر ---------- */
  const em2='m'+Date.now()+'@t.com';
  await pa.evaluate(async e=>{const s=await import('/js/store.js');await s.inviteFamily(e)},em2);
  const M=await dev(b,em2,'عضو',errs,'M');const pm=M.p;
  ok('member sees invite',await waitFor(pm,()=>window.__emu.store.invites.length===1));
  await pm.evaluate(async()=>{const s=await import('/js/store.js');await s.joinFamily(window.__emu.store.invites[0].id)});
  ok('member sees family task',await waitFor(pm,id=>!!window.__emu.S.t[id],fam,15000));
  await pm.evaluate(async id=>{const C=await import('/js/core.js');C.edit(id,t=>{t.status='doing'})},fam);
  ok('member can edit owner family task',await waitFor(pa,id=>window.__emu.S.t[id]?.status==='doing',fam));
  ok('member cannot purge task created by owner',await pm.evaluate(async id=>{const s=await import('/js/store.js');return !s.canPurge(window.__emu.S.t[id])},fam));
  /* نقل العنصر لخارج المساحة من غير منشئه: يُمنع محلياً ولا يُحذف من المساحة */
  await pm.evaluate(async id=>{const C=await import('/js/core.js');C.edit(id,t=>{t.scope='personal'})},fam);
  await sleep(1500);
  ok('blocked move keeps the task in the space',!!(await raw('spaces/'+sid+'/items/t_'+fam))&&await pm.evaluate(id=>window.__emu.S.t[id]?.scope==='family',fam));
  ok('member is told why',await pm.evaluate(()=>/أنشأه غيرك/.test(window.__emu.store.err)));
  /* حفظ بدأ قبل الخطأ ونجح بعده لا يمسح رسالة الخطأ */
  const kept=await pm.evaluate(async id=>{const C=await import('/js/core.js');C.edit(id,t=>{t.notes='تعديل مسموح'});C.edit(id,t=>{t.scope='personal'});const t0=Date.now();while(window.__emu.store.pend&&Date.now()-t0<9000)await new Promise(r=>setTimeout(r,40));return[window.__emu.store.pend,window.__emu.store.err]},fam);
  ok('an earlier save finishing late does not erase the message',kept[0]===0&&/أنشأه غيرك/.test(kept[1]),kept[1]);
  /* تعديل يرفضه الخادم يُحفظ في قائمة «تعديلات لم تُحفظ» */
  await pm.evaluate(async id=>{const C=await import('/js/core.js');C.edit(id,t=>{t.cby='someone-else';t.title='تعديل مرفوض'})},fam);
  ok('rejected write is listed for retry',await waitFor(pm,()=>window.__emu.store.failed.length>0,null,15000));
  ok('rejected write reverts to server state',await waitFor(pm,id=>window.__emu.S.t[id]?.title!=='تعديل مرفوض',fam,15000));
  const fl=await pm.evaluate(()=>window.__emu.store.failed.map(f=>f.data.title));
  ok('failed entry keeps the user text',fl.includes('تعديل مرفوض'),JSON.stringify(fl));
  await pm.evaluate(async()=>{const s=await import('/js/store.js');s.dropFailed(window.__emu.store.failed[0].key)});
  ok('failed entry can be dismissed',await pm.evaluate(()=>window.__emu.store.failed.length===0));
  /* المنشئ يحذف عنصره، وغير المنشئ يحذف بعد النقل للمحذوفات */
  const own=await pm.evaluate(async()=>{const C=await import('/js/core.js');return C.newTask({title:'مهمة العضو',scope:'family'}).id});
  ok('member task created in space',await waitFor(pa,id=>!!window.__emu.S.t[id],own,15000));
  await pm.evaluate(async id=>{const C=await import('/js/core.js');C.hardDrop('t',id)},own);
  ok('creator can purge own family task',await waitFor(pa,id=>!window.__emu.S.t[id],own,15000));
  await pm.evaluate(async id=>{const C=await import('/js/core.js');C.softDelete(id)},fam);
  ok('member soft-deletes owner task',await waitFor(pa,id=>!!window.__emu.S.t[id]?.deleted,fam,15000));
  ok('after trash, member may purge',await pm.evaluate(async id=>{const s=await import('/js/store.js');return s.canPurge(window.__emu.S.t[id])},fam));

  /* إزالة العضو: تختفي مهام المساحة عنده مع تفسير، وتبقى عند صاحبها وتبقى مهام العضو الخاصة */
  const mine=await pm.evaluate(async()=>{const C=await import('/js/core.js');return C.newTask({title:'خاصة بالعضو',scope:'personal'}).id});await sleep(600);
  const keep=await pa.evaluate(async()=>{const C=await import('/js/core.js');return C.newTask({title:'تبقى للمالك',scope:'family'}).id});await waitFor(pm,id=>!!window.__emu.S.t[id],keep,15000);
  const mu=await pm.evaluate(()=>window.__emu.store.user.uid);await pa.evaluate(async([u,e])=>{const s=await import('/js/store.js');await s.removeMember(u,e)},[mu,em2]);
  ok('removed member loses family tasks only',await waitFor(pm,([k,m])=>!window.__emu.S.t[k]&&!!window.__emu.S.t[m],[keep,mine],15000)&&await pa.evaluate(id=>!!window.__emu.S.t[id],keep));
  ok('and is told he is no longer a member',await waitFor(pm,()=>/لم تعد عضواً/.test(document.querySelector('#banner').innerText)));

  ok('no page errors',!errs.length,errs.join(' | '));
  console.log(res.join('\n'));const f=res.filter(r=>r.startsWith('FAIL')).length;console.log(`${res.length-f} PASS, ${f} FAIL`);
  await b.close();process.exit(f?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
