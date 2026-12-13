// Presses the phone back button (history.back) in each situation and checks what happens.
const pw=require('playwright');const W=ms=>new Promise(r=>setTimeout(r,ms));let ps=0,fl=0;
const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(x!==undefined?' — '+JSON.stringify(x):''));c?ps++:fl++};
(async()=>{const b=await pw.chromium.launch();const errs=[];
const ctx=await b.newContext({...pw.devices['Pixel 7'],locale:'ar'});const p=await ctx.newPage();
p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
const back=async()=>{await p.goBack({waitUntil:'commit'}).catch(()=>{});await W(500)};
const hash=()=>p.evaluate(()=>location.hash);
await p.goto('http://127.0.0.1:5173/?emu&nosw#home');await W(1500);
await p.evaluate(()=>window.__emu.login('bk'+Date.now()+'@t.com','I'));await W(2500);
await p.click('[data-act=seed]');await W(1200);
// settings: home -> settings -> section -> back -> list -> back -> home
await p.evaluate(()=>{location.hash='settings'});await W(500);
await p.click('[data-set=look]');await W(500);
ok(!!(await p.$('.sback')),'section open');
await back();
ok(!!(await p.$('.set.slist'))&&(await hash())==='#settings','back from a section returns to the settings list',await hash());
await back();
ok((await hash())==='#home','back from the settings list goes to the previous page',await hash());
// task details
await p.evaluate(()=>{location.hash='all'});await W(500);
await p.click('.row .rbody');await W(400);
ok(!!(await p.$('#detail')),'details open');
await back();
ok(!(await p.$('#detail'))&&(await hash())==='#all','back closes task details and stays on the list',await hash());
// details + menu on top: back closes the menu first, then the details
await p.click('.row .rbody');await W(400);
await p.click('#detail [data-act=dmenu]');await W(300);
await back();
ok(!(await p.$('.menu'))&&!!(await p.$('#detail')),'back closes the menu first, details stay');
await back();
ok(!(await p.$('#detail'))&&(await hash())==='#all','second back closes details',await hash());
// close details with X: back should then go to the previous page, not reopen anything
await p.click('.row .rbody');await W(400);
await p.click('#detail [data-act=close]');await W(500);
ok((await hash())==='#all','closing with X leaves the page as is',await hash());
// side menu
await p.click('#top .mb');await W(300);
ok(await p.evaluate(()=>document.querySelector('#side').classList.contains('open')),'side menu open');
await back();
ok(!(await p.evaluate(()=>document.querySelector('#side').classList.contains('open')))&&(await hash())==='#all','back closes the side menu',await hash());
// row menu sheet
await p.click('.row .rmore');await W(300);
await back();
ok(!(await p.$('.menu')),'back closes the task actions sheet');
// search overlay
await p.click('[data-act=search]');await W(300);
await back();
ok(!(await p.$('.gsearch'))&&(await hash())==='#all','back closes search',await hash());
// navigation through the side menu, then back returns to the previous page
await p.click('#top .mb');await W(300);
await p.click('#nav a[href="#notes"]');await W(500);
ok((await hash())==='#notes','navigated to notes from the side menu');
await back();
ok((await hash())==='#all','back returns to the page before notes',await hash());
// plain page navigation still works
await back();
ok((await hash())==='#home','back keeps walking normal page history',await hash());
console.log(ps+' PASS, '+fl+' FAIL');console.log('ERRORS:',errs.join('\n')||'none');await b.close()})();
