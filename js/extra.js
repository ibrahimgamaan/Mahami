/* مهامي: المشاركة من التطبيقات الأخرى، رسالة المتابعة، تذكير النسخة الاحتياطية، والإشعارات والتطبيق مغلق */
import {S,ui,saveUi,esc,ic,today,parseD,fFull,fDM,diffD,norm,people,person,allTasks,openTasks,projects,pname,scopeText,dueLabel,parseQuick,applyAnswers,newTask,newNote,addPerson,nid,safeUrl,PRI,repText,remindersOf,reminderBody} from './core.js';
import {store,watchPush,savePush,dropPushDevice} from './store.js';
import {UI,toast,modal} from './ui.js';
import {askChips} from './shared.js';

const copy=async x=>{try{await navigator.clipboard.writeText(x);toast('نُسخت الرسالة')}catch(e){toast('تعذر النسخ. حدد النص وانسخه يدوياً.')}};

/* =================== المشاركة من واتساب أو أي تطبيق ===================
   عامل الخدمة يستقبل النص ويضعه في مخزن مؤقت على الجهاز، ثم يفتح التطبيق بالعنوان ‎?shared=1 */
const SHARE='mahami-share';
const HELLO=/^(ال)?سلام عليكم|^وعليكم السلام|^مرحبا|^اهلا|^أهلا|^هلا|^صباح (الخير|النور)|^مساء (الخير|النور)|^حياك|^الله يحييك/;
/* واتساب ينسخ مع الرسائل المتعددة وقتها واسم مرسلها: [10:30 ص، 23/12/2026] الاسم: */
const STAMP=/^\u200f?\[[^\]\n]{5,40}\]\s*[^:\n]{1,40}:\s*/;
export function splitShared({title='',text='',url=''}){
  const links=[];const raw=[String(text||''),String(url||'')].filter(Boolean).join('\n').replace(/\r/g,'');
  for(const m of raw.match(/https?:\/\/[^\s<>"'،]+/g)||[]){const u=safeUrl(m.replace(/[).،؛!؟]+$/,''));if(u&&!links.some(l=>l.u===u))links.push({u,n:''})}
  const lines=raw.split('\n').map(l=>l.replace(STAMP,'').trim()).filter(Boolean);
  const noUrl=l=>l.replace(/https?:\/\/[^\s<>"'،]+/g,'').trim();
  const clean=lines.map(noUrl).filter(l=>l&&!HELLO.test(l.replace(/[،,.!]+$/,'').trim()));
  /* السلام في أول السطر نفسه يُزال من العنوان فقط */
  let first=(clean[0]||noUrl(String(title||''))||'').replace(/^(ال)?سلام عليكم( ورحمة الله)?( وبركاته)?[\s،,.!-]*/,'').trim();
  if(!first&&links.length){try{first='رابط من '+new URL(links[0].u).hostname.replace(/^www\./,'')}catch(e){}}
  if(first.length>90){const c=first.slice(0,90);first=c.slice(0,Math.max(40,c.lastIndexOf(' ')))+'…'}
  return{first,lines,items:clean,links,full:lines.join('\n')};
}
export async function takeShared(){
  const u=new URL(location.href),had=u.searchParams.has('shared');if(had){u.searchParams.delete('shared');history.replaceState(history.state,'',u.pathname+u.search+u.hash)}
  let d=null;try{const r=await caches.match('./shared',{cacheName:SHARE});if(r)d=await r.json()}catch(e){}
  if(!d||!(d.title||d.text||d.url)){if(had)toast('لم يصل نص من التطبيق الآخر. انسخه والصقه في شريط الإضافة.');return}
  /* ننتظر الدخول والبيانات حتى تُعرف المشاريع والأشخاص. يبقى النص محفوظاً حتى تظهر النافذة، فلا يضيع إن أُغلق التطبيق قبلها */
  const t0=Date.now();const go=()=>{if(store.mode==='db'&&(store.ready||Date.now()-t0>4000)){caches.open(SHARE).then(c=>c.delete('./shared')).catch(()=>{});shareDialog(d);return}setTimeout(go,300)};go();
}
export function shareDialog(d){
  const p=splitShared(d);let kind='task',ans={},asked='',forced=null;
  /* مشروع ذُكر اسمه كاملاً في الرسالة: يُقترح ولا يُختار دون علمك */
  const inMsg=projects().filter(x=>norm(x.name).length>3&&norm(p.full).includes(norm(x.name))).slice(0,3);
  const m=modal({title:'إضافة من المشاركة',body:`<div class="opts" id="shK"><button class="opt on" data-k="task">${ic('check')}مهمة</button><button class="opt" data-k="note">${ic('note')}ملاحظة</button><button class="opt" data-k="list">${ic('cl')}قائمة (${p.items.length||1})</button></div>
<label><span class="lb">العنوان</span><input class="inp" id="shT" value="${esc(p.first)}" enterkeyhint="done"></label><div class="qprev" id="shP" style="position:static"></div>
<label id="shNL"><span class="lb">النص الكامل</span><textarea class="inp" id="shN" rows="5">${esc(p.full)}</textarea></label>${p.links.length?`<p class="note" style="margin:0;overflow-wrap:anywhere">${ic('link')} ${p.links.map(l=>`<bdi dir="ltr">${esc(l.u.slice(0,80))}</bdi>`).join('، ')}</p>`:''}`,
    foot:`<button class="btn pri" data-y>حفظ</button><button class="btn" data-n>إلغاء</button>`});
  const T=m.querySelector('#shT'),N=m.querySelector('#shN'),P=m.querySelector('#shP');
  const parse=()=>{const r=applyAnswers(parseQuick(T.value.trim()),ans);if(forced&&!r.tags.length)r.forced=forced;return r};
  const show=()=>{if(kind!=='task'){P.innerHTML='';return}const r=parse(),o=UI.quickToTask(r),dl=dueLabel(o);const sg=r.tags.length||forced?[]:[...inMsg.map(x=>({pid:x.id,t:x.name})),...(r.sug||[]).filter(x=>!inMsg.some(y=>y.id===x.pid))].slice(0,3);const c=(i,x)=>`<span class="chip pill">${ic(i)}${esc(x)}</span>`;
    P.innerHTML=c('folder',scopeText(o)[2])+(dl?c('cal',dl.x):'')+(o.pri?c('flag',PRI(o.pri)):'')+(o.rep?c('rep',repText(o)):'')+(r.ppl?c('user',r.ppl.map(x=>x.id?person(x.id).name:x.name+' (جديد)').join('، ')):'')+sg.map(x=>`<button class="chip pill sug" data-sg='${esc(JSON.stringify(x.pid?{scope:'some',pids:[x.pid]}:{scope:x.scope}))}'>هل تقصد ${esc(x.t)}؟</button>`).join('')+(forced?`<button class="chip pill" data-sg="">${ic('x')}إلغاء الاقتراح</button>`:'')+askChips(r,ans)};
  T.oninput=()=>{asked='';ans={};show()};
  P.addEventListener('pointerdown',e=>{const g=e.target.closest('[data-sg]');if(g){e.preventDefault();forced=g.dataset.sg?JSON.parse(g.dataset.sg):null;show();return}const b=e.target.closest('[data-ans]');if(!b)return;e.preventDefault();ans={...ans,[b.dataset.ans]:b.dataset.v};show()});
  m.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{kind=b.dataset.k;m.querySelectorAll('[data-k]').forEach(x=>x.classList.toggle('on',x===b));show()});
  m.querySelector('[data-n]').onclick=()=>m.close();
  m.querySelector('[data-y]').onclick=()=>{
    const v=T.value.trim(),full=N.value.trim();if(!v&&!full){T.focus();return}
    if(kind==='task'){const r=parse();const q=(r.ask||[]).find(a=>!a.done);if(q&&asked!==v){asked=v;show();toast(q.q+' اختر، أو اضغط حفظ مرة أخرى للحفظ كما هو.');return}
      const o={...UI.quickToTask(r),title:r.title||v||full.slice(0,90)};if(o.scope==='some'&&!o.pids?.length)o.scope='company';
      /* النص الكامل يُحفظ في الوصف إذا كان فيه أكثر من العنوان المكتوب، حتى لا يضيع شيء من الرسالة */
      if(full&&full!==o.title)o.notes=full;if(p.links.length)o.links=p.links;
      if(r.ppl){const ap=[];for(const x of r.ppl){const q=x.id?person(x.id):addPerson(x.name);if(q&&!ap.includes(q.id))ap.push(q.id)}o.ppl=ap;o.owner=ap[0]}
      const t=newTask(o);m.close();toast('أُضيفت «'+t.title+'»',null,()=>UI.openDetail(t.id));return}
    const base={title:v,scope:'company',pids:[]};
    if(kind==='note')base.html=full.split('\n').map(l=>'<p>'+esc(l)+'</p>').join('');
    else{base.kind='list';base.items=full.split('\n').map(l=>l.replace(/^[-•*☐☑✓\d]+[.)\-–]?\s*/,'').trim()).filter(l=>l&&!HELLO.test(l)&&l!==v).map(t=>({id:nid(),t,d:false}))}
    const n=newNote(base);m.close();toast(kind==='list'?'أُضيفت القائمة':'أُضيفت الملاحظة',null,()=>{location.hash='n-'+n.id})};
  show();return m;
}

/* =================== رسالة المتابعة ===================
   من تنتظره: مهمة حالتها «بانتظار»، أو اعتماد لم يتم، أو مهمة مسندة إليه */
export function waitingOn(){
  const g=new Map();const add=(name,t)=>{name=String(name||'').trim();if(!name)return;const k=norm(name);if(!g.has(k))g.set(k,{k,name,ts:[]});const x=g.get(k);if(!x.ts.includes(t))x.ts.push(t)};
  for(const t of openTasks()){
    if(t.status==='waiting')add(t.waitFor,t);
    for(const a of t.appr||[])if(!a.ok&&person(a.id))add(person(a.id).name,t);
    for(const id of new Set([t.owner,...(t.ppl||[])]))if(id&&person(id))add(person(id).name,t);
  }
  for(const x of g.values())x.ts.sort((a,b)=>(a.due||'9').localeCompare(b.due||'9'));
  return [...g.values()].sort((a,b)=>b.ts.length-a.ts.length);
}
export function followText(name,ts){
  const T=today();const l=ts.map((t,i)=>{const p=t.scope==='some'&&t.pids?.length===1?pname(t.pids[0]):'';
    const w=!t.due?'':t.due<T?'، وكان موعدها '+fDM.format(parseD(t.due)):t.due===T?'، وموعدها اليوم':'، وموعدها '+fFull.format(parseD(t.due));
    return(ts.length>1?(i+1)+'. ':'')+t.title+(p?' ('+p+')':'')+w});
  return'السلام عليكم '+name+'،\n'+(ts.length>1?'أتابع معك المواضيع التالية:':'أتابع معك هذا الموضوع:')+'\n'+l.join('\n')+'\n\nأرجو إفادتي بآخر المستجدات، وشكراً لك.';
}
export function followDialog(name){
  const gs=waitingOn();if(!gs.length){toast('لا أحد تنتظر منه شيئاً الآن');return}
  let cur=gs.find(g=>g.k===norm(name||''))||gs[0];const off=new Set();
  const m=modal({title:'رسالة متابعة',body:`<div class="opts" id="fwP">${gs.slice(0,20).map(g=>`<button class="opt" data-g="${esc(g.k)}">${esc(g.name)} <small>${g.ts.length}</small></button>`).join('')}</div><div class="plist" id="fwT" style="max-height:170px"></div><label><span class="lb">الرسالة، ويمكنك تعديلها</span><textarea class="inp" id="fwM" rows="8"></textarea></label>`,
    foot:`<button class="btn pri" data-wa>إرسال بواتساب</button>${navigator.share?'<button class="btn" data-sh>تطبيق آخر</button>':''}<button class="btn" data-cp>${ic('copy')}نسخ</button>`});
  const M=m.querySelector('#fwM'),list=m.querySelector('#fwT');
  const msg=()=>{M.value=followText(cur.name,cur.ts.filter(t=>!off.has(t.id)))};
  const show=()=>{m.querySelectorAll('[data-g]').forEach(b=>b.classList.toggle('on',b.dataset.g===cur.k));list.innerHTML=cur.ts.map(t=>`<label class="prow"><input type="checkbox" data-ft="${esc(t.id)}" ${off.has(t.id)?'':'checked'}><span style="flex:1;min-width:0">${esc(t.title)}</span></label>`).join('');msg()};
  m.querySelector('#fwP').onclick=e=>{const b=e.target.closest('[data-g]');if(!b)return;cur=gs.find(g=>g.k===b.dataset.g);off.clear();show()};
  list.onchange=e=>{const id=e.target.dataset.ft;if(!id)return;if(e.target.checked)off.delete(id);else off.add(id);msg()};
  const has=()=>{if(cur.ts.every(t=>off.has(t.id))){toast('اختر مهمة واحدة على الأقل');return false}return true};
  m.querySelector('[data-wa]').onclick=()=>{if(has())window.open('https://wa.me/?text='+encodeURIComponent(M.value),'_blank','noopener')};
  m.querySelector('[data-sh]')?.addEventListener('click',()=>{if(has())navigator.share({text:M.value}).catch(()=>{})});
  m.querySelector('[data-cp]').onclick=()=>{if(has())copy(M.value)};
  show();return m;
}

/* =================== تذكير النسخة الاحتياطية =================== */
export function backupCard(){
  if(!store.ready||allTasks().filter(t=>!t.sample&&!t.deleted).length<10)return'';
  const at=S.meta.bkAt||0,D=864e5,now=Date.now();if(now-at<30*D||now-(ui.bkLater||0)<7*D)return'';
  return`<div class="banner info" id="bkCard">${ic('save')}<span style="flex:1">${at?'مرّ '+Math.floor((now-at)/D)+' يوماً على آخر نسخة احتياطية.':'لم تُسجَّل لك نسخة احتياطية بعد.'} احفظ نسخة من بياناتك على جهازك.</span><button class="btn sm pri" data-act="bknow">تنزيل</button><button class="btn sm" data-act="bklater">لاحقاً</button></div>`;
}
export function backupLater(){ui.bkLater=Date.now();saveUi()}

/* =================== الإشعارات والتطبيق مغلق ===================
   التطبيق يكتب مواعيد التذكير القادمة في وثيقة خاصة بالمستخدم، وخدمة الإرسال (server/push-worker.js) تقرؤها كل دقيقة وترسل ما حان.
   pub يكتبه الخادم عند أول تشغيل: وجوده يعني أن الخدمة تعمل. */
export const push={data:null,err:'',here:false};
/* دون اتصال لا يكتمل وعد الحفظ حتى يعود، فلا ننتظره أكثر من ٤ ثوانٍ؛ والحفظ نفسه يبقى في الانتظار */
const soon=p=>Promise.race([p,new Promise(r=>setTimeout(r,4000))]);
const KEY='mt-push';const devId=()=>{let d='';try{d=localStorage.getItem('mt-dev')||'';if(!d){d='d'+nid();localStorage.setItem('mt-dev',d)}}catch(e){d='d'+nid()}return d};
const wanted=()=>{try{return localStorage.getItem(KEY)==='1'}catch(e){return false}};
const setWanted=v=>{try{v?localStorage.setItem(KEY,'1'):localStorage.removeItem(KEY)}catch(e){}};
export const pushSupported=()=>'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
export function reminderQueue(now=Date.now()){
  const q=[];for(const t of allTasks())for(const r of remindersOf(t))if(r.at>now-6e4&&r.at<now+60*864e5)q.push({k:r.k,at:r.at,id:t.id,title:t.title.slice(0,120),body:reminderBody(t,r.m)});
  return q.sort((a,b)=>a.at-b.at||(a.k<b.k?-1:1)).slice(0,100);
}
let unwatch=null,watchUid='',tick=0,lastQ='';
export function pushStart(){
  if(store.mode!=='db'||!store.user||watchUid===store.user.uid)return;watchUid=store.user.uid;unwatch?.();push.data=null;lastQ='';
  unwatch=watchPush(d=>{push.err=d?'':'denied';push.data=d;if(d){lastQ=JSON.stringify(d.queue||[]);subscribe();pushSync()}if(ui.view==='settings')UI.syncRender()});
}
/* يُستدعى مع كل تحديث للشاشة: يكتب المواعيد إن تغيّرت فقط */
export function pushSync(wait=700){clearTimeout(tick);if(!push.data?.want)return;tick=setTimeout(()=>{if(!push.data?.want||store.mode!=='db'||!store.ready)return;const q=reminderQueue(),j=JSON.stringify(q);if(j===lastQ)return;lastQ=j;savePush({queue:q,at:Date.now()}).catch(()=>{lastQ=''})},wait)}
document.addEventListener('visibilitychange',()=>{if(document.hidden)pushSync(0)});
const b64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((s.length+3)%4)),c=>c.charCodeAt(0));
let subbing=false;
async function subscribe(){
  const pub=push.data?.pub;if(!pub){push.here=false;return}if(!wanted()||subbing||!pushSupported()||Notification.permission!=='granted')return;subbing=true;
  try{
    const reg=await navigator.serviceWorker.ready;let s=await reg.pushManager.getSubscription();
    const cur=s?.options?.applicationServerKey?btoa(String.fromCharCode(...new Uint8Array(s.options.applicationServerKey))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''):'';
    if(s&&cur&&cur!==pub){await s.unsubscribe();s=null}
    if(!s)s=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64(pub)});
    const j=s.toJSON(),id=devId(),old=push.data.subs?.[id];push.here=true;push.err='';
    if(old?.endpoint!==j.endpoint)await savePush({subs:{[id]:{endpoint:j.endpoint,p256dh:j.keys.p256dh,auth:j.keys.auth,at:Date.now()}}});
  }catch(e){push.here=false;push.err=String(e?.name||'')+': '+String(e?.message||e).slice(0,120)}
  subbing=false;if(ui.view==='settings')UI.syncRender();
}
export async function pushEnable(){
  const r=await Notification.requestPermission();if(r!=='granted'){toast('لم يُمنح الإذن. اسمح بالإشعارات من إعدادات الموقع في المتصفح.');return false}
  setWanted(true);await soon(savePush({want:true}));await subscribe();return true;
}
export async function pushDisable(){
  setWanted(false);push.here=false;const id=devId();try{const reg=await navigator.serviceWorker.getRegistration();const s=await reg?.pushManager.getSubscription();await s?.unsubscribe()}catch(e){}
  await soon(dropPushDevice(id).catch(()=>{}));const left=Object.keys(push.data?.subs||{}).filter(x=>x!==id);if(!left.length)await soon(savePush({want:false,queue:[]}).catch(()=>{}));
}
export const pushTest=()=>soon(savePush({test:Date.now()}));
/* عند الخروج: لا تصل تذكيرات هذا الحساب إلى جهاز خرج منه */
export const pushLogout=()=>wanted()?pushDisable():Promise.resolve();
export function pushHtml(){
  if(!pushSupported())return'<p class="note" style="margin:0">هذا المتصفح لا يدعم الإشعارات والتطبيق مغلق.</p>';
  const d=push.data;if(!d)return`<p class="note" style="margin:0">${push.err?'تعذر الوصول إلى إعداد الإشعارات. تأكد من نشر قواعد الحماية الجديدة في Firebase.':'جارٍ التحقق…'}</p>`;
  const on=wanted(),btn=(k,x,p)=>`<button class="btn ${p?'pri':''}" data-sa="${k}">${x}</button>`;
  if(!on)return`<p style="margin:0">الحالة على هذا الجهاز: <span class="status-warn">متوقفة</span></p><div class="btns">${btn('pushon','تفعيل على هذا الجهاز',1)}</div>`;
  if(!d.pub)return`<p style="margin:0">الحالة: <span class="status-warn">بانتظار ربط خدمة الإرسال</span></p><p class="note" style="margin:0">لن تصل إشعارات والتطبيق مغلق حتى تُربط الخدمة مرة واحدة. <a href="https://github.com/ibrahimgamaan/Mahami/blob/main/docs/NOTIFICATIONS.md" target="_blank" rel="noopener noreferrer">خطوات الربط</a></p><div class="btns">${btn('pushoff','إيقاف')}</div>`;
  if(!push.here&&subbing)return'<p class="note" style="margin:0">جارٍ تسجيل الجهاز…</p>';
  if(!push.here)return`<p style="margin:0">الحالة على هذا الجهاز: <span class="status-bad">لم يكتمل التسجيل</span></p>${push.err?`<p class="note" style="margin:0"><bdi dir="ltr">${esc(push.err)}</bdi></p>`:''}<div class="btns">${btn('pushon','إعادة المحاولة',1)}${btn('pushoff','إيقاف')}</div>`;
  return`<p style="margin:0">الحالة على هذا الجهاز: <span class="status-ok">مسجّل لدى خدمة الإرسال</span></p><p class="note" style="margin:0">المواعيد المجدولة: ${(d.queue||[]).length}. للتأكد اضغط الزر، ثم أغلق التطبيق: يصل الإشعار خلال دقيقتين.</p><div class="btns">${btn('pushtest','اختبار من الخادم',1)}${btn('pushoff','إيقاف على هذا الجهاز')}</div>`;
}
