/* تدقيق الوصول بأداة axe-core (معايير WCAG 2.1 AA) على الشاشات الرئيسية، جوال وكمبيوتر */
const pw=require('playwright');const W=ms=>new Promise(r=>setTimeout(r,ms));
const URL=(process.env.APP_URL||'http://127.0.0.1:5173/')+'?emu&nosw';
const AXE=require.resolve('axe-core/axe.min.js');
(async()=>{const b=await pw.chromium.launch();let total=0;const seen={};
for(const [name,opts] of [['phone',pw.devices['Pixel 7']],['desktop',{viewport:{width:1360,height:860}}]]){
  const ctx=await b.newContext({...opts,locale:'ar'});const p=await ctx.newPage();
  await p.goto(URL);await W(1500);
  await p.evaluate(()=>window.__emu.login('ax'+Date.now()+'@t.com','Ibrahim'));await W(2500);
  await p.click('[data-act=seed]');await W(1500);
  const views=['home','today','all','cal','notes','settings','family','review'];
  for(const v of views){
    await p.evaluate(v=>{location.hash=v},v);await W(500);
    if(v==='all'){await p.evaluate(()=>document.querySelector('.row .rbody')?.click());await W(500)}
    await p.addScriptTag({path:AXE});
    const r=await p.evaluate(async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});
      return r.violations.map(v=>({id:v.id,impact:v.impact,help:v.help,n:v.nodes.length,ex:v.nodes.slice(0,2).map(x=>x.target.join(' ')+' :: '+(x.failureSummary||'').split('\n')[1])}))});
    for(const x of r){const k=name+' '+x.id;total+=x.n;if(!seen[k]){seen[k]=1;console.log(`[${name}/${v}] ${x.impact} ${x.id} ×${x.n}: ${x.help}\n   `+x.ex.join('\n    '))}}
    if(v==='all')await p.evaluate(()=>document.querySelector('#detail [data-act=close]')?.click());
  }
  if(name==='desktop'){/* لوحة المفاتيح: القائمة والنافذة */
    await p.evaluate(()=>{location.hash='all'});await W(400);
    await p.evaluate(()=>document.querySelector('.row .rbody').click());await W(400);
    await p.focus('#detail [data-act=dmenu]');await p.keyboard.press('Enter');await W(200);
    const m1=await p.evaluate(()=>({role:document.activeElement?.getAttribute('role'),inMenu:!!document.activeElement?.closest('.menu')}));
    await p.keyboard.press('ArrowDown');const m2=await p.evaluate(()=>[...document.querySelectorAll('.menu button')].indexOf(document.activeElement));
    await p.keyboard.press('Escape');await W(200);const m3=await p.evaluate(()=>document.activeElement?.dataset.act);
    console.log('KEYBOARD menu focus',JSON.stringify(m1),'arrow→',m2,'escape→',m3,(m1.inMenu&&m1.role==='menuitem'&&m2===1&&m3==='dmenu')?'PASS':'FAIL');
    await p.evaluate(async()=>{const u=await import('/js/ui.js');window.__b=document.querySelector('#detail [data-act=close]');window.__b.focus();u.confirmBox('اختبار','نص','نعم',()=>{})});await W(200);
    for(let i=0;i<6;i++)await p.keyboard.press('Tab');
    const t1=await p.evaluate(()=>!!document.activeElement?.closest('.mbox'));
    await p.click('.mbox [data-n]');await W(100);const t2=await p.evaluate(()=>document.activeElement===window.__b);
    console.log('KEYBOARD dialog trap',t1,'restore',t2,(t1&&t2)?'PASS':'FAIL');
  }
  await ctx.close();
}
console.log('TOTAL violations nodes:',total);await b.close();process.exit(0)})();
