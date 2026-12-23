/* اختبارات قواعد Firestore. تحتاج محاكي Firestore يعمل على 127.0.0.1:8080
   التشغيل: npm run emu   ثم في نافذة أخرى: npm run test:rules */
import {test,before,after,beforeEach} from 'node:test';
import {readFileSync} from 'node:fs';
import {initializeTestEnvironment,assertSucceeds,assertFails} from '@firebase/rules-unit-testing';
import {doc,getDoc,setDoc,updateDoc,deleteDoc,arrayUnion,arrayRemove,deleteField} from 'firebase/firestore';

let env;
const OWNER={uid:'owner',email:'owner@x.com'},MEM={uid:'mem',email:'mem@x.com'},MEM2={uid:'mem2',email:'mem2@x.com'},
  INV={uid:'inv',email:'inv@x.com'},OUT={uid:'out',email:'out@x.com'};
const db=u=>env.authenticatedContext(u.uid,{email:u.email,email_verified:u.verified!==false}).firestore();
const SP='spaces/s1';

before(async()=>{env=await initializeTestEnvironment({projectId:'mahami-rules-test',
  firestore:{rules:readFileSync(new URL('../firestore.rules',import.meta.url),'utf8'),host:'127.0.0.1',port:8080}})});
after(async()=>{await env.cleanup()});
beforeEach(async()=>{
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async c=>{const d=c.firestore();
    await setDoc(doc(d,SP),{name:'العائلة',owner:'owner',members:['owner','mem','mem2'],
      emails:['owner@x.com','mem@x.com','mem2@x.com','inv@x.com'],names:{owner:'المالك',mem:'عضو',mem2:'عضو٢'},createdAt:1});
    await setDoc(doc(d,SP+'/items/t_a'),{id:'a',title:'مهمة المالك',scope:'family',cby:'owner'});
    await setDoc(doc(d,SP+'/items/t_m'),{id:'m',title:'مهمة العضو',scope:'family',cby:'mem'});
    await setDoc(doc(d,SP+'/items/t_old'),{id:'old',title:'مهمة قديمة بلا منشئ',scope:'family'});
    await setDoc(doc(d,'users/mem/items/t_x'),{id:'x',title:'خاصة'});
  });
});

/* ---------- الإشعارات ---------- */
test('مواعيد الإشعارات لصاحبها وحده، ومفتاح الخادم لا يصل إليه أحد',async()=>{
  await env.withSecurityRulesDisabled(async c=>{await setDoc(doc(c.firestore(),'server/vapid'),{pub:'x',priv:'y'});await setDoc(doc(c.firestore(),'users/owner/push/main'),{want:true})});
  await assertSucceeds(getDoc(doc(db(OWNER),'users/owner/push/main')));await assertSucceeds(setDoc(doc(db(OWNER),'users/owner/push/main'),{queue:[]},{merge:true}));
  await assertFails(getDoc(doc(db(MEM),'users/owner/push/main')));await assertFails(setDoc(doc(db(MEM),'users/owner/push/main'),{subs:{}},{merge:true}));
  await assertFails(getDoc(doc(db(OWNER),'server/vapid')));await assertFails(setDoc(doc(db(OWNER),'server/vapid'),{pub:'z'}));
});

/* ---------- بيانات المستخدم ---------- */
test('صاحب الحساب يقرأ بياناته وغيره لا يستطيع',async()=>{
  await assertSucceeds(getDoc(doc(db(MEM),'users/mem/items/t_x')));
  await assertFails(getDoc(doc(db(OUT),'users/mem/items/t_x')));
  await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(),'users/mem/items/t_x')));
});

/* ---------- المغادرة ---------- */
test('العضو يغادر بإزالة نفسه وبريده',async()=>{
  await assertSucceeds(updateDoc(doc(db(MEM),SP),{members:arrayRemove('mem'),emails:arrayRemove('mem@x.com')}));
});
test('العضو يغادر دون تغيير الدعوات',async()=>{
  await assertSucceeds(updateDoc(doc(db(MEM),SP),{members:arrayRemove('mem')}));
});
test('يُرفض إضافة عضو جديد أثناء المغادرة',async()=>{
  await assertFails(updateDoc(doc(db(MEM),SP),{members:['owner','mem2','attacker']}));
  await assertFails(updateDoc(doc(db(MEM),SP),{members:['owner','mem2','attacker'],emails:arrayRemove('mem@x.com')}));
});
test('يُرفض إزالة عضو آخر أثناء المغادرة',async()=>{
  await assertFails(updateDoc(doc(db(MEM),SP),{members:['owner']}));
});
test('يُرفض تعديل دعوات الآخرين أثناء المغادرة',async()=>{
  await assertFails(updateDoc(doc(db(MEM),SP),{members:arrayRemove('mem'),emails:arrayRemove('mem@x.com','inv@x.com')}));
  await assertFails(updateDoc(doc(db(MEM),SP),{members:arrayRemove('mem'),emails:arrayUnion('evil@x.com')}));
  await assertFails(updateDoc(doc(db(MEM),SP),{members:arrayRemove('mem'),emails:['owner@x.com','mem2@x.com','inv@x.com','evil@x.com']}));
});
test('العضو لا يضيف دعوات ولا يغيّر الاسم أو المالك',async()=>{
  await assertFails(updateDoc(doc(db(MEM),SP),{emails:arrayUnion('evil@x.com')}));
  await assertFails(updateDoc(doc(db(MEM),SP),{name:'اسم آخر'}));
  await assertFails(updateDoc(doc(db(MEM),SP),{owner:'mem'}));
});
test('المالك لا يغادر بقاعدة العضو (يحذف المساحة أو ينقلها)',async()=>{
  await assertSucceeds(updateDoc(doc(db(OWNER),SP),{emails:arrayUnion('new@x.com')}));
  await assertFails(updateDoc(doc(db(OWNER),SP),{owner:'mem'}));
});

/* ---------- الانضمام ---------- */
test('المدعو ينضم بإضافة نفسه وكتابة اسمه',async()=>{
  await assertSucceeds(updateDoc(doc(db(INV),SP),{members:arrayUnion('inv'),'names.inv':'مدعو'}));
});
test('المدعو لا يغيّر أسماء بقية الأعضاء',async()=>{
  await assertFails(updateDoc(doc(db(INV),SP),{members:arrayUnion('inv'),'names.inv':'مدعو','names.owner':'مزيف'}));
  await assertFails(updateDoc(doc(db(INV),SP),{members:arrayUnion('inv'),'names.mem':deleteField()}));
});
test('المدعو لا يضيف غيره ولا يزيل أحداً',async()=>{
  await assertFails(updateDoc(doc(db(INV),SP),{members:arrayUnion('inv','attacker')}));
  await assertFails(updateDoc(doc(db(INV),SP),{members:['owner','inv']}));
});
test('غير المدعو لا ينضم',async()=>{
  await assertFails(updateDoc(doc(db(OUT),SP),{members:arrayUnion('out')}));
});

/* ---------- الاسم الظاهر ---------- */
test('العضو يحدّث اسمه فقط',async()=>{
  await assertSucceeds(updateDoc(doc(db(MEM),SP),{'names.mem':'أبو محمد'}));
  await assertFails(updateDoc(doc(db(MEM),SP),{'names.owner':'مزيف'}));
});

/* ---------- عناصر المساحة ---------- */
test('الأعضاء يقرؤون العناصر وغيرهم لا',async()=>{
  await assertSucceeds(getDoc(doc(db(MEM),SP+'/items/t_a')));
  await assertFails(getDoc(doc(db(INV),SP+'/items/t_a')));
  await assertFails(getDoc(doc(db(OUT),SP+'/items/t_a')));
});
test('العضو يضيف عنصراً عائلياً باسمه فقط',async()=>{
  await assertSucceeds(setDoc(doc(db(MEM),SP+'/items/t_n1'),{id:'n1',title:'جديد',scope:'family',cby:'mem'}));
  await assertFails(setDoc(doc(db(MEM),SP+'/items/t_n2'),{id:'n2',title:'منتحل',scope:'family',cby:'owner'}));
  await assertFails(setDoc(doc(db(MEM),SP+'/items/t_n3'),{id:'n3',title:'عمل',scope:'company',cby:'mem'}));
  await assertFails(setDoc(doc(db(MEM),SP+'/items/meta'),{scope:'family'}));
  await assertFails(setDoc(doc(db(OUT),SP+'/items/t_n4'),{id:'n4',scope:'family',cby:'out'}));
});
test('العضو يعدّل أي عنصر عائلي (إنجاز، خطوات) دون تغيير منشئه',async()=>{
  await assertSucceeds(updateDoc(doc(db(MEM),SP+'/items/t_a'),{status:'done'}));
  await assertSucceeds(updateDoc(doc(db(MEM),SP+'/items/t_old'),{status:'done'}));
  await assertFails(updateDoc(doc(db(MEM),SP+'/items/t_a'),{cby:'mem'}));
  await assertFails(updateDoc(doc(db(MEM),SP+'/items/t_old'),{cby:'mem'}));
  await assertFails(updateDoc(doc(db(MEM),SP+'/items/t_a'),{scope:'company'}));
});
test('الحذف المؤقت (نقل للمحذوفات) مسموح لكل عضو',async()=>{
  await assertSucceeds(updateDoc(doc(db(MEM),SP+'/items/t_a'),{deleted:Date.now()}));
});
test('الحذف النهائي: المنشئ والمالك فقط، أو بعد النقل للمحذوفات',async()=>{
  await assertFails(deleteDoc(doc(db(MEM),SP+'/items/t_a')));
  await assertFails(deleteDoc(doc(db(MEM),SP+'/items/t_old')));
  await assertSucceeds(deleteDoc(doc(db(MEM),SP+'/items/t_m')));
  await assertSucceeds(deleteDoc(doc(db(OWNER),SP+'/items/t_old')));
  await assertSucceeds(updateDoc(doc(db(MEM2),SP+'/items/t_a'),{deleted:Date.now()}));
  await assertSucceeds(deleteDoc(doc(db(MEM2),SP+'/items/t_a')));
});
test('العضو المغادر يفقد الوصول للعناصر',async()=>{
  await assertSucceeds(updateDoc(doc(db(MEM),SP),{members:arrayRemove('mem'),emails:arrayRemove('mem@x.com')}));
  await assertFails(getDoc(doc(db(MEM),SP+'/items/t_a')));
  await assertFails(setDoc(doc(db(MEM),SP+'/items/t_z'),{id:'z',scope:'family',cby:'mem'}));
});

/* ---------- الإنشاء المتأخر (علامة _new) ---------- */
for(const [name,path,base] of [['شخصي','users/mem/items/t_r',{id:'r',title:'أصل'}],['عائلي',SP+'/items/t_r',{id:'r',title:'أصل',scope:'family',cby:'mem'}]]){
  test('إنشاء متأخر فوق عنصر '+name+' عُدّل يُرفض، والإعادة قبل أي تعديل مسموحة',async()=>{
    const r=doc(db(MEM),path);
    await assertSucceeds(setDoc(r,{...base,_new:1}));
    await assertSucceeds(setDoc(r,{...base,_new:1}));
    await assertSucceeds(updateDoc(r,{title:'معدّل',_new:deleteField()}));
    await assertFails(setDoc(r,{...base,_new:1}));
    await assertSucceeds(updateDoc(r,{title:'تعديل آخر',_new:deleteField()}));
    /* النسخة السابقة من التطبيق لا تعرف العلامة، ويجب أن تستمر كتاباتها */
    await assertSucceeds(setDoc(r,{title:'من نسخة قديمة'},{mergeFields:['title']}));
    await assertSucceeds(setDoc(r,{...base,title:'كتابة كاملة قديمة'}));
  });
}
test('إعادة إنشاء المساحة بعد دعوة الأعضاء تُرفض',async()=>{
  const r=doc(db(OUT),'spaces/s2'),d={name:'ع',owner:'out',members:['out'],emails:['out@x.com'],names:{out:'م'},createdAt:1,_new:1};
  await assertSucceeds(setDoc(r,d));
  await assertSucceeds(updateDoc(r,{emails:arrayUnion('inv@x.com'),_new:deleteField()}));
  await assertSucceeds(updateDoc(doc(db(INV),'spaces/s2'),{members:arrayUnion('inv'),'names.inv':'مدعو'}));
  await assertFails(setDoc(r,d));
});

test('بريد غير موثّق لا يرى الدعوة ولا ينضم بها',async()=>{
  const fake={uid:'fake',email:'inv@x.com',verified:false};
  await assertFails(getDoc(doc(db(fake),SP)));
  await assertFails(updateDoc(doc(db(fake),SP),{members:arrayUnion('fake'),'names.fake':'منتحل'}));
});
