/* الإضافة السريعة: المعاينة وأسئلة الالتباس في الواجهة */
const pw=require('playwright');const W=ms=>new Promise(r=>setTimeout(r,ms));
const URL=(process.env.APP_URL||'http://127.0.0.1:5173/')+'?emu&nosw';const OUT=__dirname+'/out/';
const res=[];const ok=(n,c,i='')=>res.push((c?'PASS ':'FAIL ')+n+(i?' — '+i:''));
(async()=>{const b=await pw.chromium.launch();const errs=[];
const ctx=await b.newContext({...pw.devices['Pixel 7'],locale:'ar'});const p=await ctx.newPage();
p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
await p.goto(URL);await W(1500);
await p.evaluate(()=>window.__emu.login('qa'+Date.now()+'@t.com','Ibrahim'));await W(2500);
await p.click('[data-act=blank]').catch(()=>{});await W(300);
await p.evaluate(()=>{location.hash='all'});await W(500);
const tasks=()=>p.evaluate(()=>Object.values(window.__emu.S.t).map(t=>({title:t.title,due:t.due,time:t.time,rep:t.rep,repDays:t.repDays})));
await p.fill('#qaIn','مراجعة المخطط بكرة العصر');await W(300);
const prev=await p.textContent('#qprev');
ok('preview asks which hour',/أي ساعة العصر/.test(prev),prev);
ok('preview shows tomorrow',/غداً/.test(prev),prev);
await p.screenshot({path:OUT+'m-quick-ask.png'});
await p.press('#qaIn','Enter');await W(400);
ok('first Enter does not save while ambiguous',(await tasks()).length===0);
ok('user is prompted',/اختر من الشريط/.test(await p.textContent('body')));
await p.dispatchEvent('#qprev [data-ans=slot] >> nth=1','pointerdown');await W(200);
ok('chosen option highlighted',await p.evaluate(()=>document.querySelector('#qprev [data-ans=slot].on')?.textContent==='4 م'));
await p.press('#qaIn','Enter');await W(600);
let t=(await tasks()).find(x=>x.title==='مراجعة المخطط');
ok('saved with chosen time and clean title',!!t&&t.time==='16:00'&&!!t.due,JSON.stringify(await tasks()));
/* حفظ دون اختيار في المرة الثانية: يبقى الافتراض ويُحفظ */
await p.fill('#qaIn','اتصال بالمورد الساعة 4');await W(200);
await p.press('#qaIn','Enter');await W(300);await p.press('#qaIn','Enter');await W(600);
t=(await tasks()).find(x=>x.title==='اتصال بالمورد');
ok('second Enter saves with default (4 م)',!!t&&t.time==='16:00',JSON.stringify(t));
/* صيغة بلا التباس تُحفظ مباشرة */
await p.fill('#qaIn','رياضة كل أحد وأربعاء');await W(200);
ok('preview shows specific days',/الأحد/.test(await p.textContent('#qprev')),await p.textContent('#qprev'));
await p.press('#qaIn','Enter');await W(600);
t=(await tasks()).find(x=>x.title==='رياضة');
ok('specific-days recurrence saved',!!t&&t.rep==='days'&&JSON.stringify(t.repDays)==='[0,3]',JSON.stringify(t));
ok('no errors',!errs.length,errs.join('|'));
console.log(res.join('\n'));const f=res.filter(r=>r.startsWith('FAIL')).length;console.log(`${res.length-f} PASS, ${f} FAIL`);await b.close();process.exit(f?1:0)})();
