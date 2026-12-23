/* مهامي: الاتصال بـ Firebase والمزامنة */
import {initializeApp} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import {getAuth,onAuthStateChanged,GoogleAuthProvider,signInWithPopup,signInWithRedirect,getRedirectResult,signOut,connectAuthEmulator,signInWithCredential} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import {initializeFirestore,persistentLocalCache,persistentMultipleTabManager,collection,doc,setDoc,deleteDoc,onSnapshot,deleteField,query,where,updateDoc,arrayUnion,arrayRemove,writeBatch,connectFirestoreEmulator,getDocs,getDocFromServer,FieldPath} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
import {S,IO,clone,normTask,nid,LISTS,readList,listDiff} from './core.js';

const fbApp=initializeApp({apiKey:"AIzaSyAcwVULqRJng6qnn8wzAahhQBqmkf61a5Y",authDomain:"mahami-3bcf2.firebaseapp.com",projectId:"mahami-3bcf2",storageBucket:"mahami-3bcf2.firebasestorage.app",messagingSenderId:"1018553566105",appId:"1:1018553566105:web:7ec9652be2f8df0b9a8908"});
const EMU=/^(localhost|127\.0\.0\.1)$/.test(location.hostname)&&new URLSearchParams(location.search).has('emu');
const auth=getAuth(fbApp);auth.languageCode='ar';
let fdb;try{fdb=initializeFirestore(fbApp,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})})}catch(e){fdb=initializeFirestore(fbApp,{})}
if(EMU){connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});connectFirestoreEmulator(fdb,'127.0.0.1',8080)}
const gProv=new GoogleAuthProvider();gProv.setCustomParameters({prompt:'select_account'});

export const store={mode:'boot',user:null,resolved:false,ready:false,stale:false,err:'',pend:0,lastSync:0,base:'',
  fam:null,famReady:false,invites:[],spacesErr:'',famSub:null,unsentU:false,unsentF:false,get unsent(){return this.unsentU||this.unsentF},failed:[]};
let unsubs=[],famUnsub=null,snapTimer=null,onChange=()=>{};
const notify=()=>onChange();

/* ---------- كتابة ---------- */
const strip=o=>{const r={};for(const k in o)if(k[0]!=='_'&&o[k]!==undefined)r[k]=o[k];return clone(r)};
const baseOf=src=>src==='f'&&store.fam?'spaces/'+store.fam.id+'/items':store.base;
IO.srcFor=(k,o)=>(k==='t'||k==='n')&&o.scope==='family'&&store.fam?'f':'u';
const errText=e=>{const c=e&&e.code;return c==='permission-denied'?'لا تملك صلاحية هذا التعديل، فأُعيد العنصر كما كان.':c==='resource-exhausted'?'تجاوزت حد الاستخدام المجاني اليومي، وسيعود الحفظ غداً.':c==='unauthenticated'?'انتهت جلسة الدخول. سجّل الدخول من جديد.':'تعذر الحفظ ('+(c||'خطأ')+')'};
/* التعديلات التي رفضها الخادم تُحفظ هنا ليعيد المستخدم محاولتها أو ينسخها، فلا تضيع بصمت */
try{store.failed=JSON.parse(localStorage.getItem('mt-failed')||'[]')}catch(e){store.failed=[]}
const saveFailed=()=>{try{localStorage.setItem('mt-failed',JSON.stringify(store.failed.slice(-30)))}catch(e){}};
/* تعديلات محلية لم تظهر بعد في لقطات المزامنة: المفتاح ← وقت التعديل (أو ما لا نهاية للحذف).
   اللقطة تصل متأخرة قليلاً عن التعديل، فلو طُبقت كما هي لأعادت العنصر لما قبله، وضاع التعديل السريع التالي فوقه. */
const dirty=new Map(),lastSnap={};
/* رُفض التعديل: نعود لآخر ما في الخادم */
const settled=(key,at)=>{if(dirty.get(key)!==at)return;dirty.delete(key);for(const src in lastSnap)applySnap(src,lastSnap[src]);notify()};
/* رسالة الخطأ يمسحها حفظ بدأ بعدها فقط؛ حفظ أقدم ينتهي متأخراً لا يخفيها قبل أن تُقرأ */
let errN=0;const setErr=x=>{errN++;store.err=x};
/* إن توقفت مكتبة Firestore بخلل داخلي (كامتلاء تخزين الجهاز تماماً) لا يُحفظ شيء بعدها حتى يُعاد فتح التطبيق: نقولها بدل انتظار بلا نهاية */
const sdkDead=x=>{if(!store.dead&&/INTERNAL ASSERTION FAILED/.test(String(x&&x.message||x))){store.dead=true;setErr('توقفت المزامنة بسبب خلل داخلي. أعد فتح التطبيق، ثم تأكد من آخر تعديل أضفته.');notify()}};
addEventListener('error',e=>sdkDead(e.error||e.message));addEventListener('unhandledrejection',e=>sdkDead(e.reason));
function track(pr,info){store.pend++;notify();const at=dirty.get(info?.key),seen=errN;return pr.then(()=>{if(seen===errN)store.err='';store.lastSync=Date.now()},e=>{
  setErr(errText(e));
  if(info&&info.data)store.failed=[...store.failed.filter(f=>f.key!==info.key),{key:info.key,k:info.k,at:Date.now(),code:e&&e.code||'',title:info.data.title||info.data.name||'',data:info.data}].slice(-30),saveFailed();
  if(at!==undefined)settled(info.key,at);
}).finally(()=>{store.pend--;notify()})}
export function retryFailed(key){const f=store.failed.find(x=>x.key===key);if(!f)return;dropFailed(key);const o=clone(f.data);o._src=undefined;o.updatedAt=Date.now();
  if(f.k==='meta'){S.meta={...S.meta,...o};IO.write('meta',S.meta,null)}else{const prev=S[f.k][o.id];S[f.k][o.id]=o;IO.write(f.k,o,prev?{...prev,_force:1}:null,o.id)}IO.render()}
export function dropFailed(key){store.failed=store.failed.filter(f=>f.key!==key);saveFailed();notify()}
/* هل يملك المستخدم حذف العنصر نهائياً؟ العناصر العائلية: منشئها أو مالك المساحة، أو بعد نقلها للمحذوفات */
export const canPurge=o=>!o||o._src!=='f'||!store.fam||store.fam.owner===store.user?.uid||o.cby===store.user?.uid||!!o.deleted;
const isMap=v=>v&&typeof v==='object'&&!Array.isArray(v);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
/* القائمة الجديدة = القديمة (أو لا شيء) + عناصر جديدة في آخرها، بلا تكرار */
const extends_=(a,b)=>{if(a===undefined)a=[];if(!Array.isArray(a)||!Array.isArray(b)||b.length<=a.length||!a.every((x,i)=>same(x,b[i])))return false;const u=b.map(x=>JSON.stringify(x));return new Set(u).size===u.length};
/* إن أُغلق التطبيق قبل وصول تأكيد الحفظ تعيد مكتبة Firestore إرسال الإنشاء كاملاً عند الفتح التالي، فيمحو ما عدّله جهاز آخر في الأثناء.
   لذلك يحمل كل إنشاء العلامة _new ويزيلها أول تعديل، وترفض قواعد Firestore إنشاءً متأخراً فوق عنصر زالت عنه العلامة. */
const MADE={_new:1};
const onServer=ref=>getDocFromServer(ref).then(d=>d.exists(),()=>false);
const create=(ref,data,late)=>setDoc(ref,{...data,...MADE}).catch(async e=>{if(e&&e.code==='permission-denied'&&await onServer(ref))return late&&late();throw e});
/* تعديل على مستوى الحقل: الحقول المتغيرة فقط، وإنجاز كل مشروع على حدة، والإضافة لآخر السجل والخطوات بدمج لا باستبدال،
   حتى لا يمحو جهازٌ تعديلَ جهاز آخر على حقل مختلف أو مشروع مختلف أو سطر سجل جديد */
function fieldChanges(pd,data,o,k,skip){
  const pairs=[];
  if(o._mig&&k==='t'){pairs.push('pv',data.pv??2,'pri',data.pri??0);delete o._mig}
  for(const key of new Set([...Object.keys(pd),...Object.keys(data)])){
    if(key===skip||(key==='pv'||key==='pri')&&pairs.includes(key))continue;
    const a=pd[key],b=data[key];if(same(a,b))continue;
    if(key==='doneP'&&isMap(a)&&isMap(b)){for(const sk of new Set([...Object.keys(a),...Object.keys(b)]))if(!same(a[sk],b[sk]))pairs.push(new FieldPath('doneP',sk),sk in b?b[sk]:deleteField());continue}
    if(extends_(a,b)){pairs.push(key,arrayUnion(...b.slice(a?a.length:0)));continue}
    pairs.push(key,key in data?b:deleteField());
  }
  if(pairs.length)pairs.push('_new',deleteField());
  return pairs;
}
IO.write=(k,o,prev,id)=>{
  saveLocalSoon();
  if(store.mode!=='db')return;
  const docId=k==='meta'?'meta':k+'_'+(o?.id||id);
  const oldSrc=prev?._src||'u';
  const was=dirty.get(docId);dirty.set(docId,o?o.updatedAt||0:Infinity);
  const undirty=()=>was===undefined?dirty.delete(docId):dirty.set(docId,was);
  if(!o){track(deleteDoc(doc(fdb,baseOf(oldSrc),docId)),{key:docId,k,data:null});return}
  const src=k==='meta'||k==='p'?'u':IO.srcFor(k,o);
  /* نقل عنصر عائلي خارج المساحة يحذفه منها، فلا يُسمح إلا لمن يملك حذفه */
  if(prev&&oldSrc==='f'&&src!=='f'&&!canPurge(prev)){undirty();S[k][prev.id]=prev;setErr('لا يمكنك نقل عنصر عائلي أنشأه غيرك خارج مساحة العائلة.');notify();IO.render();return}
  if(src==='f'&&(!prev||oldSrc!=='f'))o.cby=store.user.uid;
  o._src=src;
  /* الخطوات وبنود القوائم: يُحفظ البند المتغير وحده */
  const lf=LISTS[k];let ld=null;
  if(lf&&prev&&oldSrc===src&&!prev._force&&o[lf]&&(!same(prev[lf],o[lf]))){ld=listDiff(prev[lf],o[lf],prev._dup,o.updatedAt);if(ld)o[lf]=ld.list}
  if(lf&&(oldSrc!==src||!prev||!same(prev[lf],o[lf])))delete o._dup;
  const ref=doc(fdb,baseOf(src),docId),data=strip(o),info={key:docId,k,data};
  if(prev&&oldSrc===src&&!prev._force){
    const pairs=fieldChanges(strip(prev),data,o,k,ld&&lf);
    if(ld&&(ld.add.length||ld.del.length)){
      const first=ld.del.length?arrayRemove(...ld.del):arrayUnion(...ld.add);pairs.push(lf,first);if(!pairs.includes('_new'))pairs.push('_new',deleteField());
    }
    if(!pairs.length){undirty();return}
    /* إن حُذفت الوثيقة من جهاز آخر لا يضيع التعديل: تُكتب كاملة */
    const upd=()=>{if(!ld||!ld.del.length||!ld.add.length)return updateDoc(ref,...pairs);
      /* إزالة النسخة القديمة من البند وإضافة الجديدة معاً: إما تنجحان أو لا يتغير شيء */
      const b=writeBatch(fdb);b.update(ref,...pairs);b.update(ref,lf,arrayUnion(...ld.add));return b.commit()};
    track(upd().catch(e=>{if(e&&e.code==='not-found')return create(ref,data,upd);throw e}),info);
  }else if(prev&&oldSrc!==src){
    /* النقل بين المساحتين دفعة واحدة: إما ينجح الإنشاء والحذف معاً أو لا يحدث شيء */
    const b=writeBatch(fdb);b.set(ref,{...data,...MADE});b.delete(doc(fdb,baseOf(oldSrc),docId));
    track(b.commit().catch(async e=>{if(e&&e.code==='permission-denied'&&await onServer(ref))return;throw e}),info);
  }else if(prev)track(setDoc(ref,data),info);
  else track(create(ref,data),info);
};

/* ---------- نسخة محلية للفتح السريع ---------- */
let lsT=null;
function saveLocalSoon(){clearTimeout(lsT);lsT=setTimeout(saveLocal,400)}
function saveLocal(){if(store.mode!=='db')return;try{localStorage.setItem('mt-data',JSON.stringify(S))}catch(e){/* امتلأ التخزين: نحذف النسخة القديمة حتى لا تظهر بيانات قديمة عند الفتح. البيانات نفسها محفوظة لدى Firestore */try{localStorage.removeItem('mt-data')}catch(e2){}}}
export function loadLocal(){try{const j=JSON.parse(localStorage.getItem('mt-data')||'null');if(j){S.p=j.p||{};S.t=j.t||{};S.n=j.n||{};S.meta=j.meta||{};for(const t of Object.values(S.t))normTask(t)}}catch(e){}}
function clearData(){dirty.clear();delete lastSnap.u;delete lastSnap.f;S.p={};S.t={};S.n={};S.meta={};try{localStorage.removeItem('mt-data')}catch(e){}}

/* ---------- قراءة ---------- */
function applySnap(src,snap){
  lastSnap[src]=snap;
  const seen={p:new Set(),t:new Set(),n:new Set()};
  /* هل العنصر المحلي أحدث من هذه اللقطة؟ يزول الانتظار حين تصل لقطة تحمل التعديل نفسه أو أحدث منه */
  const newer=(id,v)=>{const at=dirty.get(id);if(at===undefined)return false;if((v.updatedAt||0)>=at){dirty.delete(id);return false}return true};
  for(const d of snap.docs){
    const v=d.data()||{};const id=d.id;
    if(id==='meta'){if(src==='u'&&!newer(id,v)){S.meta=clone(v);delete S.meta._new}continue}
    const k=id[0];if(!seen[k]||id[1]!=='_')continue;
    if(newer(id,v)){seen[k].add(id.slice(2));continue}
    const o=clone(v);delete o._new;o._src=src;if(k==='t')normTask(o);
    const lf=LISTS[k];if(lf&&o[lf]){const r=readList(o[lf]);o[lf]=r.list;if(r.dup.length)o._dup=r.dup}
    S[k][o.id]=o;seen[k].add(o.id);
  }
  for(const k of ['p','t','n'])for(const id of Object.keys(S[k])){const o=S[k][id];if((o._src||'u')===src&&!seen[k].has(id)&&!dirty.has(k+'_'+id))delete S[k][id]}
  for(const[key,at]of dirty)if(at===Infinity&&!seen[key[0]]?.has(key.slice(2)))dirty.delete(key);
  if(!snap.metadata.fromCache){store.lastSync=Date.now()}
  saveLocalSoon();
}
function onUserSnap(snap){
  store.unsentU=snap.metadata.hasPendingWrites;
  if(!snap.metadata.fromCache){clearTimeout(snapTimer);store.stale=false;store.ready=true}
  else if(!store.ready&&snap.empty)return;
  else store.ready=true;
  applySnap('u',snap);
  if(store.fam)migrateFamily();
  notify();
}
function listenFamily(sp){
  if(famUnsub){famUnsub();famUnsub=null}
  delete lastSnap.f;
  if(!sp){for(const k of ['t','n'])for(const id of Object.keys(S[k]))if(S[k][id]._src==='f')delete S[k][id];store.famReady=false;store.unsentF=false;return}
  let tries=0;
  const start=()=>{famUnsub=onSnapshot(collection(fdb,'spaces/'+sp.id+'/items'),{includeMetadataChanges:true},s=>{store.famReady=true;store.unsentF=s.metadata.hasPendingWrites;store.spacesErr='';tries=0;applySnap('f',s);if(store.ready)migrateFamily();notify()},e=>{
    /* بعد الانضمام مباشرة قد يسبق الطلبُ اعتمادَ العضوية على الخادم، فنعيد المحاولة */
    if(e.code==='permission-denied'&&tries++<6&&store.fam?.id===sp.id){setTimeout(()=>{if(store.fam?.id===sp.id)start()},1500*tries);return}
    store.spacesErr=e.code||'error';notify()})};
  start();
}
/* عناصر عائلية محفوظة في حسابك الشخصي تنتقل للمساحة المشتركة بعد إنشائها.
   النقل دفعة واحدة (إنشاء في المساحة + حذف من الحساب): إن فشلت لا يتغير شيء، ولا يُحذف الأصل إلا مع نجاح النسخة.
   لا يُغيَّر مصدر العنصر محلياً هنا؛ تحدّثه لقطات القراءة بعد الكتابة. وعند الفشل تُعاد المحاولة بمهلة متزايدة. */
let migrating=false,migTries=0,migTimer=null;
function migrateFamily(){
  if(migrating||!store.fam||!store.famReady||!store.user)return;
  const items=[];for(const k of ['t','n'])for(const o of Object.values(S[k]))if(o.scope==='family'&&(o._src||'u')==='u')items.push([k,o]);
  if(!items.length){migTries=0;return}
  migrating=true;const fid=store.fam.id,uid=store.user.uid;
  const chunks=[];for(let i=0;i<items.length;i+=200)chunks.push(items.slice(i,i+200));
  const src=(k,o)=>doc(fdb,store.base,k+'_'+o.id),dst=(k,o)=>doc(fdb,'spaces/'+fid+'/items',k+'_'+o.id);
  const move=(list,mark)=>{const b=writeBatch(fdb);for(const[k,o]of list){const d=strip(o);d.cby=d.cby||uid;b.set(dst(k,o),mark?{...d,...MADE}:d);b.delete(src(k,o))}return b.commit()};
  /* رُفضت الدفعة: نعالج عناصرها واحداً واحداً. إن كانت في المساحة نسخة سابقة فالأحدث تعديلاً يبقى */
  const oneByOne=async ch=>{let err=null;for(const it of ch){const[k,o]=it;try{
    const cur=await getDocFromServer(dst(k,o));
    if(!cur.exists())await move([it],true);
    else if((o.updatedAt||0)>(cur.data().updatedAt||0)&&(!cur.data().cby||cur.data().cby===(o.cby||uid)))await move([it],false);
    else await deleteDoc(src(k,o))}catch(e){err=e}}if(err)throw err};
  const run=async()=>{for(const ch of chunks)await move(ch,true).catch(e=>{if(e&&e.code==='permission-denied')return oneByOne(ch);throw e})};
  track(run().then(()=>{migTries=0},e=>{migTries++;clearTimeout(migTimer);if(migTries<6)migTimer=setTimeout(migrateFamily,2000*2**migTries);throw e}).finally(()=>{migrating=false}));
}

export function connect(cb){
  onChange=cb;
  getRedirectResult(auth).catch(e=>store.err='تعذر الدخول: '+(e.code||''));
  onAuthStateChanged(auth,u=>{
    if(!u){
      unsubs.forEach(f=>f());unsubs=[];listenFamily(null);
      store.user=null;store.mode='signedout';store.resolved=true;store.ready=false;store.fam=null;store.invites=[];
      clearData();notify();return}
    if(store.user&&store.user.uid===u.uid)return;
    store.user=u;store.mode='db';store.resolved=true;store.ready=false;store.base='users/'+u.uid+'/items';
    try{if(localStorage.getItem('mt-uid')!==u.uid){clearData();localStorage.setItem('mt-uid',u.uid)}}catch(e){}
    notify();
    snapTimer=setTimeout(()=>{store.stale=true;notify()},10000);
    unsubs.push(onSnapshot(collection(fdb,store.base),{includeMetadataChanges:true},onUserSnap,e=>{clearTimeout(snapTimer);store.err=e&&e.code==='permission-denied'?'لا توجد صلاحية لقراءة البيانات. تأكد من قواعد الحماية في Firestore.':'انقطع الاتصال بقاعدة البيانات ('+(e&&e.code||'')+')';notify()}));
    unsubs.push(onSnapshot(query(collection(fdb,'spaces'),where('members','array-contains',u.uid)),{includeMetadataChanges:true},s=>{
      if(s.metadata.hasPendingWrites)return;
      const sp=s.docs.map(d=>({id:d.id,...d.data()}))[0]||null;
      const changed=(sp?.id||null)!==(store.fam?.id||null);
      /* أُزيل العضو من المساحة: اختفاء المهام دون تفسير يبدو كأنه فقدان بيانات */
      if(store.fam&&!sp&&!leaving)store.famLost=store.fam.name||'العائلة';if(sp){store.famLost='';leaving=false}
      store.fam=sp;store.spacesErr='';
      if(changed)listenFamily(sp);notify();
    },e=>{store.spacesErr=e.code||'error';notify()}));
    const em=(u.email||'').toLowerCase();
    if(em)unsubs.push(onSnapshot(query(collection(fdb,'spaces'),where('emails','array-contains',em)),s=>{
      store.invites=s.docs.map(d=>({id:d.id,...d.data()})).filter(x=>!(x.members||[]).includes(u.uid));notify();
    },e=>{store.spacesErr=store.spacesErr||e.code||'error';notify()}));
  });
}
export function login(){
  signInWithPopup(auth,gProv).catch(e=>{
    if(['auth/popup-blocked','auth/operation-not-supported-in-environment','auth/web-storage-unsupported'].includes(e.code))signInWithRedirect(auth,gProv);
    else if(!['auth/popup-closed-by-user','auth/cancelled-popup-request'].includes(e.code)){store.err='تعذر الدخول: '+(e.code||'');notify()}
  });
}
export const logout=()=>signOut(auth);
/* وثيقة الإشعارات: مواعيد التذكير القادمة وأجهزة هذا المستخدم، ولا يقرؤها غيره (وخدمة الإرسال) */
const pushRef=()=>doc(fdb,'users',store.user.uid,'push','main');
export const watchPush=cb=>onSnapshot(pushRef(),d=>cb(d.data()||{}),()=>cb(null));
export const savePush=o=>setDoc(pushRef(),o,{merge:true});
export const dropPushDevice=id=>updateDoc(pushRef(),new FieldPath('subs',id),deleteField());

/* ---------- مساحة العائلة المشتركة ---------- */
export const myName=()=>(S.meta?.nick||'').trim()||store.user?.displayName||store.user?.email||'';
const me=()=>({uid:store.user.uid,email:(store.user.email||'').toLowerCase(),name:myName()});
export async function createFamily(name){
  const m=me();const id=nid();
  await setDoc(doc(fdb,'spaces',id),{name:name||'العائلة',owner:m.uid,members:[m.uid],emails:[m.email],names:{[m.uid]:m.name},createdAt:Date.now(),...MADE});
}
export const inviteFamily=email=>updateDoc(doc(fdb,'spaces',store.fam.id),{emails:arrayUnion(String(email).trim().toLowerCase()),_new:deleteField()});
export const uninvite=email=>updateDoc(doc(fdb,'spaces',store.fam.id),{emails:arrayRemove(email)});
export function joinFamily(sid){const m=me();return updateDoc(doc(fdb,'spaces',sid),{members:arrayUnion(m.uid),['names.'+m.uid]:m.name})}
let leaving=false;
export function leaveFamily(){const m=me();leaving=true;return updateDoc(doc(fdb,'spaces',store.fam.id),{members:arrayRemove(m.uid),emails:arrayRemove(m.email)}).catch(e=>{leaving=false;throw e})}
export function updateFamName(){if(!store.fam||!store.user)return;const m=me();updateDoc(doc(fdb,'spaces',store.fam.id),{['names.'+m.uid]:m.name}).catch(()=>{})}
export function removeMember(uid,email){return updateDoc(doc(fdb,'spaces',store.fam.id),{members:arrayRemove(uid),emails:arrayRemove(email)})}

/* ---------- حذف كل البيانات ---------- */
export async function wipeAll(){
  if(!navigator.onLine)throw{code:'offline'};
  const snap=await getDocs(collection(fdb,store.base));
  let b=writeBatch(fdb),n=0;
  for(const d of snap.docs){b.delete(d.ref);if(++n%400===0){await b.commit();b=writeBatch(fdb)}}
  await b.commit();await deleteDoc(doc(fdb,'users',store.user.uid,'push','main')).catch(()=>{});clearData();
}

/* ---------- أدوات الاختبار على المحاكي المحلي فقط ---------- */
if(EMU)window.__emu={login:(email,name)=>signInWithCredential(auth,GoogleAuthProvider.credential(JSON.stringify({sub:'u-'+email.replace(/\W/g,''),email,email_verified:true,name:name||email}))),S,store};
