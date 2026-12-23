/* اختبارات وحدة لمنطق الإضافة السريعة والتكرار (تعمل بـ Node دون متصفح أو محاكي)
   التشغيل: node --test tests/core.test.mjs */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../js/core.js';

const NOW=new Date(2026,11,8,9,0); /* الثلاثاء ٨ ديسمبر ٢٠٢٦، الساعة ٩ صباحاً */
const P=s=>C.parseQuick(s,NOW);
const A=(s,ans)=>C.applyAnswers(P(s),ans,NOW);
const eq=(r,o)=>{for(const k in o)assert.deepEqual(r[k],o[k],k+' في «'+r.title+'»: '+JSON.stringify(r))};

test('الصيغ السابقة تبقى كما هي',()=>{
  eq(P('اتصل بالمورد غداً الساعة 10 صباحاً عاجل'),{title:'اتصل بالمورد',due:'2026-12-09',time:'10:00',pri:4});
  eq(P('اعتماد مخطط المشروع يوم الأحد مهم'),{title:'اعتماد مخطط المشروع',due:'2026-12-13',pri:3});
  assert.ok(P('شراء مستلزمات المنزل يوم الخميس').sug.some(x=>x.scope==='family'));
  eq(P('شراء مستلزمات المنزل يوم الخميس'),{due:'2026-12-10'});
  eq(P('متابعة المقاول كل أسبوع'),{title:'متابعة المقاول',rep:'weekly',due:'2026-12-08'});
  eq(P('مراجعة العقد بعد يومين 4 العصر'),{due:'2026-12-10',time:'16:00'});
  eq(P('موعد طبيب الأسنان 15/12 9:30 مساءً'),{type:'appt',title:'طبيب الأسنان',due:'2026-12-15',time:'21:30'});
  eq(P('تجديد الاستمارة سنوياً'),{rep:'yearly'});
  eq(P('تقرير ٢٠/١ منخفضة'),{due:'2027-01-20',pri:1});
});

test('الأرقام العربية والهندية',()=>{
  eq(P('اجتماع الساعة ٤ العصر'),{time:'16:00'});
  eq(P('اجتماع الساعة ۴ العصر'),{time:'16:00'});
  eq(P('اتصال ١٥/١٢'),{due:'2026-12-15'});
  assert.equal(P('شراء ٣ كراتين').title,'شراء ٣ كراتين');
});

test('صيغ الوقت الشائعة',()=>{
  eq(P('اجتماع الساعة ٤ ونص العصر'),{title:'اجتماع',time:'16:30'});
  eq(P('اتصال 4 بعد الظهر'),{time:'16:00'});
  eq(P('اتصال 1 الظهر'),{time:'13:00'});
  eq(P('اتصال 12 الظهر'),{time:'12:00'});
  eq(P('طبيب الساعة 10 الا ربع الصبح'),{time:'09:45'});
  eq(P('اتصال الساعة 7 وربع المغرب'),{time:'19:15'});
  eq(P('عشاء 9 بالليل'),{time:'21:00'});
  eq(P('رحلة 12 بالليل'),{time:'00:00'});
  eq(P('اجتماع 14:30'),{time:'14:30'});
  eq(P('اجتماع 4م'),{time:'16:00'});
  eq(P('اجتماع 10 ص'),{time:'10:00'});
  eq(P('اجتماع الضحى 10'),{});
});

test('رقم بلا صباحاً أو مساءً: افتراض معقول مع سؤال',()=>{
  const r=P('اتصال الساعة 4');
  assert.equal(r.time,'16:00');assert.equal(r.ask?.[0]?.id,'time');
  assert.equal(A('اتصال الساعة 4',{time:JSON.stringify({time:'04:00'})}).time,'04:00');
  const m=P('اجتماع الساعة 9');assert.equal(m.time,'09:00');assert.equal(m.ask?.[0]?.id,'time');
  assert.equal(P('اجتماع الساعة 9 الصبح').ask,undefined);
});

test('كلمة وقت وحدها تحتاج اختيار الساعة ولا تُحذف من العنوان قبل الاختيار',()=>{
  const r=P('مراجعة المخطط بكرة العصر');
  assert.equal(r.due,'2026-12-09');assert.equal(r.time,undefined);
  assert.equal(r.ask[0].id,'slot');assert.ok(r.title.includes('العصر'));
  const a=A('مراجعة المخطط بكرة العصر',{slot:JSON.stringify({time:'16:00'})});
  eq(a,{title:'مراجعة المخطط',due:'2026-12-09',time:'16:00'});
  const b=A('اتصال الصبح',{slot:JSON.stringify({time:'10:00'})});
  eq(b,{title:'اتصال',time:'10:00',due:'2026-12-08'});
  const c=A('اتصال الصبح',{slot:JSON.stringify({time:'08:00'})});
  eq(c,{due:'2026-12-09'}); /* الثامنة مضت اليوم، فتكون غداً */
});

test('التواريخ النسبية والأشهر',()=>{
  eq(P('تقرير بعد 3 أسابيع'),{due:'2026-12-29'});
  eq(P('تجديد بعد شهرين'),{due:'2027-02-08'});
  eq(P('اتصال بعد ساعتين'),{due:'2026-12-08',time:'11:00'});
  eq(P('اتصال بعد نص ساعة'),{time:'09:30'});
  eq(P('زيارة 15 يناير'),{due:'2027-01-15'});
  eq(P('زيارة 20 ديسمبر'),{due:'2026-12-20'});
  eq(P('تسليم نهاية الشهر'),{title:'تسليم',due:'2026-12-31'});
  eq(P('دفعة يوم 20'),{due:'2026-12-20'});
  eq(P('دفعة يوم 5'),{due:'2027-01-05'});
  eq(P('تخطيط أول الشهر الجاي'),{title:'تخطيط',due:'2027-01-01'});
});

test('اسم اليوم الحالي: سؤال بين اليوم والأسبوع القادم',()=>{
  const r=P('اجتماع الثلاثاء');assert.equal(r.due,'2026-12-15');assert.equal(r.ask[0].id,'day');
  assert.equal(A('اجتماع الثلاثاء',{day:JSON.stringify({due:'2026-12-08'})}).due,'2026-12-08');
  assert.equal(P('اجتماع الثلاثاء القادم').ask,undefined);
});

test('التكرار الشائع',()=>{
  eq(P('رياضة كل أحد وأربعاء'),{title:'رياضة',rep:'days',repDays:[0,3],due:'2026-12-09'});
  eq(P('دوام كل الأحد والثلاثاء والخميس'),{rep:'days',repDays:[0,2,4],due:'2026-12-08'});
  eq(P('دفع الإيجار كل يوم 27'),{title:'دفع الإيجار',rep:'monthly',due:'2026-12-27'});
  eq(P('فاتورة يوم 5 من كل شهر'),{rep:'monthly',due:'2027-01-05'});
  eq(P('صيانة كل 3 أشهر'),{rep:'every',repN:3,repU:'m'});
  eq(P('اجتماع كل 3 أسابيع'),{rep:'every',repN:3,repU:'w'});
  eq(P('فحص كل شهرين'),{rep:'every',repN:2,repU:'m'});
  eq(P('اجتماع كل خميس'),{rep:'weekly',due:'2026-12-10'});
  eq(P('رياضة يومياً'),{rep:'daily'});
});

test('التكرار: التاريخ التالي',()=>{
  const t={rep:'days',repDays:[0,3]};
  assert.equal(C.nextDue('2026-12-09',t)>'2026-12-09',true);
});

/* ---------- مراجعة ديسمبر: أرقام ليست أوقاتاً، وعبارات تُفقد من العنوان ---------- */
const PJ=['عمق السليمانية','عمق الربوة 2','عمق المرسلات 2'];
const withProjects=fn=>{PJ.forEach((name,i)=>C.S.p['p'+i]={id:'p'+i,name,color:'#000',createdAt:i});try{fn()}finally{PJ.forEach((_,i)=>delete C.S.p['p'+i])}};
const ids=r=>(r.ask||[]).filter(a=>!a.done).map(a=>a.id);

test('رقم المشروع ليس ساعة',()=>withProjects(()=>{
  let r=P('زيارة عمق الربوة 2 العصر');eq(r,{title:'زيارة عمق الربوة 2 العصر',time:undefined});assert.deepEqual(ids(r),['slot']);
  eq(A('زيارة عمق الربوة 2 العصر',{slot:JSON.stringify({time:'16:00'})}),{title:'زيارة عمق الربوة 2',time:'16:00'});
  eq(P('متابعة عمق المرسلات 2 الساعة 4 العصر'),{title:'متابعة عمق المرسلات 2',time:'16:00'});
  eq(P('زيارة عمق الربوة 2 5 العصر'),{title:'زيارة عمق الربوة 2',time:'17:00'});
  eq(P('تسليم الربوة 2 مساء'),{title:'تسليم الربوة 2 مساء',time:undefined});
  eq(P('زيارة عمق الربوة ٢ العصر'),{time:undefined});
  assert.deepEqual(P('زيارة عمق الربوة 2').sug.map(s=>s.pid),['p1']);
  assert.deepEqual(P('زيارة السليمانية').sug.map(s=>s.pid),['p0']);
}));

test('حرف م: متر أم مساءً',()=>{
  eq(P('شراء 5 م كيبل'),{title:'شراء 5 م كيبل',time:undefined,due:undefined});
  eq(P('استلام 20 م بلاط'),{title:'استلام 20 م بلاط',time:undefined});
  eq(P('قص 3 م طولي'),{title:'قص 3 م طولي',time:undefined});
  eq(P('شراء 50 م2 بلاط'),{title:'شراء 50 م2 بلاط',time:undefined});
  eq(P('اجتماع الساعة 5 م'),{title:'اجتماع',time:'17:00'});
  eq(P('اجتماع 5 م مع المقاول'),{title:'اجتماع مع المقاول',time:'17:00'});
  eq(P('اتصال 5 م بالمورد'),{title:'اتصال بالمورد',time:'17:00'});
  eq(P('تسليم المخططات 5 م غداً'),{title:'تسليم المخططات',time:'17:00',due:'2026-12-09'});
  eq(P('زيارة الموقع 5:30 م'),{time:'17:30'});
  const r=P('شراء كيبل 5 م');assert.deepEqual(ids(r),['unit']);eq(r,{title:'شراء كيبل 5 م',time:undefined});
  eq(A('شراء كيبل 5 م',{unit:JSON.stringify({time:'17:00'})}),{title:'شراء كيبل',time:'17:00'});
  eq(A('شراء كيبل 5 م',{unit:JSON.stringify({unit:1})}),{title:'شراء كيبل 5 م',time:undefined});
  eq(A('شراء كيبل ٥ م',{unit:JSON.stringify({time:'17:00'})}),{title:'شراء كيبل',time:'17:00'});
});

test('أرقام الأدوار والعقود والقطع والكميات تبقى في العنوان',()=>{
  for(const s of ['مراجعة العقد رقم 10 مساء','صب الدور 3 الصباح','زيارة القطعة 12 العصر','فحص الشقة 4 الظهر']){const r=P(s);eq(r,{title:s,time:undefined});assert.deepEqual(ids(r),['slot'],s)}
  eq(P('زيارة القطعة 12/3'),{title:'زيارة القطعة 12/3',due:undefined});
  eq(P('فحص الدور 3 الساعة 9 صباحا'),{title:'فحص الدور 3',time:'09:00'});
  eq(P('شراء 3 ونص متر قماش'),{title:'شراء 3 ونص متر قماش',time:undefined});
  eq(P('تحويل 5000 ريال'),{title:'تحويل 5000 ريال',time:undefined});
  eq(P('دفع الفاتورة 5 العصر'),{title:'دفع الفاتورة',time:'17:00'});
  const r=P('استلام 10 العصر');eq(r,{title:'استلام 10 العصر',time:undefined});assert.deepEqual(ids(r),['slot']);
});

test('التواريخ غير الموجودة يُسأل عنها ولا تُحفظ',()=>{
  for(const s of ['اجتماع 31 فبراير','اجتماع 31/2','اجتماع 31/4','تسليم 29/2/2027']){const r=P(s);assert.equal(r.due,undefined,s);assert.deepEqual(ids(r),['date'],s)}
  eq(A('اجتماع 31 فبراير',{date:JSON.stringify({due:'2027-02-28'})}),{title:'اجتماع',due:'2027-02-28'});
  eq(P('تسليم 29/2/2028'),{due:'2028-02-29'});
  eq(P('اجتماع 30 أبريل'),{due:'2027-04-30'});
});

test('عبارات قبل وبعد ونهاية السنة',()=>{
  eq(P('اجتماع بعد يوم'),{title:'اجتماع',due:'2026-12-09'});
  eq(P('تجديد بعد سنة'),{title:'تجديد',due:'2027-12-08'});
  eq(P('تسليم قبل الخميس'),{title:'تسليم',due:'2026-12-10'});
  eq(P('تسليم قبل الخميس المخطط'),{title:'تسليم المخطط',due:'2026-12-10'});
  eq(P('متابعة بعد الخميس'),{title:'متابعة',due:'2026-12-11'});
  eq(P('تسليم قبل الساعة 5 العصر'),{title:'تسليم',time:'17:00'});
  eq(P('اجتماع في 15 يناير مع المالك'),{title:'اجتماع مع المالك',due:'2027-01-15'});
  eq(P('تقرير نهاية السنة'),{title:'تقرير',due:'2026-12-31'});
  eq(P('إجازة بعد بكرة'),{title:'إجازة',due:'2026-12-10'});
  eq(P('اتصل به بعد الاجتماع'),{title:'اتصل به بعد الاجتماع',due:undefined});
  eq(P('صلاة الجمعة'),{title:'صلاة الجمعة',due:'2026-12-11'});
  eq(P('تقرير اليوم الوطني'),{title:'تقرير اليوم الوطني',due:undefined});
});

test('الساعة كتابةً والدقائق بنقطة',()=>{
  eq(P('اجتماع الساعة الرابعة عصراً'),{title:'اجتماع',time:'16:00'});
  eq(P('اجتماع الساعة تسعة ونص الصبح'),{title:'اجتماع',time:'09:30'});
  eq(P('اجتماع الساعة الثانية عشرة ظهراً'),{title:'اجتماع',time:'12:00'});
  eq(P('اجتماع 9.30 صباحا'),{title:'اجتماع',time:'09:30'});
});

test('العنوان لا يفقد كلماته أو علاماته',()=>{
  eq(P('شراء 2.5 متر قماش'),{title:'شراء 2.5 متر قماش',time:undefined});
  eq(P('مراجعة موقع example.com'),{title:'مراجعة موقع example.com'});
  eq(P('هل وصل الحديد؟'),{title:'هل وصل الحديد؟'});
  eq(P('اتصل بخالد، غداً.'),{title:'اتصل بخالد',due:'2026-12-09'});
  eq(P('مراجعة المخطط غير مهم'),{title:'مراجعة المخطط',pri:1});
  eq(P('تركيب سماعات عالية الجودة'),{title:'تركيب سماعات عالية الجودة',pri:undefined});
  eq(P('دهان غرفة متوسطة الحجم'),{title:'دهان غرفة متوسطة الحجم',pri:undefined});
  eq(P('مراجعة العقد أولوية عالية'),{title:'مراجعة العقد',pri:3});
  eq(P('تقرير عالية الخميس'),{title:'تقرير',pri:3,due:'2026-12-10'});
});

test('روابط الاستيراد: http وhttps فقط',()=>{
  const t=C.normTask({id:'x',title:'t',pv:2,links:[{u:'javascript:alert(1)',n:'x'},{u:'https://a.com/',n:'a'},{u:' JaVaScRiPt:alert(1)'},{n:'بلا رابط'},null]});
  assert.deepEqual(t.links.map(l=>l.u),['https://a.com/']);
});

test('مدد وفترات وتكرار: عبارات واقعية',()=>{
  eq(P('تذكير الأولاد بالواجب كل يوم 7 المغرب'),{title:'تذكير الأولاد بالواجب',rep:'daily',time:'19:00',due:'2026-12-08'});
  eq(P('قسط كل يوم 27'),{rep:'monthly',due:'2026-12-27'});
  eq(P('اجتماع من 4 إلى 5 العصر'),{title:'اجتماع من 4 إلى 5 العصر',time:'16:00'});
  eq(P('دوام السبت 9 ص الى 5 م'),{title:'دوام 9 ص الى 5 م',time:'09:00',due:'2026-12-12'});
  eq(P('ورشة من 10 الى 1 الظهر بكرة'),{time:'10:00',due:'2026-12-09'});
  eq(P('مهم جداً مراجعة الحسابات'),{title:'مراجعة الحسابات',pri:3});
  eq(P('رفع المخططات خلال يومين'),{title:'رفع المخططات',due:'2026-12-10'});
  eq(P('تسليم خلال أسبوع'),{title:'تسليم',due:'2026-12-15'});
  const r=P('اجتماع أول أحد من كل شهر');eq(r,{title:'اجتماع أول أحد من كل شهر',rep:undefined});assert.deepEqual(ids(r),['nth']);
  eq(A('اجتماع أول أحد من كل شهر',{nth:JSON.stringify({due:'2027-01-03'})}),{title:'اجتماع',due:'2027-01-03',rep:undefined});
  eq(P('اجتماع اليوم الساعة 8'),{time:'20:00',due:'2026-12-08'}); /* الثامنة صباحاً مضت */
  eq(P('اجتماع بكرة الساعة 8'),{time:'08:00',due:'2026-12-09'});
});

test('التكرار الشهري في آخر الشهر لا ينزاح',()=>{
  const run=(first,t,n)=>{C.S.t.srs={id:'srs',due:first};let due=first;const o=[];for(let i=0;i<n;i++){due=C.stepDue(due,{...t,ser:'srs',due});o.push(due)}delete C.S.t.srs;return o};
  assert.deepEqual(run('2027-01-31',{rep:'monthly'},4),['2027-02-28','2027-03-31','2027-04-30','2027-05-31']);
  assert.deepEqual(run('2027-01-30',{rep:'monthly'},3),['2027-02-28','2027-03-30','2027-04-30']);
  assert.deepEqual(run('2027-01-28',{rep:'monthly'},3),['2027-02-28','2027-03-28','2027-04-28']);
  assert.deepEqual(run('2026-12-31',{rep:'every',repN:2,repU:'m'},2),['2027-02-28','2027-04-30']);
  assert.equal(run('2028-02-29',{rep:'yearly'},4)[3],'2032-02-29');
  /* مهمة عُدّل موعدها إلى منتصف الشهر تتبع الموعد الجديد */
  C.S.t.srs={id:'srs',due:'2027-01-31'};assert.equal(C.stepDue('2027-03-10',{rep:'monthly',ser:'srs',due:'2027-03-10'}),'2027-04-10');delete C.S.t.srs;
  /* التقويم يعرض التكرارات المتوقعة بالأيام نفسها */
  assert.deepEqual(C.occurrences({id:'q',rep:'monthly',due:'2027-01-31',status:'new'},'2027-01-01','2027-04-30'),['2027-02-28','2027-03-31','2027-04-30']);
});

test('بصمة النسخة في sw.js مطابقة للملفات',async()=>{const {stamp}=await import('./stamp.mjs');const r=stamp(false);assert.equal(r.have,r.want,'شغّل: node tests/stamp.mjs')});

test('القوائم المشتركة: قراءة البنود وترتيبها ودمجها بنداً بنداً',()=>{
  const ids=l=>l.map(x=>x.id).join('');const L=(...a)=>a.map(([id,o,u,d])=>({id,t:id,d:!!d,...(o===undefined?{}:{o}),...(u?{u}:{})}));
  /* قائمة قديمة بلا أرقام تُقرأ بترتيبها نفسه */
  assert.equal(ids(C.readList(L(['a'],['b'],['c'])).list),'abc');
  /* نسختان للبند نفسه: يبقى الأحدث وتُحفظ الأخرى للإزالة */
  const r=C.readList(L(['b',2],['c',3],['a',1,5,true],['a',1]));assert.equal(ids(r.list),'abc');assert.equal(r.list[0].d,true);assert.equal(r.dup.length,1);
  /* بند أضافه جهاز لم يتحدث (بلا رقم) يبقى في موضعه الأخير */
  assert.equal(ids(C.readList(L(['b',2],['a',1],['z'])).list),'abz');
  /* الترتيب: لا يتغير إلا المنقول */
  const base=L(['a',1],['b',2],['c',3],['d',4]);const mv=C.orderList([base[3],base[0],base[1],base[2]]);assert.deepEqual(mv.slice(1),base.slice(0,3));assert.ok(mv[0].o<1);
  const mid=C.orderList([base[0],{id:'n',t:'n'},base[1]]);assert.ok(mid[1].o>1&&mid[1].o<2);
  /* إدراج متكرر في الموضع نفسه لا يكسر الترتيب */
  let l=base;for(let i=0;i<60;i++){l=C.orderList([l[0],{id:'n'+i},...l.slice(1)]);for(let q=1;q<l.length;q++)assert.ok(l[q].o>l[q-1].o,'round '+i)}
  /* الفرق: تأشير بند واحد يزيله ويضيفه وحده */
  const d=C.listDiff(base,base.map(x=>x.id==='b'?{...x,d:true}:x),[],100);assert.equal(ids(d.del),'b');assert.equal(ids(d.add),'b');assert.equal(d.add[0].u,100);
  /* أول تعديل على قائمة قديمة يرقّم كل البنود دون أن يدّعي أنها عُدّلت */
  const old=L(['a'],['b']);const e=C.listDiff(old,[...old,{id:'c',t:'c',d:false}],[],7);assert.equal(ids(e.del),'ab');assert.equal(ids(e.add),'abc');assert.equal(e.add[0].u,undefined);assert.equal(e.add[2].u,7);
  /* حذف بند يزيل نسخه المكررة معه */
  assert.equal(C.listDiff(base,base.slice(1),[{id:'a',t:'قديم'}],9).del.length,2);
  /* بند بلا معرّف: لا دمج، يُحفظ كما كان */
  assert.equal(C.listDiff([{t:'x'}],[{t:'y'}],[],1),null);
});
