/* خدمة إرسال التذكيرات: على محاكي Firestore وخادم دفع محلي يفك التشفير كما يفعل المتصفح. لا اتصال بأي خدمة حقيقية */
import test from 'node:test';import assert from 'node:assert/strict';import http from 'node:http';import crypto from 'node:crypto';
import worker,{run,encrypt} from '../server/push-worker.js';
const P='mahami-3bcf2',FS='http://127.0.0.1:8080/v1',B=FS+'/projects/'+P+'/databases/(default)/documents/';const own={Authorization:'Bearer owner','content-type':'application/json'};
const ens=v=>v==null?{nullValue:null}:typeof v==='string'?{stringValue:v}:typeof v==='boolean'?{booleanValue:v}:typeof v==='number'?{integerValue:String(v)}:Array.isArray(v)?{arrayValue:{values:v.map(ens)}}:{mapValue:{fields:Object.fromEntries(Object.entries(v).map(([k,x])=>[k,ens(x)]))}};
const put=(p,o)=>fetch(B+p,{method:'PATCH',headers:own,body:JSON.stringify({fields:ens(o).mapValue.fields})});const get=async p=>(await(await fetch(B+p,{headers:own})).json()).fields;const del=p=>fetch(B+p,{method:'DELETE',headers:own});
const u=b=>Buffer.from(b).toString('base64url');
/* جهاز وهمي بمفاتيح حقيقية، يفك الرسالة حسب RFC 8291 بمكتبة تشفير Node لا بكود الخدمة */
function device(){const e=crypto.createECDH('prime256v1');e.generateKeys();const auth=crypto.randomBytes(16);
  const open=b=>{const salt=b.subarray(0,16),kl=b[20],as=b.subarray(21,21+kl),ct=b.subarray(21+kl);const ikm=Buffer.from(crypto.hkdfSync('sha256',e.computeSecret(as),auth,Buffer.concat([Buffer.from('WebPush: info\0'),e.getPublicKey(),as]),32));
    const cek=Buffer.from(crypto.hkdfSync('sha256',ikm,salt,Buffer.from('Content-Encoding: aes128gcm\0'),16)),iv=Buffer.from(crypto.hkdfSync('sha256',ikm,salt,Buffer.from('Content-Encoding: nonce\0'),12));
    const d=crypto.createDecipheriv('aes-128-gcm',cek,iv);d.setAuthTag(ct.subarray(-16));const x=Buffer.concat([d.update(ct.subarray(0,-16)),d.final()]);assert.equal(x.at(-1),2);return JSON.parse(x.subarray(0,-1).toString())};
  return{keys:{p256dh:u(e.getPublicKey()),auth:u(auth)},open}}
const got=[];let status=201,onPush=null;const srv=http.createServer((q,r)=>{const c=[];q.on('data',x=>c.push(x));q.on('end',async()=>{if(onPush)await onPush();got.push({url:q.url,h:q.headers,b:Buffer.concat(c)});r.writeHead(q.url.includes('gone')?410:status);r.end()})});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));const EP='http://127.0.0.1:'+srv.address().port;
const env={SERVICE_ACCOUNT:{project_id:P},TOKEN:'owner',FIRESTORE_URL:FS,ANY_HOST:1};
const uid='pt'+Date.now(),doc='users/'+uid+'/push/main';const now=Date.now();const mine=()=>got.filter(g=>g.url.includes(uid));
/* المحاكي مشترك مع اختبارات أخرى، فنعدّ ما وصل لهذا المستخدم وحده */
test.before(async()=>{await del('server/vapid')});
test.after(async()=>{await del(doc);srv.close()});

test('التشفير يطابق المثال الرسمي في RFC 8291',async()=>{
  const pub=Buffer.from('BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8','base64url');const jwk={kty:'EC',crv:'P-256',x:u(pub.subarray(1,33)),y:u(pub.subarray(33)),ext:true};const A={name:'ECDH',namedCurve:'P-256'};
  const pair={publicKey:await crypto.subtle.importKey('jwk',jwk,A,true,[]),privateKey:await crypto.subtle.importKey('jwk',{...jwk,d:'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw'},A,true,['deriveBits'])};
  const out=await encrypt('When I grow up, I want to be a watermelon','BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4','BTBZMqHH6r4Tts7J_aSIgg',{pair,salt:new Uint8Array(Buffer.from('DGv6ra1nlYgDCS1FRnbzlw','base64url'))});
  assert.equal(u(out),'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
});
const D1=device(),D2=device();
test('يرسل ما حان وقته فقط، مرة واحدة، لكل جهاز، ويمكن فك تشفيره',async()=>{
  await put(doc,{want:true,subs:{d1:{endpoint:EP+'/'+uid+'/1',...D1.keys},d2:{endpoint:EP+'/'+uid+'/2',...D2.keys}},queue:[{k:'a',at:now-2e4,id:'t1',title:'صب السقف',body:'7:00 ص · الآن'},{k:'later',at:now+6e5,id:'t2',title:'لاحقاً',body:''},{k:'old',at:now-2*36e5,id:'t3',title:'قديم',body:''}]});
  await run(env,now);assert.equal(mine().length,2);
  assert.deepEqual(D1.open(mine().find(g=>g.url.endsWith('/1')).b),{k:'a',id:'t1',title:'صب السقف',body:'7:00 ص · الآن'});assert.equal(D2.open(mine().find(g=>g.url.endsWith('/2')).b).title,'صب السقف');
  await run(env,now+6e4);assert.equal(mine().length,2,'لا يتكرر');
  await run(env,now+66e4);assert.equal(mine().length,4,'الموعد التالي يصل في وقته');assert.equal(D1.open(mine().filter(g=>g.url.endsWith('/1'))[1].b).k,'later');
});
test('توقيع الهوية صحيح والمفتاح العام يصل للتطبيق',async()=>{
  const f=await get(doc),pub=f.pub.stringValue;const a=mine()[0].h.authorization.match(/^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/);assert.equal(a[4],pub);
  const raw=Buffer.from(pub,'base64url');const k=crypto.createPublicKey({format:'jwk',key:{kty:'EC',crv:'P-256',x:u(raw.subarray(1,33)),y:u(raw.subarray(33))}});
  assert.ok(crypto.verify('sha256',Buffer.from(a[1]+'.'+a[2]),{key:k,dsaEncoding:'ieee-p1363'},Buffer.from(a[3],'base64url')));
  const c=JSON.parse(Buffer.from(a[2],'base64url'));assert.equal(c.aud,EP);assert.ok(c.exp>now/1000&&c.exp<now/1000+86400);assert.ok(!/@/.test(c.sub),'لا بريد شخصي في الطلب');
  assert.equal(mine()[0].h['content-encoding'],'aes128gcm');assert.ok(+mine()[0].h.ttl>0);
});
test('فشل مؤقت تُعاد محاولته، والجهاز الملغى يُزال',async()=>{
  await put(doc,{want:true,subs:{d1:{endpoint:EP+'/'+uid+'/1',...D1.keys},d9:{endpoint:EP+'/'+uid+'/gone',...D2.keys}},queue:[{k:'b',at:now,id:'t1',title:'إعادة',body:''}]});
  status=503;const n=()=>mine().filter(g=>g.url.endsWith('/1')).length;const n0=n();await run(env,now+1e3);assert.equal(n(),n0+1);status=201;await run(env,now+61e3);assert.equal(n(),n0+2);await run(env,now+121e3);assert.equal(n(),n0+2);
  const f=await get(doc);assert.deepEqual(Object.keys(f.subs.mapValue.fields),['d1']);
});
test('دفعة كبيرة تُقسم على الدقائق دون نقص ولا تكرار، وكل تذكير يُسجَّل فور إرساله',async()=>{
  const keys=Array.from({length:10},(_,i)=>'big'+i);await put(doc,{want:true,subs:{d1:{endpoint:EP+'/'+uid+'/1',...D1.keys},d2:{endpoint:EP+'/'+uid+'/2',...D2.keys}},queue:keys.map((k,i)=>({k,at:now-1e3*(10-i),id:'t',title:k,body:''}))});
  const n0=mine().length;const seen=[];onPush=async()=>seen.push((await get(doc)).sent?.arrayValue?.values?.length||0);await run(env,now);onPush=null;
  const first=mine().length-n0;assert.ok(first>0&&first<=8,'أرسل '+first+' دفعة واحدة');assert.ok(seen.at(-1)>=1,'لو توقفت الخدمة في المنتصف لأُعيد إرسال ما أُرسل');
  for(let i=1;i<=4;i++)await run(env,now+i*6e4);const a=mine().slice(n0).filter(g=>g.url.endsWith('/1')).map(g=>D1.open(g.b).k);assert.deepEqual(a.sort(),[...keys].sort());assert.equal(mine().length-n0,20);
});
test('زر الاختبار يرسل إشعاراً واحداً، والمستخدم الموقوف لا يصله شيء',async()=>{
  const t=Date.now();await put(doc,{want:true,test:t,subs:{d1:{endpoint:EP+'/'+uid+'/1',...D1.keys}}});const n0=mine().length;await run(env,t+1e3);await run(env,t+61e3);assert.equal(mine().length,n0+1);assert.equal(D1.open(mine().at(-1).b).id,'test');
  await put(doc,{want:false,test:t+5,subs:{d1:{endpoint:EP+'/'+uid+'/1',...D1.keys}}});await run(env,t+2e3);assert.equal(mine().length,n0+1);
});
test('لا يرسل إلى عنوان ليس من خدمات الدفع المعروفة',async()=>{
  const t=Date.now();await put(doc,{want:true,test:t,subs:{d1:{endpoint:EP+'/'+uid+'/1',...D1.keys}}});const n0=mine().length;await run({...env,ANY_HOST:0},t+1e3);assert.equal(mine().length,n0);
});
test('الدخول بمفتاح حساب الخدمة: توقيع صحيح، وصفحة الفحص لا تكشف شيئاً',async()=>{
  const k=crypto.generateKeyPairSync('rsa',{modulusLength:2048,privateKeyEncoding:{type:'pkcs8',format:'pem'},publicKeyEncoding:{type:'spki',format:'pem'}});let n=0;
  const g=http.createServer((q,r)=>{let b='';q.on('data',x=>b+=x);q.on('end',()=>{const[h,c,s]=new URLSearchParams(b).get('assertion').split('.');const ok=crypto.verify('sha256',Buffer.from(h+'.'+c),k.publicKey,Buffer.from(s,'base64url'))&&JSON.parse(Buffer.from(c,'base64url')).scope.endsWith('/datastore');n++;r.writeHead(ok?200:401,{'content-type':'application/json'});r.end(JSON.stringify({access_token:'owner',expires_in:3600}))})});
  await new Promise(r=>g.listen(0,'127.0.0.1',r));const sa={project_id:P,client_email:'svc@x.iam',private_key:k.privateKey};const e2={SERVICE_ACCOUNT:JSON.stringify(sa),TOKEN_URL:'http://127.0.0.1:'+g.address().port,FIRESTORE_URL:FS,ANY_HOST:1};
  await run(e2,1);await run(e2,1);assert.equal(n,1,'الرمز يُعاد استخدامه ولا يُطلب كل دقيقة');
  const x=await(await worker.fetch(null,e2)).text();assert.match(x,/جاهزة/);assert.ok(!x.includes('svc@'));assert.match(await(await worker.fetch(null,{})).text(),/غير موجود/);g.close();
});
test('قواعد الحماية: مفتاح الخادم لا يقرؤه أي مستخدم',async()=>{const r=await fetch(B+'server/vapid');assert.equal(r.status,403)});
