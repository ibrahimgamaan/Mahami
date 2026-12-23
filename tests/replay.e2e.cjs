/* إنشاء لم يصل تأكيد حفظه: يُغلق الجهاز أ فور الحفظ، ثم يعدّل الجهاز ب العنصر، ثم يُفتح أ من جديد.
   يجب ألا يمحو أ تعديل ب. ويغطي أيضاً الإضافة المتزامنة لقائمة الأشخاص.
   يحتاج: محاكيات Firebase (npm run emu) وخادماً محلياً على 5173 */
const {chromium}=require('playwright');
const URL=(process.env.APP_URL||'http://127.0.0.1:5173/')+'?emu&nosw';
const res=[];const ok=(n,c,i='')=>res.push((c?'PASS ':'FAIL ')+n+(i?' — '+i:''));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const until=async(f,ms=12000)=>{const t=Date.now();while(Date.now()-t<ms){if(await Promise.resolve(f()).catch(()=>0))return true;await sleep(40)}return false};
const raw=async p=>{const r=await fetch('http://127.0.0.1:8080/v1/projects/mahami-3bcf2/databases/(default)/documents/'+p,{headers:{Authorization:'Bearer owner'}});return r.ok?r.json():null};
async function open(c,em){const p=await c.newPage();await p.goto(URL);await p.waitForFunction(()=>window.__emu);if(em)await p.evaluate(e=>window.__emu.login(e,'اسم'),em);
  await until(()=>p.evaluate(()=>window.__emu.store.ready),20000);return p}
const mk=(p,o)=>p.evaluate(async o=>{const C=await import('/js/core.js');return C.newTask(o).id},o);
const ed=(p,id,o)=>p.evaluate(async([id,o])=>{const C=await import('/js/core.js');C.edit(id,t=>Object.assign(t,o),'تعديل')},[id,o]);
const idle=p=>until(()=>p.evaluate(()=>window.__emu.store.pend===0));
(async()=>{
  const b=await chromium.launch();const em='rp'+Date.now()+'@t.com';
  const ca=await b.newContext(),cb=await b.newContext();const pb=await open(cb,em);let pa=await open(ca,em);
  const uid=await pb.evaluate(()=>window.__emu.store.user.uid);
  /* ---------- مهمة شخصية ---------- */
  for(let i=0;i<3;i++){
    const id=await mk(pa,{title:'أصل',notes:'أصل'});await until(()=>raw('users/'+uid+'/items/t_'+id));await pa.close();
    await until(()=>pb.evaluate(id=>!!window.__emu.S.t[id],id));await ed(pb,id,{title:'عُدّل من ب',due:'2027-03-01'});await idle(pb);
    pa=await open(ca);await sleep(1800);const f=(await raw('users/'+uid+'/items/t_'+id)).fields;
    ok('personal task: edit from the other device survives reopening #'+(i+1),f.title.stringValue==='عُدّل من ب'&&f.due.stringValue==='2027-03-01',f.title.stringValue);
    ok('  reopened device shows the edit',await until(()=>pa.evaluate(id=>window.__emu.S.t[id]?.title==='عُدّل من ب',id),5000));
  }
  /* إنشاء ثم تعديل من الجهاز نفسه دون تأكيد: يصلان معاً */
  const q=await mk(pa,{title:'س'});await ed(pa,q,{title:'س٢',pri:3});await until(()=>raw('users/'+uid+'/items/t_'+q));await pa.close();pa=await open(ca);
  ok('create + own edit both reach the server',await until(async()=>{const d=await raw('users/'+uid+'/items/t_'+q);return d.fields.title.stringValue==='س٢'&&!d.fields._new}));
  ok('marker never leaks into app data',await pa.evaluate(()=>!Object.values(window.__emu.S.t).some(t=>'_new' in t)&&!('_new' in window.__emu.S.meta)));
  /* ---------- مساحة العائلة ---------- */
  await pa.evaluate(async()=>{const s=await import('/js/store.js');await s.createFamily('عائلتي')});await until(()=>pa.evaluate(()=>window.__emu.store.famReady));
  const em2='rm'+Date.now()+'@t.com';await pa.evaluate(async e=>{const s=await import('/js/store.js');await s.inviteFamily(e)},em2);
  const sid=await pa.evaluate(()=>window.__emu.store.fam.id);
  const cm=await b.newContext();const pm=await open(cm,em2);await until(()=>pm.evaluate(()=>window.__emu.store.invites.length));
  await pm.evaluate(async()=>{const s=await import('/js/store.js');await s.joinFamily(window.__emu.store.invites[0].id)});await until(()=>pm.evaluate(()=>window.__emu.store.famReady));
  ok('space marker removed by first invite',!(await raw('spaces/'+sid)).fields._new);
  const fid=await mk(pa,{title:'عائلية',scope:'family'});await until(()=>raw('spaces/'+sid+'/items/t_'+fid));await pa.close();
  await until(()=>pm.evaluate(id=>!!window.__emu.S.t[id],fid));await ed(pm,fid,{status:'done',done:true});await idle(pm);
  pa=await open(ca);await sleep(1800);
  ok('family task: member completion survives',(await raw('spaces/'+sid+'/items/t_'+fid)).fields.status.stringValue==='done');
  ok('no error shown for the harmless late create',await pa.evaluate(()=>!window.__emu.store.err&&!window.__emu.store.failed.length));
  /* ترحيل مهمة لها نسخة سابقة في المساحة: تبقى النسخة الأحدث ولا يتكرر الترحيل */
  const now=Date.now();
  const put=(path,o)=>fetch('http://127.0.0.1:8080/v1/projects/mahami-3bcf2/databases/(default)/documents/'+path,{method:'PATCH',headers:{Authorization:'Bearer owner','Content-Type':'application/json'},body:JSON.stringify({fields:Object.fromEntries(Object.entries(o).map(([k,v])=>[k,typeof v==='number'?{integerValue:String(v)}:{stringValue:v}]))})});
  await put('spaces/'+sid+'/items/t_dup1',{id:'dup1',title:'نسخة المساحة الأحدث',scope:'family',cby:uid,status:'new',pv:2,pri:0,updatedAt:now});
  await put('users/'+uid+'/items/t_dup1',{id:'dup1',title:'نسخة شخصية أقدم',scope:'family',status:'new',pv:2,pri:0,updatedAt:now-9e6});
  ok('stale personal duplicate is removed',await until(async()=>!(await raw('users/'+uid+'/items/t_dup1')),15000));
  ok('newer space copy is kept',(await raw('spaces/'+sid+'/items/t_dup1')).fields.title.stringValue==='نسخة المساحة الأحدث');
  /* ---------- أشخاص من جهازين في الوقت نفسه ---------- */
  await ca.setOffline(true);await sleep(300);
  const person=(p,n)=>p.evaluate(async n=>{const C=await import('/js/core.js');C.addPerson(n)},n);
  await person(pa,'خالد');await person(pb,'سعد');await idle(pb);await ca.setOffline(false);
  ok('people added on two devices are both kept',await until(()=>pb.evaluate(()=>{const n=(window.__emu.S.meta.people||[]).map(p=>p.name);return n.includes('خالد')&&n.includes('سعد')}),20000));
  console.log(res.join('\n'));const f=res.filter(r=>r.startsWith('FAIL')).length;console.log(`${res.length-f} PASS, ${f} FAIL`);await b.close();process.exit(f?1:0);
})().catch(e=>{console.error(res.join('\n'),e);process.exit(1)});
