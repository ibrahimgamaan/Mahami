/* تعديلات سريعة متتالية على معالج أبطأ أربع مرات (كجوال متوسط): لقطة مزامنة قديمة لا تلغي تعديلاً أحدث منها.
   يحتاج: محاكيات Firebase (npm run emu) وخادماً محلياً على 5173 */
const {chromium,devices}=require('playwright');
const URL=(process.env.APP_URL||'http://127.0.0.1:5173/')+'?emu&nosw';const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const res=[];const ok=(n,c,i='')=>res.push((c?'PASS ':'FAIL ')+n+(i!==''?' — '+i:''));
const raw=async p=>{const r=await fetch('http://127.0.0.1:8080/v1/projects/mahami-3bcf2/databases/(default)/documents/'+p,{headers:{Authorization:'Bearer owner'}});return r.ok?r.json():null};
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({...devices['Pixel 7'],locale:'ar'});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);await p.waitForFunction(()=>window.__emu);await p.evaluate(e=>window.__emu.login(e,'I'),'rq'+Date.now()+'@t.com');await p.waitForFunction(()=>window.__emu.store.ready);
  const uid=await p.evaluate(()=>window.__emu.store.user.uid);
  const idle=()=>p.waitForFunction(()=>window.__emu.store.pend===0&&!window.__emu.store.unsent,{},{timeout:30000});
  await p.evaluate(async()=>{const C=await import('/js/core.js');for(let i=0;i<150;i++)C.newTask({title:'مهمة '+i,scope:'company'},true)});await idle();
  const cdp=await ctx.newCDPSession(p);await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
  /* قائمة مشتريات من الواجهة نفسها */
  const nid=await p.evaluate(async()=>{const C=await import('/js/core.js');const n=C.newNote({title:'مشتريات',kind:'list',items:[...Array(10)].map((_,i)=>({id:'i'+i,t:'صنف '+i,d:false}))});location.hash='n-'+n.id;return n.id});
  await p.waitForSelector('[data-li="i9"]');
  for(let i=0;i<10;i++){await p.evaluate(i=>document.querySelector('[data-li="i'+i+'"] [data-act=ltog],[data-li="i'+i+'"] input[type=checkbox]').click(),i);await sleep(130)}
  await idle();ok('10 quick ticks on a shopping list are all kept',(await raw('users/'+uid+'/items/n_'+nid)).fields.items.arrayValue.values.filter(v=>v.mapValue.fields.d.booleanValue).length===10);
  /* خطوات مهمة، وحقول مختلفة بالتتابع */
  const tid=await p.evaluate(async()=>{const C=await import('/js/core.js');return C.newTask({title:'خطوات',steps:[...Array(8)].map((_,i)=>({id:'s'+i,t:'خ'+i,d:false}))}).id});
  for(let i=0;i<8;i++){await p.evaluate(async([id,i])=>{const C=await import('/js/core.js');C.edit(id,t=>{t.steps.find(s=>s.id==='s'+i).d=true;if(i===3)t.pri=4;if(i===5)t.due='2027-01-01'})},[tid,i]);await sleep(90)}
  await idle();const f=(await raw('users/'+uid+'/items/t_'+tid)).fields;
  ok('8 quick step ticks and two other fields are kept',f.steps.arrayValue.values.every(v=>v.mapValue.fields.d.booleanValue)&&f.pri.integerValue==='4'&&f.due.stringValue==='2027-01-01');
  /* عنصر جديد لا يختفي مؤقتاً، فتعديله الفوري لا يضيع */
  const nw=await p.evaluate(async()=>{const C=await import('/js/core.js');const out=[];for(let i=0;i<6;i++){const id=C.newTask({title:'جديدة '+i}).id;let gone=0;for(let j=0;j<12;j++){await new Promise(r=>setTimeout(r,20));if(!C.S.t[id])gone++}C.edit(id,t=>t.notes='كُتبت فوراً');out.push([id,gone])}return out});
  ok('a new task never disappears before sync',nw.every(x=>!x[1]),JSON.stringify(nw.map(x=>x[1])));
  await idle();let good=0;for(const[id]of nw)if((await raw('users/'+uid+'/items/t_'+id)).fields.notes.stringValue==='كُتبت فوراً')good++;ok('immediate edits on new tasks are saved',good===6,good);
  /* حذف نهائي سريع لا يعيده تحديث متأخر */
  const back=await p.evaluate(async ids=>{const C=await import('/js/core.js');let b=0;for(const id of ids){C.edit(id,t=>t.notes='x');C.hardDrop('t',id);for(let j=0;j<8;j++){await new Promise(r=>setTimeout(r,20));if(C.S.t[id])b++}}return b},nw.map(x=>x[0]));
  ok('a purged task does not flash back',back===0,back);
  await idle();let left=0;for(const[id]of nw)if(await raw('users/'+uid+'/items/t_'+id))left++;ok('purged tasks are gone from the server',left===0,left);
  ok('no page errors',!errs.length,errs.join('|'));
  console.log(res.join('\n'));const n=res.filter(r=>r.startsWith('FAIL')).length;console.log(`${res.length-n} PASS, ${n} FAIL`);await b.close();process.exit(n?1:0);
})().catch(e=>{console.error(res.join('\n'),e);process.exit(1)});
