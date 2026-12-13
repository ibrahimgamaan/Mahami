/* مهامي: مكونات الواجهة المشتركة */
import {$,esc,ic,S,L,ui,isEach,isMulti,pidsOf,doneIn,statusIn,dueLabel,scopeChip,repText,person,pri,PRI,PRI_C,isLate} from './core.js';

export const UI={openDetail:()=>{},openNote:()=>{},render:()=>{},sel:null};
export const isPhone=()=>matchMedia('(max-width:900px)').matches;

/* ---------- إشعار قصير ---------- */
let toastT;
export function toast(x,undoFn,openFn){
  clearTimeout(toastT);document.querySelector('.toast')?.remove();
  const d=document.createElement('div');d.className='toast';d.setAttribute('role','status');
  d.innerHTML=`<span>${esc(x)}</span><span class="tacts">${openFn?'<button data-o>فتح</button>':''}${undoFn?'<button data-u>تراجع</button>':''}</span>`;
  d.querySelector('[data-u]')?.addEventListener('click',()=>{undoFn();d.remove()});
  d.querySelector('[data-o]')?.addEventListener('click',()=>{openFn();d.remove()});
  document.body.appendChild(d);toastT=setTimeout(()=>d.remove(),5500);
}

/* ---------- نافذة: على الجوال تظهر كلوحة من الأسفل ---------- */
export function modal({title,body,foot,wide,onClose}){
  const m=document.createElement('div');m.className='modal';
  m.innerHTML=`<div class="mbox${wide?' wide':''}" role="dialog" aria-modal="true" aria-label="${esc(title||'')}"><div class="mh"><h3>${esc(title||'')}</h3><button class="icb" data-mx aria-label="إغلاق">${ic('x')}</button></div><div class="mb-body">${body||''}</div>${foot?`<div class="mf">${foot}</div>`:''}</div>`;
  /* الوصول: التركيز داخل النافذة، Tab لا يخرج منها، ويعود التركيز لما كان عليه عند الإغلاق */
  const prev=document.activeElement;
  const close=()=>{m.remove();onClose&&onClose();if(prev&&prev.isConnected&&!isPhone())prev.focus?.()};m.close=close;
  m.addEventListener('click',e=>{if(e.target===m||e.target.closest('[data-mx]'))close()});
  m.addEventListener('keydown',e=>{if(e.key!=='Tab')return;const f=[...m.querySelectorAll('button,input,select,textarea,a[href],[tabindex="0"]')].filter(x=>!x.disabled&&x.offsetParent);if(!f.length)return;
    const a=f[0],z=f[f.length-1];if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus()}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus()}});
  document.body.appendChild(m);
  setTimeout(()=>{const f=m.querySelector('[autofocus],.mb-body input:not([type=checkbox]):not([type=color]),.mb-body textarea');if(f&&!isPhone())f.focus();else{const b=m.querySelector('.mbox');b.tabIndex=-1;b.focus({preventScroll:true})}},40);
  return m;
}
export function confirmBox(title,text,yes,fn,danger=true){
  const m=modal({title,body:`<p style="margin:0">${esc(text)}</p>`,foot:`<button class="btn ${danger?'pri':'pri'}" data-y>${esc(yes)}</button><button class="btn" data-n>إلغاء</button>`});
  m.querySelector('[data-y]').onclick=()=>{m.close();fn()};m.querySelector('[data-n]').onclick=()=>m.close();
}
export function promptBox(title,label,value,fn,{type='text',ph=''}={}){
  const m=modal({title,body:`<label class="fld" style="margin:0"><span class="lb">${esc(label)}</span><input class="inp" type="${type}" id="pbIn" value="${esc(value||'')}" placeholder="${esc(ph)}"></label>`,foot:`<button class="btn pri" data-y>حفظ</button><button class="btn" data-n>إلغاء</button>`});
  const i=m.querySelector('#pbIn');const go=()=>{m.close();fn(i.value.trim())};
  m.querySelector('[data-y]').onclick=go;m.querySelector('[data-n]').onclick=()=>m.close();i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();go()}};
}

/* ---------- قائمة منبثقة؛ على الجوال لوحة سفلية ---------- */
export function popMenu(anchor,html,onPick){
  closeMenu();
  const m=document.createElement('div');m.className='menu'+(isPhone()?' sheet':'');m.setAttribute('role','menu');m.innerHTML=html;
  const scrim=document.createElement('div');scrim.className='modal';scrim.style.background=isPhone()?'rgba(5,18,32,.35)':'transparent';scrim.dataset.menuScrim='1';
  document.body.append(scrim,m);
  if(!isPhone()){
    const r=anchor.getBoundingClientRect(),mw=m.offsetWidth,mh=m.offsetHeight;
    let left=r.left+r.width-mw;if(left<8)left=Math.min(r.left,innerWidth-mw-8);
    let top=r.bottom+4;if(top+mh>innerHeight-8)top=Math.max(8,r.top-mh-4);
    m.style.left=Math.max(8,left)+'px';m.style.top=top+'px';
  }
  scrim.onclick=closeMenu;
  m.addEventListener('click',e=>{const b=e.target.closest('[data-m]');if(!b)return;closeMenu();onPick(b.dataset.m,b)});
  m.addEventListener('change',e=>{if(e.target.dataset.mdate!=null){closeMenu();onPick('date:'+e.target.value)}});
  /* الوصول: عناصر القائمة menuitem، والأسهم تتنقل بينها، والتركيز يعود للزر الذي فتحها */
  menuAnchor=anchor;m.querySelectorAll('button').forEach(b=>b.setAttribute('role','menuitem'));
  m.addEventListener('keydown',e=>{if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;e.preventDefault();const bs=[...m.querySelectorAll('button')];let i=bs.indexOf(document.activeElement);
    i=e.key==='Home'?0:e.key==='End'?bs.length-1:(i+(e.key==='ArrowDown'?1:-1)+bs.length)%bs.length;bs[i]?.focus()});
  setTimeout(()=>m.querySelector('button')?.focus(),20);
  return m;
}
let menuAnchor=null;
export function closeMenu(){const had=document.querySelector('.menu');had?.remove();document.querySelector('[data-menu-scrim]')?.remove();
  if(had&&menuAnchor?.isConnected&&!isPhone())menuAnchor.focus?.();menuAnchor=null}

/* ---------- صف المهمة ---------- */
export function ringSvg(d,n){const r=9,c=2*Math.PI*r,f=n?d/n:0;return `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="${r}" fill="none" stroke="var(--line2)" stroke-width="2.4"/><circle cx="12" cy="12" r="${r}" fill="none" stroke="var(--ok)" stroke-width="2.4" stroke-dasharray="${c*f} ${c}" transform="rotate(-90 12 12)" stroke-linecap="round"/><text x="12" y="15.5" text-anchor="middle" font-size="9" fill="var(--mut)" font-family="inherit">${d}</text></svg>`}
export function rowHtml(t,pid,o={}){
  const card=o.card;const done=doneIn(t,pid),each=isEach(t),ps=pidsOf(t),p=pri(t),st=statusIn(t,pid);
  const chips=[];
  if(!o.noScope&&!(pid&&!isMulti(t)))chips.push(scopeChip(t));
  if(each&&!pid){const d=ps.filter(x=>t.doneP?.[x]).length;chips.push(`<span class="chip sc-gen">${d}/${ps.length} مشاريع</span>`)}
  else if(isMulti(t)&&pid)chips.push(`<span class="chip sc-gen">${ic('stack')}${t.scope==='all'?'عامة':'مشتركة'}</span>`);
  const dl=dueLabel(t);if(dl)chips.push(`<span class="chip ${done?'':dl.c}">${ic(t.type==='appt'?'clock':'cal')}${esc(dl.x)}</span>`);
  if(p>=3)chips.push(`<span class="chip p${p}">${ic('flag')}${esc(PRI(p))}</span>`);
  if(st!=='new'&&st!=='done'&&!(card&&o.boardSt))chips.push(`<span class="chip st-${st}">${ic(st==='doing'?'clock':st==='waiting'?'wait':st==='postponed'?'snooze':'x')}${esc(L(st))}${st==='waiting'&&t.waitFor?': '+esc(t.waitFor):''}</span>`);
  else if(card&&st==='waiting'&&t.waitFor)chips.push(`<span class="chip st-waiting">${ic('wait')}${esc(t.waitFor)}</span>`);
  if(t.owner&&person(t.owner))chips.push(`<span class="chip">${ic('user')}${esc(person(t.owner).name)}</span>`);
  if(t.rep)chips.push(`<span class="chip" title="${esc(repText(t))}">${ic('rep')}${card?'':esc(repText(t))}</span>`);
  if(t.appr?.length){const it=t.appr.filter(a=>person(a.id));if(it.length){const ok=it.filter(a=>a.ok).length;chips.push(`<span class="chip appr ${ok===it.length?'ok':''}">${ic('users')}اعتماد ${ok}/${it.length}</span>`)}}
  if(t.steps?.length)chips.push(`<span class="chip">${ic('check')}${t.steps.filter(s=>s.d).length}/${t.steps.length}</span>`);
  if(t.rem?.length&&!done)chips.push(`<span class="chip" title="تذكير">${ic('bell')}</span>`);
  const sel=UI.sel;
  const box=sel?`<label class="selbox"><input type="checkbox" data-act="selrow" ${sel.has(t.id)?'checked':''} aria-label="تحديد"></label>`
    :each&&!pid?`<button class="ring" data-act="open" aria-label="أُنجزت في ${ps.filter(x=>t.doneP?.[x]).length} من ${ps.length} مشاريع">${ringSvg(ps.filter(x=>t.doneP?.[x]).length,ps.length)}</button>`
    :`<button class="chk" data-act="toggle" aria-label="${done?'إلغاء الإنجاز':'إنجاز'}" style="--pc:${p>=2?PRI_C[p]:'var(--line2)'}"><span>${ic('check')}</span></button>`;
  return `<div class="${card?'card':'row'}${done?' done':''}${st==='cancelled'?' cx':''}${sel?.has(t.id)?' sel':''}" data-id="${esc(t.id)}" data-pid="${esc(pid||'')}">
${o.nodrag?'':`<button class="grip" data-grip aria-label="اسحب لإعادة الترتيب" tabindex="-1">${ic('grip')}</button>`}${box}
<div class="rbody" data-act="${sel?'selrow':'open'}"><div class="rt">${esc(t.title)}</div>${chips.length?`<div class="meta">${chips.join('')}</div>`:''}</div>
${sel?'':`<button class="rmore" data-act="rowmenu" aria-label="إجراءات سريعة">${ic('more')}</button>`}</div>`;
}

/* ---------- تنقية نص الملاحظات المنسق ---------- */
const OK_TAGS=new Set(['P','DIV','BR','B','STRONG','I','EM','U','H2','H3','UL','OL','LI','A','SPAN','BLOCKQUOTE','S']);
export function sanitize(html){
  const t=document.createElement('template');t.innerHTML=String(html||'');
  const walk=n=>{for(const c of [...n.childNodes]){
    if(c.nodeType===3)continue;
    if(c.nodeType!==1||!OK_TAGS.has(c.tagName)){if(c.nodeType===1&&!['SCRIPT','STYLE','IFRAME','OBJECT','EMBED'].includes(c.tagName)){walk(c);c.replaceWith(...c.childNodes)}else c.remove();continue}
    for(const a of [...c.attributes]){const k=a.name;
      if(c.tagName==='A'&&k==='href'&&/^(https?:|mailto:|tel:)/i.test(a.value.trim()))continue;
      if((c.tagName==='UL'||c.tagName==='LI')&&k==='class'&&/^(cl|ck)$/.test(a.value))continue;
      c.removeAttribute(k)}
    if(c.tagName==='A'){c.setAttribute('target','_blank');c.setAttribute('rel','noopener noreferrer')}
    walk(c)}};
  walk(t.content);return t.innerHTML;
}
export const linkify=s=>esc(s).replace(/(https?:\/\/[^\s<]+)/g,'<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>');
