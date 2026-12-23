/* مهامي: خدمة إرسال التذكيرات والتطبيق مغلق (Cloudflare Worker، تعمل كل دقيقة)
   الإعداد مشروح في docs/NOTIFICATIONS.md. تحتاج سراً واحداً اسمه SERVICE_ACCOUNT فيه محتوى مفتاح حساب الخدمة كاملاً.
   تقرأ وثائق users/{uid}/push/main التي يكتبها التطبيق، وترسل ما حان وقته إلى أجهزة صاحبها، ولا تقرأ المهام نفسها. */
const enc=new TextEncoder();
const b64u=b=>{let s='';for(const c of new Uint8Array(b))s+=String.fromCharCode(c);return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
const unb64=s=>Uint8Array.from(atob(String(s).replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const join=(...a)=>{const o=new Uint8Array(a.reduce((n,x)=>n+x.length,0));let i=0;for(const x of a){o.set(x,i);i+=x.length}return o};

/* ---------- Firestore ---------- */
const dec=v=>v==null?null:'stringValue'in v?v.stringValue:'integerValue'in v?+v.integerValue:'doubleValue'in v?v.doubleValue:'booleanValue'in v?v.booleanValue:'arrayValue'in v?(v.arrayValue.values||[]).map(dec):'mapValue'in v?Object.fromEntries(Object.entries(v.mapValue.fields||{}).map(([k,x])=>[k,dec(x)])):null;
const ens=v=>v==null?{nullValue:null}:typeof v==='string'?{stringValue:v}:typeof v==='number'?{integerValue:String(v)}:Array.isArray(v)?{arrayValue:{values:v.map(ens)}}:{mapValue:{fields:Object.fromEntries(Object.entries(v).map(([k,x])=>[k,ens(x)]))}};
const mem={tok:null,exp:0,vapid:null,acc:''};
async function token(env,sa){
  if(env.TOKEN)return env.TOKEN;const now=Math.floor(Date.now()/1000);if(mem.tok&&mem.acc===sa.client_email&&now<mem.exp-60)return mem.tok;
  const url=env.TOKEN_URL||'https://oauth2.googleapis.com/token';
  const head=b64u(enc.encode(JSON.stringify({alg:'RS256',typ:'JWT'}))),body=b64u(enc.encode(JSON.stringify({iss:sa.client_email,scope:'https://www.googleapis.com/auth/datastore',aud:'https://oauth2.googleapis.com/token',iat:now,exp:now+3600})));
  const key=await crypto.subtle.importKey('pkcs8',unb64(sa.private_key.replace(/-----[^-]+-----|\s/g,'')),{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign']);
  const jwt=head+'.'+body+'.'+b64u(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key,enc.encode(head+'.'+body)));
  const r=await fetch(url,{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:'grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion='+jwt});
  if(!r.ok)throw Error('token '+r.status);const j=await r.json();mem.tok=j.access_token;mem.acc=sa.client_email;mem.exp=now+(j.expires_in||3600);return mem.tok;
}
function db(env,sa,tok){
  const base=(env.FIRESTORE_URL||'https://firestore.googleapis.com/v1')+'/projects/'+sa.project_id+'/databases/(default)/documents';const H={authorization:'Bearer '+tok,'content-type':'application/json'};
  return{
    async all(){const r=await fetch(base+':runQuery',{method:'POST',headers:H,body:JSON.stringify({structuredQuery:{from:[{collectionId:'push',allDescendants:true}],limit:50}})});if(!r.ok)throw Error('query '+r.status);
      return(await r.json()).filter(x=>x.document).map(x=>({path:x.document.name.split('/documents/')[1],...dec({mapValue:{fields:x.document.fields}})}))},
    async get(p){const r=await fetch(base+'/'+p,{headers:H});if(r.status===404)return null;if(!r.ok)throw Error('get '+r.status);return dec({mapValue:{fields:(await r.json()).fields}})},
    /* only: لا يُنشأ إن كان موجوداً (نسختان من الخدمة في اللحظة نفسها) */
    async set(p,o,mask,only){const q=(mask||Object.keys(o)).map(f=>'updateMask.fieldPaths='+encodeURIComponent(f));if(only)q.push('currentDocument.exists=false');
      const r=await fetch(base+'/'+p+'?'+q.join('&'),{method:'PATCH',headers:H,body:JSON.stringify({fields:ens(o).mapValue.fields})});return r.ok}};
}

/* ---------- Web Push: التشفير (RFC 8291) والتوقيع (RFC 8292) ---------- */
const hmac=async(k,d)=>new Uint8Array(await crypto.subtle.sign('HMAC',await crypto.subtle.importKey('raw',k,{name:'HMAC',hash:'SHA-256'},false,['sign']),d));
const EC={name:'ECDH',namedCurve:'P-256'};
export async function encrypt(text,p256dh,auth,test){
  const ua=unb64(p256dh),pair=test?test.pair:await crypto.subtle.generateKey(EC,true,['deriveBits']),salt=test?test.salt:crypto.getRandomValues(new Uint8Array(16));
  const as=new Uint8Array(await crypto.subtle.exportKey('raw',pair.publicKey));
  const secret=new Uint8Array(await crypto.subtle.deriveBits({name:'ECDH',public:await crypto.subtle.importKey('raw',ua,EC,false,[])},pair.privateKey,256));
  const one=new Uint8Array([1]);const ikm=await hmac(await hmac(unb64(auth),secret),join(enc.encode('WebPush: info\0'),ua,as,one));
  const prk=await hmac(salt,ikm);const cek=(await hmac(prk,join(enc.encode('Content-Encoding: aes128gcm\0'),one))).slice(0,16),iv=(await hmac(prk,join(enc.encode('Content-Encoding: nonce\0'),one))).slice(0,12);
  const ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await crypto.subtle.importKey('raw',cek,'AES-GCM',false,['encrypt']),join(enc.encode(text),new Uint8Array([2]))));
  return join(salt,new Uint8Array([0,0,16,0,65]),as,ct);
}
async function vapidKeys(D){
  if(mem.vapid)return mem.vapid;let v=await D.get('server/vapid');
  if(!v){const k=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
    await D.set('server/vapid',{pub:b64u(await crypto.subtle.exportKey('raw',k.publicKey)),priv:JSON.stringify(await crypto.subtle.exportKey('jwk',k.privateKey))},null,true);v=await D.get('server/vapid')}
  if(!v||!v.pub)throw Error('vapid');return mem.vapid=v;
}
async function auth(endpoint,v,env){
  const h=b64u(enc.encode(JSON.stringify({typ:'JWT',alg:'ES256'}))),b=b64u(enc.encode(JSON.stringify({aud:new URL(endpoint).origin,exp:Math.floor(Date.now()/1000)+43200,sub:env.CONTACT||'https://example.com/'})));
  const k=await crypto.subtle.importKey('jwk',JSON.parse(v.priv),{name:'ECDSA',namedCurve:'P-256'},false,['sign']);
  return'vapid t='+h+'.'+b+'.'+b64u(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},k,enc.encode(h+'.'+b)))+', k='+v.pub;
}
/* خدمات الدفع المعروفة فقط: حتى لا تُستخدم الخدمة لإرسال طلبات إلى أي عنوان */
const HOSTS=/^(fcm\.googleapis\.com|[a-z0-9.-]+\.push\.services\.mozilla\.com|[a-z0-9.-]+\.notify\.windows\.com|web\.push\.apple\.com)$/;
const allowed=(u,env)=>{try{const x=new URL(u);return env.ANY_HOST?true:x.protocol==='https:'&&HOSTS.test(x.hostname)}catch(e){return false}};

/* ---------- الدورة ---------- */
export async function run(env,now=Date.now()){
  const sa=typeof env.SERVICE_ACCOUNT==='string'?JSON.parse(env.SERVICE_ACCOUNT):env.SERVICE_ACCOUNT;const D=db(env,sa,await token(env,sa));const out={users:0,sent:0,failed:0,removed:0};
  const docs=(await D.all()).filter(d=>d.want&&/^users\/[^/]+\/push\/main$/.test(d.path));if(!docs.length)return out;
  const v=await vapidKeys(D);
  /* الخطة المجانية تحدد وقت المعالجة لكل تشغيل: عدد محدود في الدقيقة والباقي في الدقيقة التالية، ويبدأ الدور كل مرة بمستخدم مختلف */
  let left=+env.MAX||8;const r0=Math.floor(now/6e4)%docs.length;docs.push(...docs.splice(0,r0));
  for(const d of docs)try{
    out.users++;if(d.pub!==v.pub)await D.set(d.path,{pub:v.pub});
    const sent=d.sent||[];const due=(d.queue||[]).filter(q=>q&&q.k&&q.at<=now&&q.at>now-36e5&&!sent.includes(q.k)).slice(0,10);
    if(d.test&&d.test>now-6e5&&!sent.includes('test|'+d.test))due.push({k:'test|'+d.test,id:'test',title:'مهامي',body:'وصل هذا الإشعار من خدمة الإرسال'});
    const subs=Object.entries(d.subs||{}).filter(([id,s])=>/^d[a-z0-9]{1,40}$/i.test(id)&&s&&s.endpoint&&allowed(s.endpoint,env)).slice(0,6);if(!due.length||!subs.length)continue;
    const gone=new Set();
    for(const q of due){if(left<=0)break;let okAny=false;left-=subs.length;
      for(const[id,s]of subs){if(gone.has(id))continue;
        try{const body=await encrypt(JSON.stringify({k:q.k,id:q.id,title:String(q.title||'').slice(0,200),body:String(q.body||'').slice(0,300)}),s.p256dh,s.auth);
          const r=await fetch(s.endpoint,{method:'POST',headers:{authorization:await auth(s.endpoint,v,env),'content-encoding':'aes128gcm','content-type':'application/octet-stream',ttl:'3600',urgency:'high'},body});
          if(r.status===404||r.status===410)gone.add(id);else if(r.ok){okAny=true;out.sent++}else out.failed++}catch(e){out.failed++}}
      /* لا يُسجَّل كمُرسل إلا إن وصل لجهاز واحد على الأقل، وإلا تُعاد المحاولة في الدقيقة التالية خلال ساعة */
      /* والتسجيل فور الإرسال: لو توقف التشغيل في المنتصف لا يتكرر ما وصل */
      if(okAny){sent.push(q.k);await D.set(d.path,{sent:sent.slice(-120)})}}
    for(const id of gone){await D.set(d.path,{},['subs.'+id]);out.removed++}
  }catch(e){out.failed++;console.log('user failed',String(e&&e.message||e))}
  return out;
}
export default{
  async scheduled(ev,env,ctx){ctx.waitUntil(run(env).then(o=>{if(o.sent||o.failed)console.log(JSON.stringify(o))}))},
  /* صفحة فحص بسيطة: لا تعرض أي بيانات ولا ترسل شيئاً */
  async fetch(req,env){let x='المفتاح SERVICE_ACCOUNT غير موجود أو غير مكتمل. الصق محتوى ملف المفتاح كاملاً.';try{const s=JSON.parse(env.SERVICE_ACCOUNT);if(s.project_id&&s.client_email&&s.private_key){await token(env,s);x='الخدمة جاهزة والمفتاح صحيح.'}}catch(e){if(/^token/.test(e.message))x='المفتاح موجود لكن Google رفضته. أنشئ مفتاحاً جديداً.'}
    return new Response(x,{headers:{'content-type':'text/plain; charset=utf-8'}})}
};
