const pw=require('playwright');const URL='http://127.0.0.1:5173/?emu&nosw';const W=ms=>new Promise(r=>setTimeout(r,ms));
let pass=0,fail=0;const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(x!==undefined?' — '+JSON.stringify(x):''));c?pass++:fail++};
(async()=>{const b=await pw.chromium.launch();const errs=[];
 const ctx=await b.newContext({...pw.devices['Pixel 7'],locale:'ar'});const p=await ctx.newPage();
 p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
 await p.goto(URL);await W(1500);await p.evaluate(()=>window.__emu.login('ux'+Date.now()+'@t.com','إبراهيم'));await W(2500);
 await p.click('[data-act=seed]');await W(1500);
 // filters
 await p.evaluate(()=>location.hash='all');await W(500);
 ok(!(await p.$('#fpri')),'filters collapsed by default');
 await p.click('[data-act=ftoggle]');await W(300);
 ok(!!(await p.$('#fpri')),'filter panel opens');
 const before=await p.$$eval('#content .row',r=>r.length);
 await p.selectOption('#fpri','4');await W(400);
 const after=await p.$$eval('#content .row',r=>r.length);
 ok(after<before&&after>0,'priority filter narrows list',[before,after]);
 ok((await p.textContent('[data-act=ftoggle]')).includes('1'),'active filter count badge');
 await p.click('[data-act=fclear]');await W(300);
 ok((await p.$$eval('#content .row',r=>r.length))===before,'clear restores list');
 await p.fill('#fq','رواتب');await W(400);
 ok((await p.$$eval('#content .row',r=>r.length))===1,'search still works');
 await p.click('[data-act=fclear]');await W(200);
 // header subtitle
 await p.evaluate(()=>location.hash='home');await W(400);
 ok((await p.textContent('#vSub')).trim()==='','home has no duplicate stats subtitle');
 // quick add mode follows notes
 await p.evaluate(()=>location.hash='notes');await W(400);
 ok(await p.$eval('[data-qm=note]',e=>e.classList.contains('on')),'notes view switches quick add to note');
 await p.fill('#qaIn','فكرة سريعة من الجوال');await p.press('#qaIn','Enter');await W(600);
 ok(await p.evaluate(()=>Object.values(window.__emu.S.n).some(n=>n.title==='فكرة سريعة من الجوال')),'note created from quick add');
 await p.evaluate(()=>location.hash='today');await W(400);
 ok(await p.$eval('[data-qm=task]',e=>e.classList.contains('on')),'leaving notes returns to task mode');
 // open a note -> bnav highlights notes, title not duplicated
 const nid=await p.evaluate(()=>Object.values(window.__emu.S.n)[0].id);
 await p.evaluate(id=>location.hash='n-'+id,nid);await W(500);
 ok(await p.$eval('#bnav a[href="#notes"]',e=>e.classList.contains('on')),'bottom nav highlights notes in editor');
 ok(['ملاحظة','قائمة'].includes((await p.textContent('#vTitle')).trim()),'note header shows kind',await p.textContent('#vTitle'));
 // calendar phone
 await p.evaluate(()=>{location.hash='cal'});await W(500);
 ok(!!(await p.$('.month.mdots')),'phone month uses dots');
 const T=await p.evaluate(()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')});
 ok((await p.$$eval('#content .list .row',r=>r.length))>0,'today agenda under month');
 const other=await p.$$eval('.day:not(.out)',d=>d.map(x=>x.dataset.v));const pick=other.find(x=>x!==T);
 await p.click(`.day[data-v="${pick}"]`);await W(400);
 ok(await p.$eval(`.day[data-v="${pick}"]`,e=>e.classList.contains('sel')),'tap selects day');
 await p.click(`.day[data-v="${pick}"]`);await W(400);
 ok(await p.evaluate(()=>JSON.parse(localStorage.getItem('mt-ui')).calMode==='day'),'second tap opens day view');
 await p.click('[data-act=calmode][data-v=month]');await W(300);
 // project: tabs above filters
 const pid=await p.evaluate(()=>Object.keys(window.__emu.S.p)[0]);
 await p.evaluate(id=>location.hash='p-'+id,pid);await W(500);
 const pos=await p.evaluate(()=>[document.querySelector('#vtabs .tabs')?.getBoundingClientRect().top,document.querySelector('#filters').getBoundingClientRect().top]);
 ok(pos[0]!=null&&pos[0]<pos[1],'project tabs above filters',pos);
 await p.click('#vtabs [data-v=sum]');await W(400);
 ok(await p.$eval('#filters',e=>e.hidden)&&(await p.textContent('#content')).includes('نسبة الإنجاز'),'summary tab hides task filters');
 await p.click('#vtabs [data-v=tasks]');await W(300);
 await p.evaluate(()=>location.hash='today');await W(300);
 ok(!(await p.$('#vtabs .tabs')),'tabs cleared on other views');
 // phone sync chip offline
 ok(await p.$eval('#msync',e=>e.hidden),'sync chip hidden when synced');
 await ctx.setOffline(true);await p.evaluate(()=>window.dispatchEvent(new Event('offline')));await W(300);
 await p.click('.row .chk');await W(800);
 const vis=await p.$eval('#msync',e=>!e.hidden&&getComputedStyle(e).display!=='none');const txt=await p.textContent('#msync');
 ok(vis&&/ينتظر|غير متصل/.test(txt),'sync chip shows offline state on phone',txt);
 await ctx.setOffline(false);await p.evaluate(()=>window.dispatchEvent(new Event('online')));
 let hid=false;for(let i=0;i<20&&!hid;i++){await W(500);hid=await p.$eval('#msync',e=>e.hidden)}
 ok(hid,'sync chip disappears after reconnect');
 // no horizontal overflow on phone views
 for(const v of ['home','today','all','cal','notes','review','family','settings']){await p.evaluate(v=>location.hash=v,v);await W(350);
  const ov=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);if(ov>0)ok(false,'overflow on '+v,ov)}
 ok(true,'no horizontal overflow check done');
 // desktop: sidebar close hidden, approvals hidden
 const d=await b.newPage({viewport:{width:1366,height:860}});d.on('pageerror',e=>errs.push(e.message));
 await d.goto(URL);await W(1500);await d.evaluate(()=>window.__emu.login('ux2'+Date.now()+'@t.com','إبراهيم'));await W(2500);await d.click('[data-act=seed]');await W(1500);
 ok(await d.$eval('.sclose',e=>getComputedStyle(e).display==='none'),'desktop sidebar has no duplicate close');
 const hs=await d.$$eval('.nav a, .plink',a=>[...new Set(a.map(x=>Math.round(x.getBoundingClientRect().height)))]);
 ok(hs.length===1,'sidebar rows same height',hs);
 await d.evaluate(()=>location.hash='all');await W(400);await d.click('.row .rbody');await W(500);
 ok(!(await d.textContent('#detail')).includes('الاعتماد من'),'empty approvals field hidden');
 console.log(`\n${pass} PASS, ${fail} FAIL`);console.log('ERRORS:',errs.join('\n')||'none');await b.close()})();
