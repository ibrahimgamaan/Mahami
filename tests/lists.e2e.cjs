/* القوائم المشتركة: شخصان وجهازان على القائمة نفسها في الوقت نفسه. يحتاج: محاكيات Firebase وخادماً محلياً على 5173 */
const {chromium,devices}=require('playwright');const U=(process.env.APP_URL||'http://127.0.0.1:5173/')+'?emu&nosw';const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const res=[];const ok=(n,c,i='')=>res.push((c?'PASS ':'FAIL ')+n+(i!==''?' — '+i:''));
const until=async(f,ms=12000)=>{const t=Date.now();while(Date.now()-t<ms){if(await Promise.resolve(f()).catch(()=>0))return true;await sleep(60)}return false};
const D='http://127.0.0.1:8080/v1/projects/mahami-3bcf2/databases/(default)/documents/';const raw=async p=>(await(await fetch(D+p,{headers:{Authorization:'Bearer owner'}})).json());
(async()=>{const b=await chromium.launch();const errs=[];
  const dev=async em=>{const c=await b.newContext({...devices['Pixel 7'],locale:'ar'});const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto(U);await p.waitForFunction(()=>window.__emu);await p.evaluate(e=>window.__emu.login(e,'I'),em);await p.waitForFunction(()=>window.__emu.store.ready);await p.evaluate(async()=>{window.C=await import('/js/core.js');window.ST=await import('/js/store.js');C.putMeta({started:true})});return{c,p}};
  const idle=p=>until(()=>p.evaluate(()=>window.__emu.store.pend===0));const T=Date.now();const ea='la'+T+'@t.com',eb='lb'+T+'@t.com';
  const [A,B]=await Promise.all([dev(ea),dev(eb)]);
  await A.p.evaluate(()=>ST.createFamily('بيت'));await until(()=>A.p.evaluate(()=>!!ST.store.fam));await A.p.evaluate(e=>ST.inviteFamily(e),eb);await until(()=>B.p.evaluate(()=>ST.store.invites.length));await B.p.evaluate(()=>ST.joinFamily(ST.store.invites[0].id));await until(()=>B.p.evaluate(()=>!!ST.store.fam));
  const sid=await A.p.evaluate(()=>ST.store.fam.id);
  const mk=async(items,scope='family')=>{const id=await A.p.evaluate(([i,s])=>C.newNote({title:'مقاضي',kind:'list',scope:s,items:i}).id,[items,scope]);await idle(A.p);await until(()=>B.p.evaluate(id=>!!C.S.n[id],id));return id};
  const txt=(p,id)=>p.evaluate(id=>C.S.n[id].items.map(x=>x.t+(x.d?'✓':'')).join('،'),id);
  const I=(...a)=>a.map((t,i)=>({id:'i'+i,t,d:false}));
  const both=async(id,fa,fb)=>{await A.c.setOffline(true);await sleep(300);await A.p.evaluate(([id,f])=>C.editN(id,new Function('n',f)),[id,fa]);await B.p.evaluate(([id,f])=>C.editN(id,new Function('n',f)),[id,fb]);await idle(B.p);await A.c.setOffline(false);await idle(A.p);await sleep(700)};
  const tick=i=>`n.items=n.items.map(x=>x.id==='${i}'?{...x,d:true}:x)`,add=(i,t)=>`n.items=[...n.items,{id:'${i}',t:'${t}',d:false}]`,del=i=>`n.items=n.items.filter(x=>x.id!=='${i}')`;
  /* ١ قائمة قديمة بلا أرقام، أول تعديل من الطرفين في الوقت نفسه */
  let id=await mk(I('خبز','بيض','رز'));await both(id,tick('i0'),add('n1','حليب'));
  ok('one ticks offline while the other adds: both kept',await txt(A.p,id)==='خبز✓،بيض،رز،حليب'&&await txt(B.p,id)==='خبز✓،بيض،رز،حليب',await txt(B.p,id));
  /* ٢ بعد أن أخذت الأرقام */
  await both(id,tick('i1'),tick('i2'));ok('two people tick different items: both kept',await txt(B.p,id)==='خبز✓،بيض✓،رز✓،حليب',await txt(B.p,id));
  await both(id,add('n2','جبن'),add('n3','زيت'));{const x=await txt(B.p,id);ok('two people add at once: both kept',/جبن/.test(x)&&/زيت/.test(x)&&x===await txt(A.p,id),x)}
  await both(id,del('i0'),tick('n1'));{const x=await txt(B.p,id);ok('one deletes while the other ticks another item',!/خبز/.test(x)&&/حليب✓/.test(x),x)}
  /* ٣ البند نفسه من الطرفين: يبقى مرة واحدة، ويفوز الأحدث، ثم يُنظَّف المحفوظ */
  await both(id,"n.items=n.items.map(x=>x.id==='n2'?{...x,t:'جبن أبيض'}:x)","n.items=n.items.map(x=>x.id==='n2'?{...x,t:'جبن شرائح'}:x)");{const x=await txt(B.p,id);ok('same item edited by both appears once',(x.match(/جبن/g)||[]).length===1&&x===await txt(A.p,id),x)}
  await B.p.evaluate(id=>C.editN(id,n=>{n.items=n.items.map(x=>x.id==='n2'?{...x,d:true}:x)}),id);await idle(B.p);{const r=await raw('spaces/'+sid+'/items/n_'+id);const v=r.fields.items.arrayValue.values.map(x=>x.mapValue.fields.id.stringValue);ok('stored list has no leftovers after the next edit',v.length===new Set(v).size,v.join())}
  /* ٤ الترتيب بعد النقل يصل للطرف الآخر */
  await A.p.evaluate(id=>C.editN(id,n=>{n.items=[n.items.at(-1),...n.items.slice(0,-1)]}),id);await idle(A.p);await sleep(500);ok('moved item keeps its place on the other phone',await txt(A.p,id)===await txt(B.p,id),await txt(B.p,id));
  /* ٥ خطوات مهمة عائلية */
  const tk=await A.p.evaluate(()=>C.newTask({title:'سفر',scope:'family',steps:[{id:'a',t:'حجز',d:false},{id:'b',t:'شنط',d:false}]}).id);await idle(A.p);await until(()=>B.p.evaluate(id=>!!C.S.t[id],tk));
  await A.c.setOffline(true);await sleep(300);await A.p.evaluate(id=>C.edit(id,t=>{t.steps=t.steps.map(s=>s.id==='a'?{...s,d:true}:s)}),tk);await B.p.evaluate(id=>C.edit(id,t=>{t.steps=[...t.steps,{id:'c',t:'جوازات',d:false}]}),tk);await idle(B.p);await A.c.setOffline(false);await idle(A.p);await sleep(700);
  {const s=await B.p.evaluate(id=>C.S.t[id].steps.map(x=>x.t+(x.d?'✓':'')).join('،'),tk);ok('task steps merge the same way',s==='حجز✓،شنط،جوازات',s)}
  /* ٦ جهاز لم يتحدث يكتب القائمة كاملة: لا يضيع شيء مما يراه، ويظل التطبيق الجديد يقرؤها */
  const old=await raw('spaces/'+sid+'/items/n_'+id);const vals=old.fields.items.arrayValue.values;vals.push({mapValue:{fields:{id:{stringValue:'old1'},t:{stringValue:'من جهاز قديم'},d:{booleanValue:false}}}});
  await fetch(D+'spaces/'+sid+'/items/n_'+id+'?updateMask.fieldPaths=items&updateMask.fieldPaths=updatedAt',{method:'PATCH',headers:{Authorization:'Bearer owner','content-type':'application/json'},body:JSON.stringify({fields:{items:{arrayValue:{values:vals}},updatedAt:{integerValue:String(Date.now()+5)}}})});
  ok('item added by a phone on the old version shows last',await until(()=>B.p.evaluate(id=>C.S.n[id].items.at(-1).t==='من جهاز قديم',id)),await txt(B.p,id));
  /* ٧ إضافة ثم إغلاق دون اتصال: تبقى بعد الفتح */
  await A.c.setOffline(true);await sleep(200);await A.p.evaluate(id=>C.editN(id,n=>{n.items=[...n.items,{id:'off',t:'دون اتصال',d:false}]}),id);await sleep(400);await A.c.setOffline(false);await A.p.reload();await A.p.waitForFunction(()=>window.__emu?.store.ready);ok('item added offline survives closing the app',await until(()=>B.p.evaluate(id=>C.S.n[id].items.some(x=>x.id==='off'),id)));
  ok('no page errors',!errs.length,errs.join('|'));
  console.log(res.join('\n'));const f=res.filter(r=>r.startsWith('FAIL')).length;console.log(`${res.length-f} PASS, ${f} FAIL`);await b.close();process.exit(f?1:0);
})().catch(e=>{console.error(res.join('\n'),e);process.exit(1)});
