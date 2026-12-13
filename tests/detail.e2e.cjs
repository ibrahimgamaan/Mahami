const pw=require('playwright');const W=ms=>new Promise(r=>setTimeout(r,ms));let ps=0,fl=0;
const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(x!==undefined?' — '+JSON.stringify(x):''));c?ps++:fl++};
(async()=>{const b=await pw.chromium.launch();const errs=[];
const ctx=await b.newContext({...pw.devices['Pixel 7'],locale:'ar'});const p=await ctx.newPage();
p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
await p.goto('http://127.0.0.1:5173/?emu&nosw');await W(1500);
await p.evaluate(()=>window.__emu.login('dt'+Date.now()+'@t.com','I'));await W(2500);
await p.click('[data-act=seed]');await W(1200);
await p.evaluate(()=>{location.hash='all'});await W(500);
await p.click('.row .rbody');await W(400);
ok(await p.evaluate(()=>document.querySelector('#detail').classList.contains('enter')),'panel slides in on first open');
// scroll a bit, then tap priority: panel must not re-animate or jump
await p.evaluate(()=>{document.querySelector('#detail').scrollTop=180});
const anims=[];await p.exposeFunction('__anim',n=>anims.push(n));
await p.evaluate(()=>document.addEventListener('animationstart',e=>window.__anim(e.animationName+':'+(e.target.id||e.target.className)),true));
await p.evaluate(()=>document.querySelector('#detail [data-act=dpri][data-v="2"]').click());await W(400);
await p.evaluate(()=>document.querySelector('#detail [data-act=dstatus][data-v="doing"]').click());await W(400);
await p.evaluate(()=>document.querySelector('#detail [data-act=dscope][data-v="personal"]').click());await W(400);
ok(anims.filter(a=>a.startsWith('slide')||a.startsWith('fade')).length===0,'no slide/fade animation replays when choosing options',anims);
const st=await p.evaluate(()=>document.querySelector('#detail').scrollTop);
ok(Math.abs(st-180)<2,'scroll position kept',st);
// quick date chips
await p.click('#detail [data-act=dquick]:nth-of-type(2)');await W(400);
const due=await p.evaluate(()=>document.querySelector('#dDue').value);
const tm=await p.evaluate(()=>{const d=new Date(Date.now()+864e5);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')});
ok(due===tm,'quick date "tomorrow" sets due',[due,tm]);
// menu contents
await p.click('#detail [data-act=dmenu]');await W(300);
const items=await p.evaluate(()=>[...document.querySelectorAll('.menu [data-m]')].map(x=>x.dataset.m));
ok(JSON.stringify(items)===JSON.stringify(['move','dup','arch','del']),'"…" menu has only move/copy/archive/delete',items);
ok(!(await p.evaluate(()=>/الأولوية|الحالة/.test(document.querySelector('.menu').textContent))),'menu has no priority/status duplicates');
await p.click('.menu [data-m=arch]');await W(500);
ok(!(await p.$('#detail')),'archive from menu closes the panel');
ok(!(await p.evaluate(()=>!!document.querySelector('#detail .dfoot'))),'no duplicate footer buttons');
console.log(ps+' PASS, '+fl+' FAIL');console.log('ERRORS:',errs.join('\n')||'none');await b.close()})();
