/* مهامي: أدوات عرض مشتركة بين app.js وpages.js.
   فصلها هنا يزيل الاعتماد الدائري بين الملفين: كلاهما يستورد منها، وهي تستورد من core.js فقط. */
import {esc,ic,ago,S,ui,L,pri,pname,noteText} from './core.js';

/* ترتيب المهام حسب اختيار المستخدم */
export function sortT(a){
  const by=ui.sort;return a.sort((x,y)=>{
    if(by==='due'){const dx=x.due?x.due+(x.time||'99'):'9',dy=y.due?y.due+(y.time||'99'):'9';if(dx!==dy)return dx<dy?-1:1}
    if(by==='pri'&&pri(y)!==pri(x))return pri(y)-pri(x);
    if(by==='new')return(y.createdAt||0)-(x.createdAt||0);
    return(x.order||0)-(y.order||0)});
}

/* أقسام الرئيسية وترتيبها المحفوظ */
export const DASH=[['late','المتأخرة'],['today','مهام اليوم'],['wait','بانتظار الآخرين'],['appt','مواعيد قريبة'],['projects','المشاريع النشطة'],['high','أولوية عالية'],['next','القادمة'],['family','العائلة'],['notes','آخر الملاحظات']];
export const dashCfg=()=>{const c=S.meta.dash||{};const order=(c.order||[]).filter(k=>DASH.some(d=>d[0]===k));for(const[k]of DASH)if(!order.includes(k))order.push(k);return{order,hidden:c.hidden||[]}};

/* بطاقة ملاحظة */
export function noteCard(n){
  const txt=n.kind==='list'?(n.items||[]).slice(0,6).map(i=>(i.d?'☑ ':'☐ ')+i.t).join('\n'):noteText({html:n.html}).trim().slice(0,260);
  const sc=n.scope==='some'?(n.pids||[]).map(pname).filter(Boolean).join('، '):n.scope==='family'?L('family'):n.scope==='personal'?L('personal'):L('company');
  return `<button class="ncard" data-act="opennote" data-id="${esc(n.id)}"><b>${n.pinned?ic('pin'):''}${n.kind==='list'?ic('cart'):''}${esc(n.title||'بلا عنوان')}</b><p>${esc(txt)}</p><div class="meta"><span class="chip">${esc(sc)}</span>${(n.tags||[]).slice(0,3).map(t=>`<span class="tagc">${esc(t)}</span>`).join('')}<span class="chip">${ago(n.updatedAt||n.createdAt)}</span></div></button>`;
}

/* أسئلة الالتباس في الإضافة السريعة: يختار المستخدم بدل التخمين الصامت */
export const askChips=(r,ans)=>(r.ask||[]).map(a=>`<span class="chip pill ask ${a.done?'done':''}" role="group" aria-label="${esc(a.q)}">${a.done?'':`<b>${esc(a.q)}</b>`}${a.opts.map(x=>{const v=JSON.stringify(x.v),on=ans[a.id]===v||(!a.done&&a.def&&JSON.stringify(a.def)===v);return `<button type="button" class="${on?'on':''}" data-ans="${esc(a.id)}" data-v='${esc(v)}' aria-pressed="${on}">${esc(x.t)}</button>`}).join('')}</span>`).join('');
