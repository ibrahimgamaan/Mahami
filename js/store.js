/* مهامي: الاتصال بـ Firebase والمزامنة */
import {initializeApp} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import {getAuth,onAuthStateChanged,GoogleAuthProvider,signInWithPopup,signInWithRedirect,getRedirectResult,signOut,connectAuthEmulator,signInWithCredential} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import {initializeFirestore,persistentLocalCache,persistentMultipleTabManager,collection,doc,setDoc,deleteDoc,onSnapshot,deleteField,query,where,updateDoc,arrayUnion,arrayRemove,writeBatch,connectFirestoreEmulator,getDocs} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
import {S,IO,clone,normTask,nid} from './core.js';

const fbApp=initializeApp({apiKey:"AIzaSyAcwVULqRJng6qnn8wzAahhQBqmkf61a5Y",authDomain:"mahami-3bcf2.firebaseapp.com",projectId:"mahami-3bcf2",storageBucket:"mahami-3bcf2.firebasestorage.app",messagingSenderId:"1018553566105",appId:"1:1018553566105:web:7ec9652be2f8df0b9a8908"});
const EMU=/^(localhost|127\.0\.0\.1)$/.test(location.hostname)&&new URLSearchParams(location.search).has('emu');
const auth=getAuth(fbApp);auth.languageCode='ar';
let fdb;try{fdb=initializeFirestore(fbApp,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})})}catch(e){fdb=initializeFirestore(fbApp,{})}
if(EMU){connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});connectFirestoreEmulator(fdb,'127.0.0.1',8080)}
const gProv=new GoogleAuthProvider();gProv.setCustomParameters({prompt:'select_account'});

export const store={mode:'boot',user:null,resolved:false,ready:false,stale:false,err:'',pend:0,lastSync:0,base:'',
  fam:null,famReady:false,invites:[],spacesErr:'',famSub:null};
let unsubs=[],famUnsub=null,snapTimer=null,onChange=()=>{};
const notify=()=>onChange();

/* ---------- كتابة ---------- */
const strip=o=>{const r={};for(const k in o)if(k[0]!=='_'&&o[k]!==undefined)r[k]=o[k];return clone(r)};
const baseOf=src=>src==='f'&&store.fam?'spaces/'+store.fam.id+'/items':store.base;
IO.srcFor=(k,o)=>(k==='t'||k==='n')&&o.scope==='family'&&store.fam?'f':'u';
function track(pr){store.pend++;notify();pr.then(()=>{store.err='';store.lastSync=Date.now()},e=>{
  store.err=e&&e.code==='permission-denied'?'لا توجد صلاحية للحفظ. سجّل الخروج ثم ادخل من جديد.':e&&e.code==='resource-exhausted'?'تجاوزت حد الاستخدام المجاني اليومي، وسيعود الحفظ غداً.':'تعذر الحفظ ('+(e&&e.code||'خطأ')+')';
}).finally(()=>{store.pend--;notify()})}
IO.write=(k,o,prev,id)=>{
  saveLocalSoon();
  if(store.mode!=='db')return;
  const docId=k==='meta'?'meta':k+'_'+(o?.id||id);
  const oldSrc=prev?._src||'u';
  if(!o){track(deleteDoc(doc(fdb,baseOf(oldSrc),docId)));return}
  const src=k==='meta'||k==='p'?'u':IO.srcFor(k,o);o._src=src;
  const ref=doc(fdb,baseOf(src),docId),data=strip(o);
  if(prev&&oldSrc===src){
    const pd=strip(prev),keys=[];
    /* مهمة رُحّلت من الصيغة القديمة: تُكتب الأولوية الجديدة مع علامة الترحيل */
    if(o._mig&&k==='t'){keys.push('pv','pri');delete o._mig}
    for(const key of new Set([...Object.keys(pd),...Object.keys(data)])){if(keys.includes(key))continue;if(JSON.stringify(pd[key])!==JSON.stringify(data[key])){keys.push(key);if(!(key in data))data[key]=deleteField()}}
    if(!keys.length)return;
    track(setDoc(ref,data,{mergeFields:keys}));
  }else{
    track(setDoc(ref,data));
    if(prev&&oldSrc!==src)track(deleteDoc(doc(fdb,baseOf(oldSrc),docId)));
  }
};

/* ---------- نسخة محلية للفتح السريع ---------- */
let lsT=null;
function saveLocalSoon(){clearTimeout(lsT);lsT=setTimeout(saveLocal,400)}
function saveLocal(){if(store.mode!=='db')return;try{localStorage.setItem('mt-data',JSON.stringify(S))}catch(e){}}
export function loadLocal(){try{const j=JSON.parse(localStorage.getItem('mt-data')||'null');if(j){S.p=j.p||{};S.t=j.t||{};S.n=j.n||{};S.meta=j.meta||{};for(const t of Object.values(S.t))normTask(t)}}catch(e){}}
function clearData(){S.p={};S.t={};S.n={};S.meta={};try{localStorage.removeItem('mt-data')}catch(e){}}

/* ---------- قراءة ---------- */
function applySnap(src,snap){
  const seen={p:new Set(),t:new Set(),n:new Set()};
  for(const d of snap.docs){
    const v=d.data()||{};const id=d.id;
    if(id==='meta'){if(src==='u')S.meta=clone(v);continue}
    const k=id[0];if(!seen[k]||id[1]!=='_')continue;
    const o=clone(v);o._src=src;if(k==='t')normTask(o);
    S[k][o.id]=o;seen[k].add(o.id);
  }
  for(const k of ['p','t','n'])for(const id of Object.keys(S[k])){const o=S[k][id];if((o._src||'u')===src&&!seen[k].has(id))delete S[k][id]}
  if(!snap.metadata.fromCache){store.lastSync=Date.now()}
  saveLocalSoon();
}
function onUserSnap(snap){
  if(!snap.metadata.fromCache){clearTimeout(snapTimer);store.stale=false;store.ready=true}
  else if(!store.ready&&snap.empty)return;
  else store.ready=true;
  applySnap('u',snap);
  if(store.fam)migrateFamily();
  notify();
}
function listenFamily(sp){
  if(famUnsub){famUnsub();famUnsub=null}
  if(!sp){for(const k of ['t','n'])for(const id of Object.keys(S[k]))if(S[k][id]._src==='f')delete S[k][id];store.famReady=false;return}
  let tries=0;
  const start=()=>{famUnsub=onSnapshot(collection(fdb,'spaces/'+sp.id+'/items'),{includeMetadataChanges:true},s=>{store.famReady=true;store.spacesErr='';tries=0;applySnap('f',s);if(store.ready)migrateFamily();notify()},e=>{
    /* بعد الانضمام مباشرة قد يسبق الطلبُ اعتمادَ العضوية على الخادم، فنعيد المحاولة */
    if(e.code==='permission-denied'&&tries++<6&&store.fam?.id===sp.id){setTimeout(()=>{if(store.fam?.id===sp.id)start()},1500*tries);return}
    store.spacesErr=e.code||'error';notify()})};
  start();
}
/* عناصر عائلية محفوظة في حسابك الشخصي تنتقل للمساحة المشتركة بعد إنشائها */
let migrating=false;
function migrateFamily(){
  if(migrating||!store.fam||!store.famReady)return;
  const items=[];for(const k of ['t','n'])for(const o of Object.values(S[k]))if(o.scope==='family'&&(o._src||'u')==='u')items.push([k,o]);
  if(!items.length)return;migrating=true;
  const b=writeBatch(fdb);
  for(const[k,o]of items){b.set(doc(fdb,'spaces/'+store.fam.id+'/items',k+'_'+o.id),strip(o));b.delete(doc(fdb,store.base,k+'_'+o.id));o._src='f'}
  track(b.commit().finally(()=>{migrating=false}));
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
    try{if(localStorage.getItem('mt-uid')!==u.uid){localStorage.setItem('mt-uid',u.uid);clearData()}}catch(e){}
    notify();
    snapTimer=setTimeout(()=>{store.stale=true;notify()},10000);
    unsubs.push(onSnapshot(collection(fdb,store.base),{includeMetadataChanges:true},onUserSnap,e=>{clearTimeout(snapTimer);store.err=e&&e.code==='permission-denied'?'لا توجد صلاحية لقراءة البيانات. تأكد من قواعد الحماية في Firestore.':'انقطع الاتصال بقاعدة البيانات ('+(e&&e.code||'')+')';notify()}));
    unsubs.push(onSnapshot(query(collection(fdb,'spaces'),where('members','array-contains',u.uid)),{includeMetadataChanges:true},s=>{
      if(s.metadata.hasPendingWrites)return;
      const sp=s.docs.map(d=>({id:d.id,...d.data()}))[0]||null;
      const changed=(sp?.id||null)!==(store.fam?.id||null);store.fam=sp;store.spacesErr='';
      if(changed)listenFamily(sp);notify();
    },e=>{store.spacesErr=e.code||'error';notify()}));
    const em=(u.email||'').toLowerCase();
    if(em)unsubs.push(onSnapshot(query(collection(fdb,'spaces'),where('emails','array-contains',em)),s=>{
      store.invites=s.docs.map(d=>({id:d.id,...d.data()})).filter(x=>!(x.members||[]).includes(u.uid));notify();
    },()=>{}));
  });
}
export function login(){
  signInWithPopup(auth,gProv).catch(e=>{
    if(['auth/popup-blocked','auth/operation-not-supported-in-environment','auth/web-storage-unsupported'].includes(e.code))signInWithRedirect(auth,gProv);
    else if(!['auth/popup-closed-by-user','auth/cancelled-popup-request'].includes(e.code)){store.err='تعذر الدخول: '+(e.code||'');notify()}
  });
}
export const logout=()=>signOut(auth);

/* ---------- مساحة العائلة المشتركة ---------- */
export const myName=()=>(S.meta?.nick||'').trim()||store.user?.displayName||store.user?.email||'';
const me=()=>({uid:store.user.uid,email:(store.user.email||'').toLowerCase(),name:myName()});
export async function createFamily(name){
  const m=me();const id=nid();
  await setDoc(doc(fdb,'spaces',id),{name:name||'العائلة',owner:m.uid,members:[m.uid],emails:[m.email],names:{[m.uid]:m.name},createdAt:Date.now()});
}
export const inviteFamily=email=>updateDoc(doc(fdb,'spaces',store.fam.id),{emails:arrayUnion(String(email).trim().toLowerCase())});
export const uninvite=email=>updateDoc(doc(fdb,'spaces',store.fam.id),{emails:arrayRemove(email)});
export function joinFamily(sid){const m=me();return updateDoc(doc(fdb,'spaces',sid),{members:arrayUnion(m.uid),['names.'+m.uid]:m.name})}
export function leaveFamily(){const m=me();return updateDoc(doc(fdb,'spaces',store.fam.id),{members:arrayRemove(m.uid),emails:arrayRemove(m.email)})}
export function updateFamName(){if(!store.fam||!store.user)return;const m=me();updateDoc(doc(fdb,'spaces',store.fam.id),{['names.'+m.uid]:m.name}).catch(()=>{})}
export function removeMember(uid,email){return updateDoc(doc(fdb,'spaces',store.fam.id),{members:arrayRemove(uid),emails:arrayRemove(email)})}

/* ---------- حذف كل البيانات ---------- */
export async function wipeAll(){
  const snap=await getDocs(collection(fdb,store.base));
  let b=writeBatch(fdb),n=0;
  for(const d of snap.docs){b.delete(d.ref);if(++n%400===0){await b.commit();b=writeBatch(fdb)}}
  await b.commit();clearData();
}

/* ---------- أدوات الاختبار على المحاكي المحلي فقط ---------- */
if(EMU)window.__emu={login:(email,name)=>signInWithCredential(auth,GoogleAuthProvider.credential(JSON.stringify({sub:'u-'+email.replace(/\W/g,''),email,email_verified:true,name:name||email}))),S,store};
