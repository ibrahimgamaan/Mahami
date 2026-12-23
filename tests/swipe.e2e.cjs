// Real touch sequences through Chrome DevTools Protocol.
const pw=require('playwright');const W=ms=>new Promise(r=>setTimeout(r,ms));let ps=0,fl=0;
const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(x!==undefined?' — '+JSON.stringify(x):''));c?ps++:fl++};
(async()=>{const b=await pw.chromium.launch();const errs=[];
const ctx=await b.newContext({...pw.devices['Pixel 7'],locale:'ar'});const p=await ctx.newPage();
p.on('pageerror',e=>errs.push(e.message));
const cdp=await ctx.newCDPSession(p);
const swipe=async(x0,y0,x1,y1,steps=10,peek)=>{let seen=null;
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x0,y:y0}]});
  for(let i=1;i<=steps;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x0+(x1-x0)*i/steps,y:y0+(y1-y0)*i/steps}]});await W(16);
    if(peek&&i===Math.floor(steps/2))seen=await p.evaluate(()=>getComputedStyle(document.querySelector('#side')).transform)}
  await W(40);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await W(350);return seen};
const isOpen=()=>p.evaluate(()=>document.querySelector('#side').classList.contains('open'));
await p.goto('http://127.0.0.1:5173/?emu&nosw#today');await p.waitForFunction(()=>window.__emu);
await p.evaluate(()=>window.__emu.login('sw'+Date.now()+'@t.com','I'));await W(2500);
await p.click('[data-act=seed]');await W(1200);
const W0=await p.evaluate(()=>innerWidth);
await p.evaluate(()=>{window.__l=[];new MutationObserver(()=>window.__l.push('cls:'+document.querySelector('#side').className+' '+location.hash+' @'+Math.round(performance.now()))).observe(document.querySelector('#side'),{attributes:true,attributeFilter:['class']});['click','touchend','touchcancel'].forEach(t=>addEventListener(t,e=>window.__l.push(t+':'+(e.target.tagName+'.'+e.target.className).slice(0,40)+' @'+Math.round(performance.now())),true));addEventListener('hashchange',()=>window.__l.push('hash:'+location.hash+' @'+Math.round(performance.now())))});
const mid=await swipe(W0-20,400,W0-260,405,12,true);console.log(await p.evaluate(()=>window.__l));
ok(await isOpen(),'swipe left from the right edge opens the side menu');
ok(mid&&mid!=='none'&&!/matrix\(1, 0, 0, 1, 0, 0\)/.test(mid),'drawer follows the finger mid-swipe',mid);
await swipe(W0-120,400,W0+40,402);
ok(!(await isOpen()),'swipe right on the drawer closes it');
await swipe(W0-20,400,W0-50,402);
ok(!(await isOpen()),'a short swipe (30px) does not open it');
await swipe(W0/2,400,W0/2-250,402);
ok(!(await isOpen()),'swipe starting mid-screen does not open it');
await swipe(W0-20,600,W0-30,250);
ok(!(await isOpen()),'vertical scroll near the edge does not open it');
// sync updates arriving mid-gesture must not replace the element under the finger
const burst=async(on)=>p.evaluate(on=>{clearInterval(window.__b);if(on)window.__b=setInterval(async()=>{const C=await import('/js/core.js');const id=Object.keys(window.__emu.S.t)[0];C.edit(id,t=>t.notes=String(Math.random()),null,true)},25)},on);
await burst(true);await W(300);
await swipe(W0-20,400,W0-260,405,12);
ok(await isOpen(),'swipe opens the drawer while sync updates keep arriving');
await swipe(W0-120,400,W0+40,402);ok(!(await isOpen()),'and closes it');
await W(5600); /* حتى يختفي الإشعار السابق */
const tap=await p.evaluate(()=>{const c=[...document.querySelectorAll('.row:not(.done) .chk')].find(x=>{const r=x.getBoundingClientRect();return r.top>150&&r.bottom<innerHeight-160&&x.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))});const r=c.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2,id:c.closest('[data-id]').dataset.id}});
await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:tap.x,y:tap.y}]});await W(200);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await W(300);
ok(await p.evaluate(id=>window.__emu.S.t[id].status==='done',tap.id),'a slow tap on the check circle is not lost during sync',await p.evaluate(id=>{const t=window.__emu.S.t[id];return[t.title,t.status,t.doneP,t.mode,t.log.slice(-2).map(l=>l.x),window.__l.slice(-6),!!document.querySelector('.dpanel,.menu,.modal')]},tap.id));
await burst(false);await W(500);
// back button closes a swiped-open drawer
await swipe(W0-20,400,W0-260,405);
ok(await isOpen(),'opened again');
await p.goBack({waitUntil:'commit'}).catch(()=>{});await W(400);
ok(!(await isOpen())&&(await p.evaluate(()=>location.hash))==='#today','back button closes the swiped drawer');
console.log(ps+' PASS, '+fl+' FAIL');console.log('ERRORS:',errs.join('\n')||'none');await b.close()})();
