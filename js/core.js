/* مهامي: الحالة والمنطق المشترك (بلا واجهة) */
export const $=s=>document.querySelector(s);
export const $$=s=>[...document.querySelectorAll(s)];
export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const ic=(n,c='i')=>`<svg class="${c}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
export const nid=()=>Math.random().toString(36).slice(2,9)+Date.now().toString(36).slice(-3);
export const clone=o=>o==null?o:JSON.parse(JSON.stringify(o));
export const COLORS=['#2563c9','#18865a','#dd7a12','#7a4fd8','#d23f63','#0e9bc4','#6b7f1a','#b8860b','#0a2540','#8a5a44'];

/* ---------- التواريخ ---------- */
export const pad=n=>String(n).padStart(2,'0');
export const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
export const parseD=s=>{const[y,m,d]=String(s).split('-').map(Number);return new Date(y,m-1,d)};
export const today=()=>ymd(new Date());
export const addD=(s,n)=>{const d=parseD(s);d.setDate(d.getDate()+n);return ymd(d)};
export const addM=(s,n)=>{const p=parseD(s),day=p.getDate();const x=new Date(p.getFullYear(),p.getMonth()+n,1);const last=new Date(x.getFullYear(),x.getMonth()+1,0).getDate();x.setDate(Math.min(day,last));return ymd(x)};
export const diffD=(a,b)=>Math.round((parseD(a)-parseD(b))/864e5);
const AR='ar-u-ca-gregory-nu-latn';
export const fW=new Intl.DateTimeFormat(AR,{weekday:'long'});
export const fWs=new Intl.DateTimeFormat(AR,{weekday:'short'});
export const fDM=new Intl.DateTimeFormat(AR,{day:'numeric',month:'long'});
export const fDMs=new Intl.DateTimeFormat(AR,{day:'numeric',month:'short'});
export const fFull=new Intl.DateTimeFormat(AR,{weekday:'long',day:'numeric',month:'long'});
export const fMY=new Intl.DateTimeFormat(AR,{month:'long',year:'numeric'});
export const fTime=t=>{if(!t)return'';let[h,m]=t.split(':').map(Number);const s=h>=12?'م':'ص';h=h%12||12;return h+':'+pad(m)+' '+s};
export const weekStart=s=>{const d=parseD(s);return addD(s,-((d.getDay()+1)%7))}; /* الأسبوع يبدأ السبت */
export function ago(ms){const m=Math.round((Date.now()-ms)/6e4);if(m<1)return'الآن';if(m<60)return'قبل '+m+' د';const h=Math.round(m/60);if(h<24)return'قبل '+h+' س';const d=Math.round(h/24);if(d<7)return'قبل '+d+' يوم';return fDM.format(new Date(ms))}
export const plural=(n,a,b,c,d)=>n===1?a:n===2?b:n>=3&&n<=10?n+' '+c:n+' '+d;
export const tasksN=n=>n===0?'لا مهام':plural(n,'مهمة واحدة','مهمتان','مهام','مهمة');

/* ---------- الحالة ---------- */
export const S={p:{},t:{},n:{},meta:{}};
export const ui={view:'home',layout:{},sort:'manual',showDone:{},sideHidden:false,theme:'auto',density:'normal',qaMode:'task',calMode:'month',calDate:'',revOff:0,ptab:{},recScope:'future'};
try{Object.assign(ui,JSON.parse(localStorage.getItem('mt-ui')||'{}'))}catch(e){}
export const saveUi=()=>{try{localStorage.setItem('mt-ui',JSON.stringify(ui))}catch(e){}};
export const F={q:'',due:'all',pri:0,st:'all',per:'',pid:''};
export const IO={write:()=>{},render:()=>{},srcFor:()=>'u'};

/* ---------- المسميات ---------- */
export const DEF_L={company:'الشركة',general:'المهام العامة',all:'كل المشاريع',projects:'المشاريع',personal:'شخصي',family:'العائلة',
  new:'جديدة',doing:'جارية',waiting:'بانتظار شخص',done:'منجزة',postponed:'مؤجلة',cancelled:'ملغاة',
  p4:'عاجلة',p3:'عالية',p2:'متوسطة',p1:'منخفضة',p0:'بدون أولوية'};
export const L_NAMES={company:'المهام غير التابعة لمشروع',general:'شاشة المهام العامة',all:'نطاق كل المشاريع',projects:'عنوان قائمة المشاريع',personal:'المهام الشخصية',family:'مساحة العائلة',
  new:'حالة: جديدة',doing:'حالة: جارية',waiting:'حالة: بانتظار شخص',done:'حالة: منجزة',postponed:'حالة: مؤجلة',cancelled:'حالة: ملغاة',
  p4:'أولوية: عاجلة',p3:'أولوية: عالية',p2:'أولوية: متوسطة',p1:'أولوية: منخفضة',p0:'بدون أولوية'};
export const L=k=>{const v=S.meta?.labels?.[k];return v&&String(v).trim()?String(v).trim():DEF_L[k]};
export const ST_KEYS=['new','doing','waiting','postponed','done','cancelled'];
export const BOARD_ST=['new','doing','waiting','done'];
export const PRI=n=>L('p'+n);
export const PRI_C={4:'var(--bad)',3:'var(--warn)',2:'var(--acc)',1:'var(--mut)',0:'var(--mut)'};

/* ---------- المشاريع والأشخاص ---------- */
export const PSTAT={plan:'تخطيط',active:'نشط',hold:'متوقف',done:'مكتمل'};
export const projects=all=>Object.values(S.p).filter(p=>all||!p.archived).sort((a,b)=>(a.order||0)-(b.order||0));
export const pname=id=>S.p[id]?.name||'';
export function pnums(){const ps=Object.values(S.p).sort((a,b)=>(a.createdAt||0)-(b.createdAt||0)||(a.order||0)-(b.order||0)||(a.id<b.id?-1:1));const used=new Set(ps.filter(p=>p.num).map(p=>+p.num));const m={};let n=1;for(const p of ps){if(p.num){m[p.id]=+p.num;continue}while(used.has(n))n++;m[p.id]=n;used.add(n)}return m}
export const people=()=>S.meta.people||[];
export const person=id=>people().find(p=>p.id===id);

/* ---------- المهام ---------- */
export const allTasks=()=>Object.values(S.t);
export const live=t=>!t.deleted&&!t.archived;
export function pidsOf(t){if(t.scope==='all')return projects().map(p=>p.id);if(t.scope==='some')return(t.pids||[]).filter(i=>S.p[i]);return[]}
export const isMulti=t=>t.scope==='all'||(t.scope==='some'&&pidsOf(t).length>1);
export const isEach=t=>isMulti(t)&&t.mode!=='once';
export const isWork=t=>!['personal','family'].includes(t.scope);
export function isDone(t){if(t.status==='cancelled')return false;if(isEach(t)){const ps=pidsOf(t);return ps.length>0&&ps.every(p=>t.doneP?.[p])}return!!t.done}
export const isClosed=t=>isDone(t)||t.status==='cancelled';
export const isOpen=t=>live(t)&&!isClosed(t);
export const doneIn=(t,pid)=>isEach(t)&&pid?!!t.doneP?.[pid]:isDone(t);
export const statusIn=(t,pid)=>doneIn(t,pid)?'done':t.status==='cancelled'?'cancelled':(t.status&&t.status!=='done'?t.status:'new');
export const inProject=(t,pid)=>pidsOf(t).includes(pid);
export const isLate=t=>isOpen(t)&&t.due&&t.due<today();
export const pri=t=>t.pri??0;
export function openTasks(){return allTasks().filter(isOpen)}

/* روابط المهام قد تأتي من ملف مستورد أو من عضو آخر: لا يُقبل منها ما ينفذ كوداً مثل javascript: */
export function safeUrl(u){u=String(u||'').trim();if(!u)return'';if(/^(https?|mailto|tel):/i.test(u))return u;return /^[a-z][a-z0-9+.-]*:(?!\d)/i.test(u)?'':'https://'+u}
/* ترحيل البيانات القديمة عند القراءة: الأولويات القديمة 0..3 تصبح 1,0,3,4 */
/* ---------- قوائم يعدّلها أكثر من شخص (خطوات المهمة وبنود القائمة) ----------
   كل بند يُحفظ وحده: o ترتيبه، وu وقت آخر تعديل عليه. فتأشير شخص على بند لا يمحو بنداً أضافه غيره في اللحظة نفسها.
   القوائم القديمة بلا o وu تُقرأ كما هي، وتأخذ الترتيب عند أول تعديل. */
export const LISTS={t:'steps',n:'items'};
const allIds=l=>Array.isArray(l)&&l.every(x=>x&&typeof x==='object'&&x.id);
/* القراءة: نسختان للبند نفسه تعني تعديلين متزامنين، فيُعرض الأحدث وتُحفظ الأخرى في dup لتُزال مع التعديل القادم */
export function readList(raw){
  if(!allIds(raw))return{list:raw,dup:[]};
  let top=0;const best=new Map(),dup=[];
  raw.forEach((x,i)=>{const at=typeof x.o==='number'?x.o:top+1e-6;top=Math.max(top,at);const e={x,at,i},b=best.get(x.id);if(!b){best.set(x.id,e);return}if((x.u||0)>=(b.x.u||0)){dup.push(b.x);best.set(x.id,e)}else dup.push(x)});
  return{list:[...best.values()].sort((a,b)=>a.at-b.at||a.i-b.i).map(e=>e.x),dup};
}
/* يعطي كل بند رقم ترتيب متصاعداً بتغيير أقل عدد من البنود: ما كان ترتيبه صحيحاً يبقى، والمنقول أو الجديد يأخذ رقماً بين جاريه */
export function orderList(l){
  const v=l.map(x=>typeof x.o==='number'?x.o:null),n=l.length,len=Array(n).fill(0),pre=Array(n).fill(-1);let end=-1;
  for(let i=0;i<n;i++){if(v[i]===null)continue;len[i]=1;for(let j=0;j<i;j++)if(v[j]!==null&&v[j]<v[i]&&len[j]+1>len[i]){len[i]=len[j]+1;pre[i]=j}if(end<0||len[i]>len[end])end=i}
  const fix=new Set();for(let i=end;i>=0;i=pre[i])fix.add(i);
  const out=l.map((x,i)=>fix.has(i)?v[i]:null);
  for(let i=0;i<n;){if(out[i]!==null){i++;continue}let j=i;while(j<n&&out[j]===null)j++;const c=j-i,hi=j<n?out[j]:null,lo=i?out[i-1]:hi===null?0:hi-c-1,st=hi===null?1:(hi-lo)/(c+1);
    if(st<1e-6)return l.map((x,q)=>x.o===q+1?x:{...x,o:q+1});
    for(let q=0;q<c;q++)out[i+q]=lo+st*(q+1);i=j}
  return l.map((x,i)=>x.o===out[i]?x:{...x,o:out[i]});
}
/* الفرق بين القائمتين بنداً بنداً: ما يُزال من المحفوظ وما يُضاف إليه، والقائمة الجديدة بعد ترقيمها. null: لا يمكن الدمج (بند بلا معرّف) */
export function listDiff(prev,next,dup,now){
  prev=prev||[];if(!allIds(prev)||!allIds(next)||new Set(next.map(x=>x.id)).size!==next.length)return null;
  const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),old=new Map(prev.map(x=>[x.id,x]));
  const list=orderList(next.map(x=>{const p=old.get(x.id);return p&&eq(p,x)?p:{...x,u:Math.max(now,((p&&p.u)||0)+1)}}));
  const add=list.filter(x=>!eq(old.get(x.id),x)),keep=new Set(list.filter(x=>eq(old.get(x.id),x)).map(x=>x.id));
  return{list,add,del:[...prev.filter(x=>!keep.has(x.id)),...(dup||[])]};
}
export function normTask(t){
  if(!t.pv){const m={0:1,1:0,2:3,3:4};t.pri=m[t.pri??1]??0;t.pv=2;t._mig=1}
  if(!t.scope)t.scope='company';if(!t.status)t.status=t.done?'done':'new';
  if(Array.isArray(t.links)&&t.links.some(l=>!l||safeUrl(l.u)!==l.u))t.links=t.links.map(l=>l&&safeUrl(l.u)?{...l,u:safeUrl(l.u)}:null).filter(Boolean);
  return t;
}
export function addLog(t,x,extra){t.log=[...(t.log||[]),{at:Date.now(),x,...(extra||{})}].slice(-60)}

/* الحفظ: كل تغيير يمر من هنا ثم يُرسل للمزامنة */
/* وقت التعديل يتزايد دائماً: به تُعرف لقطة المزامنة الأقدم من تعديل محلي (انظر applySnap) */
const stamp=prev=>Math.max(Date.now(),(prev?.updatedAt||0)+1);
export function put(k,o,noRender){const prev=S[k][o.id];o.updatedAt=stamp(prev);S[k][o.id]=o;IO.write(k,o,prev);if(!S.meta.started&&k!=='meta')putMeta({started:true});if(!noRender)IO.render()}
export function hardDrop(k,id){const prev=S[k][id];delete S[k][id];IO.write(k,null,prev,id);IO.render()}
export function putMeta(m){const prev=S.meta;S.meta={...S.meta,...m,updatedAt:stamp(prev)};IO.write('meta',S.meta,prev)}
export function edit(id,fn,logx,noRender,extra){const old=S.t[id];if(!old)return;const t=clone(old);fn(t);if(logx)addLog(t,logx,extra);put('t',t,noRender);return t}
export function editN(id,fn,noRender){const old=S.n[id];if(!old)return;const n=clone(old);fn(n);put('n',n,noRender);return n}
export function addPerson(name){name=String(name||'').replace(/_/g,' ').trim();if(!name)return null;const ex=people().find(p=>norm(p.name)===norm(name));if(ex)return ex;const p={id:nid(),name};putMeta({people:[...people(),p]});return p}

/* ---------- التكرار ---------- */
export const REP={'':'لا يتكرر',daily:'يومياً',work:'أيام العمل',weekly:'أسبوعياً',monthly:'شهرياً',yearly:'سنوياً',days:'أيام محددة',every:'فترة مخصصة'};
export const WDN=['الأحد','الإثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
export const UNIT={d:'يوم',w:'أسبوع',m:'شهر'};
export function repText(t){
  if(!t.rep)return'';
  if(t.rep==='days')return'كل '+(t.repDays||[]).map(d=>WDN[d]).join(' و')||REP.days;
  if(t.rep==='every'){const n=t.repN||2,u=t.repU||'d';return'كل '+(n===1?UNIT[u]:n===2?{d:'يومين',w:'أسبوعين',m:'شهرين'}[u]:n+' '+{d:'أيام',w:'أسابيع',m:'أشهر'}[u])}
  return REP[t.rep];
}
/* يوم الشهر الأصلي للسلسلة: مهمة يوم ٣١ تصير ٢٨ في فبراير ثم تعود ٣١ في مارس، ولا تثبت على ٢٨.
   يُعرف من أول مهمة في السلسلة، ولا يُستخدم إلا إذا كان الموعد الحالي آخر يوم في شهره */
const dayOf=s=>+String(s).slice(8,10),lastDay=s=>{const p=parseD(s);return new Date(p.getFullYear(),p.getMonth()+1,0).getDate()};
export function anchorDay(t){const o=S.t[t.ser]?.due;const days=[t.due,o].filter(Boolean).map(dayOf);return Math.max(0,...days)}
function addMonths(x,n,t){const y=addM(x,n),a=anchorDay(t);if(dayOf(x)!==lastDay(x)||a<=dayOf(y))return y;return y.slice(0,8)+pad(Math.min(a,lastDay(y)))}
export function stepDue(x,t){
  const r=t.rep;
  if(r==='daily')return addD(x,1);if(r==='weekly')return addD(x,7);if(r==='monthly')return addMonths(x,1,t);if(r==='yearly')return addMonths(x,12,t);
  if(r==='work'){let y=addD(x,1);while([5,6].includes(parseD(y).getDay()))y=addD(y,1);return y}
  if(r==='days'){const ds=t.repDays?.length?t.repDays:[parseD(x).getDay()];let y=addD(x,1);for(let i=0;i<8&&!ds.includes(parseD(y).getDay());i++)y=addD(y,1);return y}
  if(r==='every'){const n=Math.max(1,t.repN||1);return t.repU==='m'?addMonths(x,n,t):addD(x,n*(t.repU==='w'?7:1))}
  return addD(x,1);
}
export function nextDue(due,t){const T=today();let d=stepDue(due||T,t),g=0;while(d<T&&g++<800)d=stepDue(d,t);return d}
/* تكرارات متوقعة (للتقويم فقط، لا تُحفظ) */
export function occurrences(t,from,to){const out=[];if(!t.rep||!t.due||isClosed(t))return out;let d=t.due,g=0;while(d<=to&&g++<400){if(d>=from&&d!==t.due)out.push(d);d=stepDue(d,t)}return out}
/* مواعيد تذكير المهمة. المفتاح نفسه يستخدمه التطبيق وخدمة الإرسال حتى لا يصل التذكير مرتين */
export const remKey=(t,m,n)=>t.id+'|'+t.due+'|'+(t.time||'')+'|'+m+'|'+n;
export const remBase=t=>new Date(t.due+'T'+(t.time||'09:00')+':00').getTime();
export function remindersOf(t){if(!isOpen(t)||!t.due||!(t.rem||[]).length)return[];const o=[];for(const m of t.rem)for(let n=0;n<=(t.remEvery?12:0);n++)o.push({k:remKey(t,m,n),at:remBase(t)-m*6e4+n*(t.remEvery||0)*6e4,m});return o}
export const reminderBody=(t,m)=>(t.time?fTime(t.time)+' · ':'')+scopeText(t)[2]+' · '+(m>0?(m>=1440?'غداً':'بعد '+(m>=60?m/60+' ساعة':m+' دقيقة')):m<0?'متأخرة':'الآن');
export const TPL=['title','notes','pri','time','scope','pids','mode','steps','owner','ppl','appr','links','rem','remEvery','sec','type','rep','repDays','repN','repU'];
export const pick=(o,ks)=>{const r={};for(const k of ks)if(o[k]!==undefined)r[k]=clone(o[k]);return r};

/* إنجاز مهمة؛ يُرجع رقم النسخة التالية إن كانت متكررة */
export function setDone(id,pid,val){
  const each=isEach(S.t[id]);
  const t=edit(id,t=>{
    if(isEach(t)){t.doneP={...(t.doneP||{})};if(pid)t.doneP[pid]=val;else for(const p of pidsOf(t))t.doneP[p]=val}
    else{t.done=val}
    if(val&&isDone(t))t.status='done';else if(!val&&(t.status==='done'))t.status='new';
    t.doneAt=isDone(t)?Date.now():null;
  },(val?'أُنجزت':'أُعيد فتحها')+(each&&pid?' في '+pname(pid):''),false,val?{k:'done',pid:each&&pid?pid:null}:null);
  if(val&&t&&isDone(t)&&t.rep)return spawnNext(t);
  return null;
}
export function spawnNext(t){
  const base={...t,...(t.serT||{})};const due=nextDue(t.due,base);const ser=t.ser||t.id;
  const id=(ser+'-'+due.replace(/-/g,'')).replace(/[^A-Za-z0-9_-]/g,'').slice(0,60);
  if(S.t[id]&&!S.t[id].deleted)return id;
  const now=Date.now();
  const c={...clone(base),id,ser,done:false,doneP:{},status:'new',waitFor:'',doneAt:null,due,start:'',steps:(base.steps||[]).map(s=>({...s,d:false})),appr:(base.appr||[]).map(a=>({...a,ok:false})),createdAt:now,order:t.order,log:[{at:now,x:'تكررت تلقائياً ('+repText(base)+')'}]};
  delete c.sample;delete c.rv;delete c.deleted;delete c.archived;
  put('t',c);edit(t.id,x=>{x.ser=ser;x.rep='';delete x.serT},null,true);return id;
}
export function setStatus(id,st,pid){
  const t0=S.t[id];if(!t0)return;
  if(st==='done'){if(!doneIn(t0,pid))return setDone(id,pid,true);return}
  edit(id,t=>{if(isEach(t)){if(pid&&t.doneP?.[pid])t.doneP={...t.doneP,[pid]:false}}else t.done=false;t.doneAt=st==='cancelled'?Date.now():null;t.status=st},'الحالة: '+L(st));
}
export function newTask(o){
  const t={id:nid(),title:'',notes:'',scope:'company',pids:[],mode:'each',done:false,doneP:{},status:'new',waitFor:'',pri:0,pv:2,start:'',due:'',time:'',steps:[],links:[],order:Date.now(),createdAt:Date.now(),log:[],...o};
  if(t.rep&&!t.ser)t.ser=t.id;
  addLog(t,'أُنشئت');put('t',t);return t;
}
export function softDelete(id){edit(id,t=>t.deleted=Date.now(),'نُقلت إلى المحذوفات')}
/* استعادة مهمة حُذف مشروعها: تنتقل لمهام الشركة بدل أن تبقى معلقة بلا مشروع */
export function restore(id){const o=S.t[id];if(!o)return;const orphan=o.scope==='some'&&!(o.pids||[]).some(i=>S.p[i]);
  edit(id,t=>{delete t.deleted;delete t.archived;if(t.scope==='some')t.pids=(t.pids||[]).filter(i=>S.p[i]);if(orphan){t.scope='company';t.pids=[]}},orphan?'استُعيدت إلى «'+L('company')+'» لأن مشروعها محذوف':'استُعيدت')}

/* ---------- الملاحظات ---------- */
export const allNotes=()=>Object.values(S.n);
export const liveN=n=>!n.deleted&&!n.archived;
export function newNote(o){const n={id:nid(),title:'',html:'',kind:'note',items:[],pinned:false,tags:[],scope:'company',pids:[],createdAt:Date.now(),...o};put('n',n);return n}
export const noteText=n=>(n.title||'')+' '+String(n.html||'').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&[a-z]+;/g,' ')+' '+(n.items||[]).map(i=>i.t).join(' ');

/* ---------- النطاق ---------- */
export function scopeText(o){
  if(o.scope==='company')return['co','co',L('company')];
  if(o.scope==='personal')return['user','me',L('personal')];
  if(o.scope==='family')return['home','fam',L('family')];
  if(o.scope==='all')return['stack','gen',L('all')];
  const ps=(o.pids||[]).filter(i=>S.p[i]);
  if(ps.length===1)return['dot','pj',pname(ps[0]),S.p[ps[0]].color];
  if(!ps.length)return['folder','pj','بلا مشروع'];
  return['stack','gen',ps.length+' مشاريع'];
}
export function scopeChip(o){
  const[i,c,x,col]=scopeText(o);
  const lead=i==='dot'?`<span class="dot" style="background:${esc(col)}"></span>`:ic(i);
  return `<span class="chip sc-${c}">${lead}<span class="ct">${esc(x)}</span></span>`;
}
export function dueLabel(t){
  if(!t.due)return null;const n=diffD(t.due,today());let x,c='';
  if(n<0&&!isClosed(t)){x=n===-1?'أمس':n===-2?'قبل يومين':'متأخرة '+(-n)+' أيام';c='late'}
  else if(n===0){x='اليوم';c='today'}else if(n===1)x='غداً';else if(n===-1)x='أمس';
  else if(n>1&&n<7)x=fW.format(parseD(t.due));else x=fDMs.format(parseD(t.due));
  if(t.time)x+=' '+fTime(t.time);return{x,c};
}

/* ---------- الإضافة السريعة بالعربية ---------- */
const AD='٠١٢٣٤٥٦٧٨٩',FD='۰۱۲۳۴۵۶۷۸۹';
export const nd=s=>String(s).replace(/[٠-٩]/g,d=>AD.indexOf(d)).replace(/[۰-۹]/g,d=>FD.indexOf(d));
export const norm=s=>String(s).replace(/[_\s]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/^ال/,'').toLowerCase();
const WD=[['الأحد','الاحد'],['الإثنين','الاثنين'],['الثلاثاء','الثلاثا'],['الأربعاء','الاربعاء','الأربعا','الاربعا'],['الخميس'],['الجمعة','الجمعه'],['السبت']];
export const initials=n=>n.split(/\s+/).map(w=>norm(w)[0]||'').join('');
const FAM_W=['المنزل','البيت','العائلة','العائله','الأولاد','الاولاد','الأطفال','الاطفال','المدرسة','المدرسه','التسوق','مقاضي','البقالة','الزوجة','الوالدة','الوالد'];
export function resolveTag(tok){
  tok=nd(tok);const k=norm(tok);if(!k)return null;
  if(/^\d+$/.test(tok)){const m=pnums();const p=projects().find(p=>m[p.id]===+tok);return p?{pid:p.id}:null}
  if(k===norm(L('company'))||k==='شركه')return{scope:'company'};
  if(k===norm(L('personal'))||['شخصي','خاص','لي'].includes(k))return{scope:'personal'};
  if(k===norm(L('family'))||['عائله','بيت','منزل','اسره'].includes(k))return{scope:'family'};
  if(k===norm(L('all'))||['كل','الكل','كلالمشاريع','جميعالمشاريع','عام','عامه'].includes(k))return{scope:'all'};
  const ps=projects();
  const p=ps.find(p=>norm(p.name)===k)||ps.find(p=>norm(p.name).startsWith(k)||p.name.split(/\s+/).some(w=>norm(w).startsWith(k)))||ps.find(p=>initials(p.name).startsWith(k))||ps.find(p=>norm(p.name).includes(k));
  return p?{pid:p.id}:null;
}
const MONTHS=[['يناير','كانون الثاني'],['فبراير','شباط'],['مارس','آذار','اذار'],['أبريل','ابريل','إبريل','نيسان'],['مايو','أيار','ايار'],['يونيو','يونيه','حزيران'],['يوليو','يوليه','تموز'],['أغسطس','اغسطس','آب'],['سبتمبر','أيلول','ايلول'],['أكتوبر','اكتوبر','تشرين الأول'],['نوفمبر','تشرين الثاني'],['ديسمبر','كانون الأول']];
const ask=(r,a)=>{(r.ask=r.ask||[]).push(a)};
/* أوقات اليوم: الكلمة مع رقم تحدد الصباح أو المساء، والكلمة وحدها تحتاج اختيار ساعة */
const P_AM=/^(صباحاً|صباحا|الصبح|الصباح|صباح|ص|الفجر|فجرا|الضحى|ضحى)$/,P_NOON=/^(الظهر|ظهرا|ظهراً)$/,P_NIGHT=/^(بالليل|الليل|ليلا|ليلاً)$/;
const PER='صباحاً|صباحا|الصبح|الصباح|صباح|الفجر|فجرا|الضحى|ضحى|بعد\\s+الظهر|بعد\\s+الضهر|الظهر|ظهراً|ظهرا|العصر|عصراً|عصرا|المغرب|مساءً|مساءا|مساء|المساء|العشاء|بالليل|الليل|ليلاً|ليلا|ص|م';
const FRAC='و\\s*نصف|و\\s*نص|و\\s*ربع|و\\s*ثلث|(?:إلا|الا)\\s*ربع|(?:إلا|الا)\\s*ثلث';
const SLOTS=[[/^(الصبح|الصباح|صباحاً|صباحا)$/,'الصباح',['08:00','09:00','10:00']],[/^(الضحى)$/,'الضحى',['09:00','10:00','11:00']],[/^بعد\s+(الظهر|الضهر)$/,'بعد الظهر',['13:00','14:00','15:00']],[/^(الظهر)$/,'الظهر',['12:00','12:30','13:00']],
  [/^(العصر)$/,'العصر',['15:30','16:00','17:00']],[/^(المغرب)$/,'المغرب',['18:00','18:30','19:00']],[/^(العشاء)$/,'العشاء',['19:30','20:00','21:00']],[/^(المساء|مساءً|مساء)$/,'المساء',['19:00','20:00','21:00']],[/^(بالليل|الليل)$/,'الليل',['21:00','22:00','23:00']]];
const hm=t=>{const[h,m]=t.split(':').map(Number);return (h%12||12)+(m?':'+pad(m):'')+' '+(h<12?'ص':'م')};
/* ساعات معقولة لكل فترة: «10 العصر» ليست الساعة ١٠، فالرقم جزء من العنوان */
const P_RANGE=[[/^(العصر|عصراً|عصرا)$/,[3,4,5,6]],[/^المغرب$/,[5,6,7,8]],[/^(الظهر|ظهراً|ظهرا)$/,[11,12,1,2,3]],[/^بعد (الظهر|الضهر)$/,[12,1,2,3,4,5,6]],[/^العشاء$/,[6,7,8,9,10,11,12]],[/^(الفجر|فجرا)$/,[3,4,5,6]],[/^(الضحى|ضحى)$/,[7,8,9,10,11,12]]];
/* كلمات بعد الرقم تدل على كمية لا وقت، وأفعال يغلب أن يليها مقاس */
const UNITS=/^(متر|مترا|متراً|أمتار|امتار|م²|م2|م٢|م3|سم|مم|كم|كيلو|كجم|كغ|طن|لتر|جالون|ريال|دينار|درهم|حبة|حبه|حبات|كرتون|كراتين|علبة|علب|كيس|أكياس|اكياس|لوح|ألواح|الواح|قطعة|قطع|رول|شخص|أشخاص|اشخاص|عمال|عامل|نسخة|نسخ|صفحة|صفحات|بوصة|إنش|انش|درجة|%)$/;
const BUY=/\s(شراء|اشتر|اشتري|توريد|طلب|استلام|قص|تركيب|تمديد|حفر|صب|فرش|دهان|تفصيل|نقل)\s/;
const MEET=/\s(اجتماع|موعد|لقاء|زيارة|مقابلة|اتصال|اتصل|مكالمة|حضور|طبيب|دكتور|رحلة|حفل|عشاء|غداء)\s/;
const JOIN=/^(مع|في|عند|على|عن|من|إلى|الى|حول|بخصوص|بشأن|بعد|قبل|ثم|حتى|و\S+|بال\S+|لل\S+|وال\S+)$/;
const LEAD='(?:(?:قبل|حتى|لغاية|عند|على|في)\\s+)?';
function parseTime(s,r,set,now){
  /* فترة: من 4 إلى 5 العصر. الوقت هو البداية، والعبارة تبقى في العنوان لأن وقت النهاية لا حقل له */
  const rg=s.match(new RegExp('\\s(?:من\\s+)?(?:(?:الساعة|الساعه)\\s+)?(\\d{1,2})(?::(\\d{2}))?\\s*('+PER+')?\\s*(?:إلى|الى|حتى|لين)\\s+(?:(?:الساعة|الساعه)\\s+)?(\\d{1,2})(?::(\\d{2}))?\\s*('+PER+')(?=\\s)'));
  if(rg&&+rg[1]>0&&+rg[1]<=12&&+rg[4]>0&&+rg[4]<=12){
    const h24=(h,p)=>P_AM.test(p)?h%12:P_NOON.test(p)?(h>=1&&h<=5?h+12:h):P_NIGHT.test(p)&&h===12?0:h%12+12;
    const e=h24(+rg[4],rg[6]);let b;if(rg[3])b=h24(+rg[1],rg[3]);else{b=+rg[1]%12+12;if(b>=e&&+rg[1]%12<e)b=+rg[1]%12;if(e<12)b=+rg[1]%12}
    r.time=pad(b)+':'+(rg[2]||'00');return}
  const re=new RegExp('\\s'+LEAD+'(الساعة|الساعه|س)?\\s*(\\d{1,2})(?:([:.])(\\d{2}))?(?:\\s*('+FRAC+'))?(?:\\s*('+PER+'))?(?=\\s)','g');
  for(const m of s.matchAll(re)){
    const pre=m[1],sep=m[3],mm=m[4],fr=(m[5]||'').replace(/\s/g,''),per=(m[6]||'').replace(/\s+/g,' ');let h=+m[2];
    if(!pre&&!mm&&!fr&&!per)continue;           /* رقم عادي في العنوان، ليس وقتاً */
    if(sep==='.'&&!pre&&!per)continue;          /* كسر عشري مثل 2.5 */
    if(h>23||(mm&&+mm>59))continue;
    const next=s.slice(m.index+m[0].length).trim().split(/\s+/)[0]||'';
    if(!pre&&!per&&UNITS.test(next))continue;   /* 3 ونص متر */
    const rng=P_RANGE.find(x=>x[0].test(per));if(rng&&h<13&&!rng[1].includes(h))continue;
    if(per==='م'&&!pre&&(sep!==':')){
      /* «5 م»: مساءً أم متر؟ */
      if(h>12||h===0||/^(مربع|طولي|طول|مكعب|عرض|ارتفاع|عمق)$/.test(next))continue;
      const buy=BUY.test(s),meet=MEET.test(s);
      if(buy&&!meet){
        if(next&&!JOIN.test(next))continue;
        const w=m[0].trim();ask(r,{id:'unit',word:w,q:'«'+w+'» وقت أم مقاس؟',opts:[{t:hm(pad(h===12?12:h+12)+':'+(mm||'00')),v:{time:pad(h===12?12:h+12)+':'+(mm||'00')}},{t:'مقاس بالمتر',v:{unit:1},keep:1}]});return}
      if(!meet&&next&&!JOIN.test(next)){
        const w=m[0].trim();ask(r,{id:'unit',word:w,q:'«'+w+'» وقت أم مقاس؟',opts:[{t:hm(pad(h===12?12:h+12)+':'+(mm||'00')),v:{time:pad(h===12?12:h+12)+':'+(mm||'00')}},{t:'مقاس بالمتر',v:{unit:1},keep:1}]});return}
    }
    let min=mm?+mm:0;
    if(/نص/.test(fr))min=30;else if(/ربع/.test(fr)&&/^و/.test(fr))min=15;else if(/ثلث/.test(fr)&&/^و/.test(fr))min=20;
    else if(/ربع/.test(fr)){h=h-1;min=45}else if(/ثلث/.test(fr)){h=h-1;min=40}
    if(h<0)h=23;
    if(per){
      if(P_AM.test(per)){if(h===12)h=0}
      else if(P_NOON.test(per)){if(h>=1&&h<=5)h+=12}
      else if(P_NIGHT.test(per)&&h===12)h=0;
      else if(h<12)h+=12;
      r.time=pad(h)+':'+pad(min);
    }else if(h>=13||h===0){r.time=pad(h)+':'+pad(min)}
    else{
      /* ساعة بين ١ و١٢ دون صباحاً أو مساءً: نفترض الأقرب لساعات العمل ونسأل */
      const am=pad(h===12?0:h)+':'+pad(min),pm=pad(h===12?12:h+12)+':'+pad(min);
      const gone=r.due===ymd(now)&&am<pad(now.getHours())+':'+pad(now.getMinutes());const def=h===12?pm:h>=7&&!gone?am:pm;r.time=def;
      if(h!==12)ask(r,{id:'time',q:'الساعة '+h+(min?':'+pad(min):'')+' صباحاً أم مساءً؟',opts:[{t:'صباحاً',v:{time:am}},{t:'مساءً',v:{time:pm}}],def:{time:def}});
    }
    set(s.replace(m[0],' '));return;
  }
  /* كلمة وقت وحدها (بكرة العصر): تبقى في العنوان حتى يختار المستخدم الساعة */
  const w=s.match(/\s(بعد\s+(?:الظهر|الضهر)|الصبح|الصباح|صباحاً|صباحا|الضحى|الظهر|العصر|المغرب|العشاء|المساء|مساءً|مساء|بالليل)(?=\s)/);
  if(w){const sl=SLOTS.find(x=>x[0].test(w[1].replace(/\s+/g,' ')));if(sl)ask(r,{id:'slot',word:w[1],q:'أي ساعة '+sl[1]+'؟',opts:sl[2].map(t=>({t:hm(t),v:{time:t}}))})}
}
/* حماية أرقام ليست وقتاً ولا تاريخاً قبل التحليل: أسماء المشاريع (الربوة 2) والأدوار والعقود والقطع (رقم 10، القطعة 12/3).
   تُستبدل خاناتها برموز داخلية ثم تعود كما كانت في العنوان */
const MASK=0xE000;
const mask=x=>x.replace(/\d/g,d=>String.fromCharCode(MASK+ +d)).replace(/\//g,'\uE00A').replace(/\./g,'\uE00B');
const unmask=x=>x.replace(/[\uE000-\uE009]/g,c=>c.charCodeAt(0)-MASK).replace(/\uE00A/g,'/').replace(/\uE00B/g,'.');
const LABEL='رقم|رقمه|الدور|دور|الأدوار|الطابق|طابق|الفيلا|فيلا|الفلة|فلة|الشقة|شقة|الشقه|شقه|القطعة|قطعة|القطعه|قطعه|البلوك|بلوك|المبنى|مبنى|العمارة|عمارة|العماره|عماره|البرج|برج|المرحلة|مرحلة|المرحله|مرحله|الدفعة|الدفعه|الغرفة|غرفة|الوحدة|وحدة|المخطط|مخطط|الباب|باب|البوابة|بوابة|البند|بند|الصفحة|صفحة|المستودع|مستودع|الشارع|شارع|طريق|المنطقة|منطقة|الزون|زون|نموذج|النموذج|الإصدار|الملحق|ملحق';
const rx=x=>x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/[أإآا]/g,'[أإآا]').replace(/[ةه]/g,'[ةه]').replace(/[ىي]/g,'[ىي]');
function protect(s){
  for(const p of projects()){const w=nd(p.name).trim().split(/\s+/);
    for(let i=0;i<w.length;i++){const part=w.slice(i);if(!part.some(x=>/\d/.test(x))||(part.length<2&&/^\d+$/.test(part[0])))continue;
      s=s.replace(new RegExp('\\s'+part.map(rx).join('\\s+')+'(?=\\s)','g'),mask)}}
  return s.replace(new RegExp('(\\s(?:'+LABEL+')\\s+)(\\d[\\d/.:-]*)(?=\\s)','g'),(m,a,b)=>a+mask(b));
}
/* الساعة كتابةً: الساعة الرابعة، الساعة تسعة */
const HOURS=[['الحادية عشرة|الحادية عشر|الحاديه عشر|احدعش|إحدى عشرة|احدى عشر',11],['الثانية عشرة|الثانية عشر|الثانيه عشر|اثنعش|اثنا عشر|اثني عشر',12],['الواحدة|الواحده|واحدة|واحده|وحده|وحدة',1],['الثانية|الثانيه|ثنتين|اثنتين|ثنتين',2],['الثالثة|الثالثه|ثلاثة|ثلاثه|ثلاث',3],['الرابعة|الرابعه|أربعة|اربعة|اربعه|أربع|اربع',4],['الخامسة|الخامسه|خمسة|خمسه|خمس',5],['السادسة|السادسه|ستة|سته|ست',6],['السابعة|السابعه|سبعة|سبعه|سبع',7],['الثامنة|الثامنه|ثمانية|ثمانيه|ثمان',8],['التاسعة|التاسعه|تسعة|تسعه|تسع',9],['العاشرة|العاشره|عشرة|عشره|عشر',10]];
/* كلمات ربط تبقى معلقة في آخر العنوان بعد أخذ الموعد منه */
const tidy=t=>t.replace(/(\s(يوم|في|الساعة|الساعه|قبل|حتى|لغاية|بعد|عند))+\s*$/,'').replace(/\s+/g,' ').trim();
const realDate=(y,m,d)=>{const x=new Date(y,m-1,d);return x.getMonth()===m-1&&x.getDate()===d};
/* يوم من الشهر: هذا الشهر إن لم يمض، وإلا الشهر القادم */
function dayOfMonth(d,now=new Date()){const T=ymd(now);const y=now.getFullYear(),mo=now.getMonth();const last=x=>new Date(y,x+1,0).getDate();
  let c=ymd(new Date(y,mo,Math.min(d,last(mo))));if(c<T)c=ymd(new Date(y,mo+1,Math.min(d,last(mo+1))));return c}
/* تطبيق إجابات المستخدم على أسئلة الالتباس */
export function applyAnswers(r,ans,now=new Date()){
  if(!r.ask||!ans)return r;
  for(const a of r.ask){const v=ans[a.id];const o=v!=null&&a.opts.find(x=>JSON.stringify(x.v)===v);if(!o)continue;a.done=1;
    Object.assign(r,o.v);if(a.word&&!o.keep)r.title=tidy(' '+r.title.replace(a.word,' '))}
  if(r.time&&(!r.due||r.dueAuto)){const T=ymd(now);r.due=(pad(now.getHours())+':'+pad(now.getMinutes()))<r.time?T:addD(T,1)}
  return r;
}
export function parseQuick(raw,now=new Date()){
  /* علامات الترقيم تُزال إلا داخل رقم أو رابط (2.5، example.com)، وعلامة الاستفهام في الآخر تعود للعنوان */
  let s=' '+nd(raw).replace(/[،,.؟?](?=[\s،,.؟?]|$)|[،؟]/g,' ')+' ';const r={tags:[]};const T=ymd(now);const isQ=/[؟?]\s*$/.test(raw);
  s=s.replace(new RegExp('\\s(الساعة|الساعه)\\s+('+HOURS.map(h=>h[0]).join('|')+')(?=\\s)','g'),(m,a,w)=>' '+a+' '+HOURS.find(h=>h[0].split('|').includes(w))[1]);
  const take=(re,fn)=>{const m=s.match(re);if(!m)return false;const f=fn(m);if(f===false)return false;if(f!=='keep')s=s.replace(m[0],' ');return true};
  /* تاريخ: تؤخذ معه كلمة الربط قبله («قبل الخميس»، «في 15 يناير»)، و«بعد الخميس» تعني اليوم الذي يليه */
  const takeD=(re,fn)=>{const m=s.match(re);if(!m)return false;const f=fn(m);if(f===false)return false;if(f==='keep')return true;
    let h=s.slice(0,m.index);const p=h.match(/\s(في|قبل|حتى|لغاية|بعد|بتاريخ|يوم)$/);if(p){h=h.slice(0,p.index);if(p[1]==='بعد'&&r.due)r.due=addD(r.due,1)}
    s=h+' '+s.slice(m.index+m[0].length);return true};
  const badDate=(w,y,mo)=>{const e=ymd(new Date(y,mo,0)),n=addD(e,1);ask(r,{id:'date',word:w,q:'«'+w+'» تاريخ غير موجود. أي يوم تقصد؟',opts:[e,n].map(d=>({t:fDM.format(parseD(d)),v:{due:d}}))});return false};
  let m;
  while((m=s.match(/\s#(\S+)/))){const hit=resolveTag(m[1]);s=s.replace(m[0],hit?' ':' \u0000'+m[1]+' ');if(hit)r.tags.push(hit);else r.bad=m[1]}
  s=s.replace(/\u0000/g,'');
  while((m=s.match(/\s@(\S+)/))){const nm=m[1].replace(/_/g,' ');const k=norm(nm);const p=people().find(p=>norm(p.name)===k)||people().find(p=>norm(p.name).startsWith(k));(r.ppl=r.ppl||[]).push(p?{id:p.id}:{name:nm});s=s.replace(m[0],' ')}
  s=protect(s);
  take(/^\s(موعد|اجتماع)(?=\s)/,m=>{r.type='appt';if(m[1]==='اجتماع')return false});
  if(!r.type&&/^\s(اجتماع|لقاء|زيارة)\s/.test(s))r.type='appt';
  /* «غير مهم» قبل «مهم»، والصفات (عالية الجودة، متوسطة الحجم) ليست أولوية */
  const ADJ='(?!\\s+ال(?!يوم|ساع|أحد|احد|إثنين|اثنين|ثلاث|أربع|اربع|خميس|جمعة|جمعه|سبت|أسبوع|اسبوع|شهر))(?=\\s)';
  take(/\s((?:أولوية\s+|اولوية\s+)منخفض[ةه]|غير\s+(?:مهم[ةه]?|عاجل[ةه]?))(?=\s)/,()=>r.pri=1)||take(new RegExp('\\s(منخفضة|منخفضه)'+ADJ),()=>r.pri=1)
  ||take(/\s(عاجل|عاجلة|عاجله|ضروري|!!!)(?=\s)/,()=>r.pri=4)||take(/\s(مهم[ةه]?\s+جد(?:ًا|اً|ا)|مهم|أولوية\s+عالية|اولوية\s+عالية|!!)(?=\s)/,()=>r.pri=3)||take(new RegExp('\\s(عالية)'+ADJ),()=>r.pri=3)||take(new RegExp('\\s((?:أولوية\\s+|اولوية\\s+)?متوسط[ةه]|!)'+ADJ),()=>r.pri=2);
  const WDn=WD.map(a=>[...a,...a.map(x=>x.replace(/^ال/,''))]);
  const nextW=w=>{let n=(w-now.getDay()+7)%7;if(n===0)n=7;return addD(T,n)};
  const wre=WDn.flat().join('|');
  const wIdx=w=>WDn.findIndex(a=>a.includes(w));
  /* كل أحد وأربعاء: أيام محددة */
  take(new RegExp('\\sكل\\s+(?:يوم\\s+)?((?:'+wre+')(?:\\s*و\\s*(?:يوم\\s+)?(?:'+wre+'))+)(?=\\s)'),m=>{
    const days=[...new Set([...m[1].matchAll(new RegExp(wre,'g'))].map(x=>wIdx(x[0])))].filter(d=>d>=0);if(days.length<2)return false;
    r.rep='days';r.repDays=days.sort((a,b)=>a-b);let d=0;while(!days.includes((now.getDay()+d)%7))d++;r.due=addD(T,d)})
  ||take(new RegExp('\\sكل\\s+(?:يوم\\s+)?('+wre+')(?=\\s)'),m=>{r.rep='weekly';r.due=nextW(wIdx(m[1]))});
  /* كل يوم 15 / يوم 15 من كل شهر: شهرياً في يوم محدد */
  /* أول أحد من كل شهر: التكرار بهذه الصيغة غير مدعوم، فنسأل بدل حفظ تكرار خاطئ */
  const nth=s.match(new RegExp('\\s((أول|اول|ثاني|ثالث|رابع|آخر|اخر)\\s+(?:يوم\\s+)?('+wre+')\\s+(?:من\\s+|في\\s+)?كل\\s+شهر)(?=\\s)'));
  if(nth){const w=wIdx(nth[3]),k={'أول':1,'اول':1,'ثاني':2,'ثالث':3,'رابع':4}[nth[2]]||0;
    const at=(y,mo)=>{const l=new Date(y,mo+1,0);if(!k)return ymd(new Date(y,mo,l.getDate()-(l.getDay()-w+7)%7));return ymd(new Date(y,mo,1+(w-new Date(y,mo,1).getDay()+7)%7+7*(k-1)))};
    let d=at(now.getFullYear(),now.getMonth());if(d<T)d=at(now.getFullYear(),now.getMonth()+1);
    ask(r,{id:'nth',word:nth[1],q:'التكرار «'+nth[1]+'» غير متاح. كيف تريده؟',opts:[{t:'مرة واحدة: '+fDM.format(parseD(d)),v:{due:d}},{t:'كل شهر بالتاريخ نفسه',v:{due:d,rep:'monthly'}}]});
    s=s.replace(nth[1],x=>'\uE00C');}
  if(!r.rep)take(/\s(?:كل\s+(?:شهر\s+)?يوم\s+(\d{1,2})(?!\s*(?:ص|م|صباح|الصب|الفجر|الضح|بعد|الظهر|ظهر|العصر|عصر|المغرب|مساء|المساء|العشاء|بالليل|الليل|ليل)[\u0600-\u06FF]*\s)|(?:يوم\s+)?(\d{1,2})\s+(?:من\s+)?كل\s+شهر)(?=\s)/,m=>{const d=+(m[1]||m[2]);if(!d||d>31)return false;r.rep='monthly';r.due=dayOfMonth(d,now)});
  if(!r.rep){
    take(/\s(يومياً|يوميا|كل\s+يوم)(?=\s)/,()=>r.rep='daily')
    ||take(/\sكل\s+(يومين)(?=\s)/,()=>{r.rep='every';r.repN=2;r.repU='d'})
    ||take(/\sكل\s+(\d{1,2})\s+(?:أيام|ايام|يوم)(?=\s)/,m=>{r.rep='every';r.repN=+m[1];r.repU='d'})
    ||take(/\sكل\s+(أسبوعين|اسبوعين)(?=\s)/,()=>{r.rep='every';r.repN=2;r.repU='w'})
    ||take(/\sكل\s+(\d{1,2})\s+(?:أسابيع|اسابيع|أسبوع|اسبوع)(?=\s)/,m=>{r.rep='every';r.repN=+m[1];r.repU='w'})
    ||take(/\sكل\s+(شهرين)(?=\s)/,()=>{r.rep='every';r.repN=2;r.repU='m'})
    ||take(/\sكل\s+(\d{1,2})\s+(?:أشهر|اشهر|شهور|شهر)(?=\s)/,m=>{r.rep='every';r.repN=+m[1];r.repU='m'})
    ||take(/\sكل\s+(سنتين)(?=\s)/,()=>{r.rep='every';r.repN=24;r.repU='m'})
    ||take(/\s(أسبوعياً|اسبوعياً|أسبوعيا|اسبوعيا|كل\s+(?:أسبوع|اسبوع))(?=\s)/,()=>r.rep='weekly')
    ||take(/\s(شهرياً|شهريا|كل\s+شهر)(?=\s)/,()=>r.rep='monthly')
    ||take(/\s(سنوياً|سنويا|كل\s+(?:سنة|سنه|عام))(?=\s)/,()=>r.rep='yearly')
    ||take(/\s(?:كل\s+)?(أيام\s+العمل|ايام\s+العمل|ايام\s+الدوام|أيام\s+الدوام)(?=\s)/,()=>r.rep='work');
  }
  /* يوم وشهر: أقرب تاريخ قادم موجود فعلاً، وإلا نسأل */
  const dayMonth=(d,mo,y,w)=>{const ys=y?[y]:[now.getFullYear(),now.getFullYear()+1];
    for(const x of ys){const c=x+'-'+pad(mo)+'-'+pad(d);if(realDate(x,mo,d)&&(y||c>=T)){r.due=c;return true}}
    return badDate(w,ys.find(x=>ymd(new Date(x,mo,0))>=T)||ys[0],mo)};
  takeD(/\sبعد\s+(بكر[ةه]|بكرا|غد(?:اً|ًا|ا)?)(?=\s)/,()=>r.due=addD(T,2))
  ||takeD(/\s(?:بعد|خلال)\s+(يومين)(?=\s)/,()=>r.due=addD(T,2))
  ||takeD(/\s(?:بعد|خلال)\s+(يوم)(?:\s+واحد)?(?=\s)(?!\s+(?:ال|\d))/,()=>r.due=addD(T,1))
  ||takeD(/\s(?:بعد|خلال)\s+(سنة|سنه|عام)(?=\s)/,()=>r.due=addM(T,12))
  ||takeD(/\s(?:بعد|خلال)\s+(\d{1,3})\s+(يوم|أيام|ايام)(?=\s)/,m=>r.due=addD(T,+m[1]))
  ||takeD(/\s(?:بعد|خلال)\s+(أسبوعين|اسبوعين)(?=\s)/,()=>r.due=addD(T,14))
  ||takeD(/\s(?:بعد|خلال)\s+(\d{1,2})\s+(?:أسابيع|اسابيع|أسبوع|اسبوع)(?=\s)/,m=>r.due=addD(T,7*m[1]))
  ||takeD(/\s(?:بعد|خلال)\s+(شهرين)(?=\s)/,()=>r.due=addM(T,2))
  ||takeD(/\s(?:بعد|خلال)\s+(\d{1,2})\s+(?:أشهر|اشهر|شهور)(?=\s)/,m=>r.due=addM(T,+m[1]))
  ||takeD(/\s(?:بعد|خلال)\s+(ساعة|ساعه|ساعتين|نص\s+ساعة|نص\s+ساعه|نصف\s+ساعة|(\d{1,2})\s+(?:ساعات|ساعة|ساعه|دقيقة|دقيقه|دقائق))(?=\s)/,m=>{
      const mins=/ساعتين/.test(m[1])?120:/نص/.test(m[1])?30:m[2]?(/دق/.test(m[1])?+m[2]:60*m[2]):60;
      const d=new Date(now.getTime()+mins*6e4);r.due=ymd(d);r.time=pad(d.getHours())+':'+pad(d.getMinutes())})
  ||takeD(/\s(?:بعد|خلال)\s+(أسبوع|اسبوع)(?=\s)/,()=>r.due=addD(T,7))
  ||takeD(/\s(?:بعد|خلال)\s+(شهر)(?=\s)/,()=>r.due=addM(T,1))
  ||takeD(/\s(اليوم|الليلة|الليله)(?=\s)(?!\s+(?:الوطني|العالمي|المفتوح|الأول|الاول|الثاني|الثالث))/,()=>r.due=T)
  ||takeD(/\s(بكر[ةه]|بكرا|غد(?:اً|ًا|ا)?|باكر)(?=\s)/,()=>r.due=addD(T,1))
  ||takeD(/\s(الأسبوع|الاسبوع)\s+(الجاي|القادم|الجاية|الجايه|المقبل)(?=\s)/,()=>r.due=addD(weekStart(T),7))
  ||takeD(/\s(نهاية|نهايه|آخر|اخر)\s+(الأسبوع|الاسبوع)(?=\s)/,()=>r.due=now.getDay()===4?T:nextW(4))
  ||takeD(/\s(نهاية|نهايه|آخر|اخر)\s+(الشهر)(?=\s)/,()=>r.due=ymd(new Date(now.getFullYear(),now.getMonth()+1,0)))
  ||takeD(/\s(نهاية|نهايه|آخر|اخر)\s+(السنة|السنه|العام)(?=\s)/,()=>r.due=now.getFullYear()+'-12-31')
  ||takeD(/\s(?:(?:أول|اول|بداية|بدايه)\s+)(?:السنة|السنه|العام)(?:\s+(?:الجديدة|الجديده|الجديد|القادمة|القادمه|القادم|الجاية|الجاي))?(?=\s)/,()=>r.due=(now.getFullYear()+1)+'-01-01')
  ||takeD(/\s(?:(?:أول|اول|بداية|بدايه)\s+)?(الشهر)\s+(الجاي|القادم|المقبل)(?=\s)/,()=>{const d=new Date(now.getFullYear(),now.getMonth()+1,1);r.due=ymd(d)})
  ||(!r.due&&takeD(new RegExp('\\s(?:يوم\\s+)?('+WD.flat().join('|')+')(\\s+(?:الجاي|القادم|الجاية|الجايه))?(?=\\s)'),m=>{const w=WD.findIndex(a=>a.includes(m[1]));r.due=nextW(w);
      /* اسم اليوم نفسه دون «القادم»: هل المقصود اليوم أم الأسبوع القادم؟ */
      if(w===now.getDay()&&!m[2])ask(r,{id:'day',q:'«'+m[1]+'» اليوم أم القادم؟',opts:[{t:'اليوم',v:{due:T}},{t:'الأسبوع القادم',v:{due:r.due}}]});
      if(m[1].startsWith('الجمع')&&/\s(صلاة|خطبة)$/.test(s.slice(0,m.index)))return'keep'}))
  ||takeD(new RegExp('\\s(\\d{1,2})\\s+('+MONTHS.flat().join('|')+')(?:\\s+(\\d{4}))?(?=\\s)'),m=>{const d=+m[1],mo=MONTHS.findIndex(a=>a.includes(m[2]))+1;if(!d||d>31)return false;return dayMonth(d,mo,m[3]?+m[3]:0,m[0].trim())})
  ||takeD(/\s(?:يوم|بتاريخ)\s+(\d{1,2})(?:\s+(?:الشهر|هالشهر))?(?=\s)/,m=>{const d=+m[1];if(!d||d>31)return false;r.due=dayOfMonth(d,now)})
  ||takeD(/\s(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?=\s)/,m=>{const d=+m[1],mo=+m[2];if(mo>12||d>31||!d||!mo)return false;return dayMonth(d,mo,m[3]?(+m[3]<100?2000+ +m[3]:+m[3]):0,m[0].trim())});
  parseTime(s,r,x=>{s=x},now);
  if(r.rep&&!r.due)r.due=r.rep==='work'&&[5,6].includes(now.getDay())?nextDue(T,{rep:'work'}):T;
  if(r.time&&!r.due){r.due=(pad(now.getHours())+':'+pad(now.getMinutes()))<r.time?T:addD(T,1);r.dueAuto=1}
  const got=r.due||r.time||r.rep;s=unmask(s);if(nth)s=s.replace('\uE00C',nth[1]);
  r.title=got?tidy(s):s.replace(/\s(يوم|في|الساعة|الساعه)(?=\s*$)/,' ').replace(/\s+/g,' ').trim();
  if(isQ&&r.title)r.title+='؟';
  for(const a of r.ask||[])if(a.word)a.word=unmask(a.word);
  if(/[٠-٩]/.test(raw)&&!/[0-9]/.test(raw)){const ar=x=>x.replace(/[0-9]/g,d=>AD[d]);r.title=ar(r.title);for(const a of r.ask||[])if(a.word)a.word=ar(a.word)}
  /* اقتراحات حين لا يكون النطاق واضحاً */
  r.sug=[];
  if(!r.tags.length){
    const words=r.title.split(/\s+/).map(norm).filter(w=>w.length>=3);
    const nums=pnums(),ps=projects(),full=' '+nd(r.title)+' ';
    const pw=new Map(ps.map(p=>[p.id,p.name.split(/\s+/).map(norm).filter(w=>w.length>=3&&!['مشروع','مجمع','برج','شركه'].includes(w))]));
    const cnt=w=>ps.filter(p=>pw.get(p.id).includes(w)).length;
    /* الاسم الكامل أولاً، ثم كلمة تميّز مشروعاً عن غيره، ثم أي كلمة مشتركة (مثل «عمق» في كل المشاريع) */
    let hit=ps.filter(p=>new RegExp('\\s'+nd(p.name).trim().split(/\s+/).map(rx).join('\\s+')+'\\s').test(full));
    if(!hit.length)hit=ps.filter(p=>pw.get(p.id).some(w=>words.includes(w)&&cnt(w)===1));
    if(!hit.length)hit=ps.filter(p=>pw.get(p.id).some(w=>words.includes(w)));
    for(const p of hit)r.sug.push({pid:p.id,t:'#'+nums[p.id]+' '+p.name});
    if(FAM_W.some(w=>r.title.includes(w)))r.sug.push({scope:'family',t:L('family')});
  }
  return r;
}
