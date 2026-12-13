/* قياس الأداء مع بيانات كبيرة: ٣٠٠٠ مهمة و٣٠٠ ملاحظة و٤٠ مشروعاً، على جوال محاكى بمعالج أبطأ ٤ مرات */
const pw=require('playwright');const W=ms=>new Promise(r=>setTimeout(r,ms));
const URL=(process.env.APP_URL||'http://127.0.0.1:5173/')+'?emu&nosw';
const N=+(process.env.N||3000);
(async()=>{const b=await pw.chromium.launch();
const ctx=await b.newContext({...pw.devices['Pixel 7'],locale:'ar'});const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto(URL);await W(1500);const em='perf'+Date.now()+'@t.com';
await p.evaluate(e=>window.__emu.login(e,'Perf'),em);await W(2500);
/* بيانات كبيرة تُكتب دفعة واحدة */
await p.evaluate(async n=>{const C=await import('/js/core.js');const T=C.today();
  const ps=[];for(let i=0;i<40;i++){const pr={id:'pp'+i,name:'مشروع '+i,color:C.COLORS[i%C.COLORS.length],createdAt:i};C.put('p',pr,true);ps.push(pr.id)}
  for(let i=0;i<n;i++){const st=i%10;C.put('t',{id:'tk'+i,pv:2,pri:i%5,doneP:{},order:i,createdAt:Date.now(),title:'مهمة رقم '+i,scope:i%5===0?'company':'some',pids:i%5===0?[]:[ps[i%40]],due:C.addD(T,(i%60)-30),
    status:st<6?'new':st<8?'done':'doing',done:st>=6&&st<8,doneAt:st>=6&&st<8?Date.now():null,archived:i%17===0?Date.now():undefined,deleted:i%23===0?Date.now():undefined,
    steps:[{id:'a',t:'خطوة',d:false}],log:[{at:Date.now(),x:'أُنشئت'}]},true)}
  for(let i=0;i<300;i++)C.put('n',{id:'nt'+i,kind:'note',items:[],tags:[],scope:'company',pids:[],createdAt:i,title:'ملاحظة '+i,html:'<p>نص الملاحظة '+i+'</p>'},true);C.IO.render();
},N);
await W(4000);
await p.waitForFunction(()=>window.__emu.store.pend===0,null,{timeout:180000}).catch(()=>{});
const cdp=await ctx.newCDPSession(p);await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
const time=async(label,fn)=>{const t=await p.evaluate(fn);console.log(label.padEnd(34),String(Math.round(t)).padStart(6),'ms');return t};
const nav=h=>`(async()=>{const t0=performance.now();location.hash='${h}';await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));return performance.now()-t0})()`;
console.log('tasks',N,'(CPU x4 slower)');
for(const v of ['home','today','all','company','planned','cal','done','archive','trash','notes','review'])await time('render '+v,nav(v));
/* فتح التطبيق من جديد (من الذاكرة المحلية) */
await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});
const t0=Date.now();await p.reload();await p.waitForFunction(()=>document.querySelector('#main .row,.kpis'),null,{timeout:60000});
console.log('reload → first content'.padEnd(34),String(Date.now()-t0).padStart(6),'ms');
await p.waitForFunction(()=>window.__emu.store.ready,null,{timeout:60000});console.log('reload → synced'.padEnd(34),String(Date.now()-t0).padStart(6),'ms');
const sz=await p.evaluate(()=>(localStorage.getItem('mt-data')||'').length);console.log('local copy size'.padEnd(34),String(Math.round(sz/1024)).padStart(6),'KB');
console.log('errors',JSON.stringify(errs));await b.close()})();
