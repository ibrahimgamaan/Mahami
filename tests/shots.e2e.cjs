/* لقطات للمراجعة البصرية على جوال (لا تحقق آلي، فقط صور في tests/out) */
const pw=require('playwright');const W=ms=>new Promise(r=>setTimeout(r,ms));
const URL=(process.env.APP_URL||'http://127.0.0.1:5173/')+'?emu&nosw';const OUT=__dirname+'/out/';
(async()=>{const b=await pw.chromium.launch();const errs=[];
const ctx=await b.newContext({...pw.devices['Pixel 7'],locale:'ar'});const p=await ctx.newPage();
p.on('pageerror',e=>errs.push(e.message));
await p.goto(URL);await W(1500);
await p.evaluate(()=>window.__emu.login('shot'+Date.now()+'@t.com','Ibrahim'));await W(2500);
await p.click('[data-act=seed]');await W(1500);
await p.evaluate(()=>{location.hash='home'});await W(600);await p.screenshot({path:OUT+'m-home.png',fullPage:true});
await p.evaluate(()=>{location.hash='company'});await W(600);await p.screenshot({path:OUT+'m-company.png'});
await p.evaluate(()=>{location.hash='planned'});await W(600);await p.screenshot({path:OUT+'m-planned.png'});
await p.evaluate(()=>{location.hash='all'});await W(600);
await p.evaluate(()=>document.querySelector('.row .rbody').click());await W(700);await p.screenshot({path:OUT+'m-detail.png'});
await p.evaluate(()=>document.querySelector('#detail details[data-ds=adv]').scrollIntoView({block:'end'}));await W(300);await p.screenshot({path:OUT+'m-detail2.png'});
await p.evaluate(()=>{document.querySelector('[data-act=close]')?.click()});await W(300);
await p.evaluate(()=>document.querySelector('[data-act=menu]').click());await W(500);await p.screenshot({path:OUT+'m-menu.png'});
console.log('errors',JSON.stringify(errs));await b.close()})();
