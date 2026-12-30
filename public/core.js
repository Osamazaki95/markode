import {ICONS} from './icons.js';import {LOGO_EN,LOGO_AR,MARK} from './logo.js';
const mem=(()=>{try{return JSON.parse(localStorage.getItem('markode')||'{}')}catch{return{}}})();
export const S={lang:mem.lang||((navigator.language||'').startsWith('ar')?'ar':'en'),theme:mem.theme||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'),variant:'',quote:mem.quote||{},bill:[0,1],cart:[],d:{},arg:'',me:null,counts:{}};
export const save=()=>{try{localStorage.setItem('markode',JSON.stringify({lang:S.lang,theme:S.theme,quote:S.quote}))}catch{}};
/* iPhone's engine lifts a whole word when it carries a shadda or tanween in this font, so they are left out on screen */
const bare=s=>typeof s==='string'?s.replace(/[\u064B-\u0652]/g,''):s;
export const t=(en,ar)=>S.lang==='ar'?bare(ar):bare(en);                     // t('English','عربي')
export const tt=a=>Array.isArray(a)?t(a[0],a[1]):a;
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const ic=(n,c='')=>`<svg class="ic ${/arrow-(l|r|up-r)|chevron-(l|r)|send|log-out/.test(n)?'flip ':''}${c}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]||''}</svg>`;
export const logo=()=>`<span class="brand" role="img" aria-label="Markode">${S.lang==='ar'?LOGO_AR:LOGO_EN}</span>`;
export const mark=()=>`<span class="brand mk" role="img" aria-label="Markode">${MARK}</span>`;
export const LOGOS={LOGO_EN,LOGO_AR,MARK};
export const num=n=>`<bdi class="num">${typeof n==='number'?n.toLocaleString('en-US'):n}</bdi>`;
export const egp=n=>`<bdi class="num">${n.toLocaleString('en-US')}</bdi> ${t('EGP','ج.م')}`;
export const btn=(label,to,cls='',i='')=>`<a class="btn ${cls}" href="#${to}">${i?ic(i):''}${label}</a>`;
export const tag=(l,c='')=>`<span class="tag ${c}">${l}</span>`;
export const R={};                                                // every screen in the product
export const add=(id,zone,title,render,o={})=>{R[id]={id,zone,title,render,...o}};
/* what forms and buttons do: A.name(values, form) */
export const A={};
/* dates */
const loc=()=>S.lang==='ar'?'ar-EG-u-nu-latn':'en-GB';
export const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Africa/Cairo'});
export const day=d=>d?new Date(d).toLocaleDateString(loc(),{day:'numeric',month:'long',year:String(d).slice(0,4)===today().slice(0,4)?undefined:'numeric',timeZone:String(d).length===10?'UTC':'Africa/Cairo'}):t('Not set','لسه متحددش');
export const clock=d=>num(new Date(d).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',timeZone:'Africa/Cairo'}));
export const ago=d=>{const m=Math.floor((Date.now()-new Date(d))/6e4);return m<1?t('Now','دلوقتي'):m<60?t(`${m} min ago`,`من ${m} دقيقة`):new Date(d).toLocaleDateString('en-CA',{timeZone:'Africa/Cairo'})===today()?clock(d):day(d)};
export const size=n=>num(n>1048576?(n/1048576).toFixed(1)+' MB':Math.max(1,Math.round(n/1024))+' KB');
export const fic=(n='')=>/\.(png|jpe?g|webp|gif|svg)$/i.test(n)?'image':/\.(mp4|mov|webm)$/i.test(n)?'video':'file-text';
export const STAGE=[['Listen','نسمعك'],['Draw','نرسم'],['Build','ننفّذ'],['Test','نختبر'],['Hand over','نسلّم'],['Delivered','اتسلّم']];
export const LINK=t0=>location.origin+location.pathname+'#'+t0;
/* ---- fields and validation ---- */
const M={
  req:()=>t('Fill this in to continue.','املأ الخانة دي عشان نكمّل.'),
  email:()=>t('That email is missing something. Try name@company.com.','الإيميل ناقصه حاجة. جرّب name@company.com.'),
  phone:()=>t('Enter an Egyptian mobile: 11 digits starting with 01.','اكتب رقم موبايل مصري: 11 رقم بيبدأ بـ 01.'),
  pass:()=>t('Use 8 characters or more, with a letter and a number.','استخدم 8 حروف أو أكتر، فيهم حرف ورقم.'),
  same:()=>t('The two passwords don’t match.','كلمتين السر مش زي بعض.'),
  otp:()=>t('The code has 6 digits. Check the message again.','الكود 6 أرقام. راجع الرسالة تاني.'),
  num:()=>t('Enter a whole number above zero.','اكتب رقم صحيح أكبر من صفر.'),
  whole:()=>t('Enter a number, zero or more.','اكتب رقم، صفر أو أكتر.'),
  min:n=>t(`Write at least ${n} characters so we understand the job.`,`اكتب ${n} حرف على الأقل عشان نفهم المطلوب.`),
  chk:()=>t('Tick this box to continue.','علّم على المربع ده عشان نكمّل.'),
  pick:()=>t('Choose one option.','اختار واحد.')};
export const latin=s=>String(s??'').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d));
const OK={email:v=>/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v),phone:v=>/^(\+?20|0)1[0125]\d{8}$/.test(latin(v).replace(/[\s-]/g,'')),pass:v=>v.length>7&&/\d/.test(v)&&/[A-Za-z\u0600-\u06FF]/.test(v),otp:v=>/^\d{6}$/.test(latin(v)),num:v=>/^\d+$/.test(latin(v))&&+latin(v)>0,whole:v=>/^\d+$/.test(latin(v))};
let uid=0;
export function field(id,label,o={}){
  const a=`id="${id}" name="${id}" class="in" ${o.opt?'':'data-req'} data-rule="${o.rule||''}" ${o.min?`data-min="${o.min}"`:''} ${o.ph?`placeholder="${esc(o.ph)}"`:''} aria-describedby="${id}-m" ${o.mode?`inputmode="${o.mode}"`:''} autocomplete="${o.ac||'off'}" ${o.ltr?'dir="ltr" style="text-align:start"':''}`;
  const v=o.val??'';let c;
  if(o.type==='area')c=`<textarea ${a}>${esc(v)}</textarea>`;
  else if(o.type==='select')c=`<select ${a}><option value="">${t('Choose','اختار')}</option>${o.items.map(x=>{const [k,l]=Array.isArray(x)?x:[x,x];return `<option value="${esc(k)}" ${String(k)===String(v)?'selected':''}>${esc(l)}</option>`}).join('')}</select>`;
  else if(o.type==='password')c=`<div class="wrap-in"><input type="password" ${a} value="${esc(v)}"><button type="button" class="icb" data-eye aria-label="${t('Show password','اظهر كلمة السر')}">${ic('eye')}</button></div>`;
  else c=`<input type="${o.type||'text'}" ${a} value="${esc(v)}">`;
  return `<div class="f" data-f="${id}"><label for="${id}">${label}${o.opt?` <span class="opt">(${t('optional','اختياري')})</span>`:''}</label>${c}${o.meter?'<div class="meter" data-v="0"><i></i><i></i><i></i><i></i></div>':''}${o.hint?`<span class="hint">${o.hint}</span>`:''}<span class="msg" id="${id}-m" role="alert">${ic('circle-alert')}<span></span></span></div>`}
export const otp=()=>`<div class="f" data-f="otp"><span class="lab">${t('6-digit code','الكود، 6 أرقام')}</span><div class="otp" data-req data-otp>${[1,2,3,4,5,6].map(i=>`<input class="in" inputmode="numeric" maxlength="1" id="o${i}" aria-label="${t('Digit','رقم')} ${i}" autocomplete="${i===1?'one-time-code':'off'}">`).join('')}</div><span class="msg" role="alert">${ic('circle-alert')}<span></span></span></div>`;
export const picks=(name,label,items,o={})=>`<div class="f" data-f="${name}"><span class="lab">${label}</span><div class="pick ${o.cls||''}" data-req="${o.opt?'':1}" data-pick>${items.map((it,i)=>{const [x,l]=Array.isArray(it)?it:[it,it];return `<label><input type="${o.multi?'checkbox':'radio'}" name="${name}" id="${name}${i}" value="${esc(x)}" ${(S.quote[name]||o.val||'')===x||(Array.isArray(S.quote[name])&&S.quote[name].includes(x))?'checked':''}><span>${l}</span></label>`}).join('')}</div><span class="msg" role="alert">${ic('circle-alert')}<span></span></span></div>`;
export const check=(id,label,o={})=>`<div class="f" data-f="${id}"><label class="chk"><input type="checkbox" id="${id}" name="${id}" ${o.attr||''} ${o.opt?'':'data-req'} ${o.on?'checked':''}><span>${label}</span></label><span class="msg" role="alert">${ic('circle-alert')}<span></span></span></div>`;
export const form=(next,body,o={})=>`<form class="form ${o.cls||''}" data-next="${next}" ${o.act?`data-act="${o.act}"`:''} novalidate autocomplete="on" ${o.toast?`data-toast="${esc(o.toast)}"`:''}>${body}</form>`;
export const submit=(l,c='wide')=>`<button class="btn ${c}" type="submit">${l}</button>`;
function mark1(f,m){f.classList.toggle('err',!!m);f.classList.toggle('ok',!m);const s=f.querySelector('.msg span');if(s)s.textContent=m||'';f.querySelectorAll('.in,input').forEach(i=>i.setAttribute('aria-invalid',!!m))}
export function check1(f){
  const o=f.querySelector('[data-otp]');if(o){const v=[...o.children].map(i=>i.value).join('');mark1(f,OK.otp(v)?'':M.otp());return OK.otp(v)}
  const p=f.querySelector('[data-pick]');if(p){const ok=p.dataset.req!=='1'||p.querySelector(':checked');mark1(f,ok?'':M.pick());return!!ok}
  const c=f.querySelector('input[type=checkbox]');if(c){const ok=!c.hasAttribute('data-req')||c.checked;mark1(f,ok?'':M.chk());return ok}
  const i=f.querySelector('.in');if(!i)return true;const v=i.value.trim(),r=i.dataset.rule;let m='';
  if(!v){if(i.hasAttribute('data-req'))m=M.req()}else if(r==='same'){if(v!==f.closest('form').querySelector('[data-rule=pass]').value)m=M.same()}else if(OK[r]&&!OK[r](v))m=M[r]();else if(i.dataset.min&&v.length<+i.dataset.min)m=M.min(i.dataset.min);
  mark1(f,m);return!m}
export const validate=fm=>{const bad=[...fm.querySelectorAll('[data-f]')].filter(f=>!check1(f));bad[0]?.querySelector('input,select,textarea')?.focus({preventScroll:false});return!bad.length};
export function toast(m,i='circle-check'){document.querySelector('.toast')?.remove();const d=document.createElement('div');d.className='toast';d.setAttribute('role','status');d.innerHTML=ic(i)+`<span>${m}</span>`;document.body.append(d);setTimeout(()=>d.remove(),3200)}
export function dialog(html){const d=document.createElement('dialog');d.innerHTML=`<div class="dlg">${html}</div>`;document.body.append(d);d.addEventListener('close',()=>d.remove());d.addEventListener('click',e=>{if(e.target===d||e.target.closest('[data-close],a[href]'))d.close()});d.showModal();return d}
/* one-line drawings for empty, error and success states */
const ART={empty:'M8 78h26c10 0 10-46 22-46s10 46 22 46h54',error:'M10 72c18 0 18-44 36-44s18 44 36 44c12 0 16-14 22-28',offline:'M10 70h34m20 0h30M44 70c0-26 8-40 20-40',done:'M22 56l28 28 62-62',lock:'M34 94V54h72v40H34m14-40V38c0-30 44-30 44 0v16',box:'M14 40l56-24 56 24v46L70 110 14 86V40l56 24v46'};
export const state=(art,h,p,a='')=>`<div class="state"><svg class="art" viewBox="0 0 140 120" fill="none" stroke="var(--ink)" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ART[art]}"/><circle cx="${{empty:134,error:112,offline:112,done:122,lock:70,box:126}[art]}" cy="${{empty:78,error:22,offline:70,done:92,lock:74,box:16}[art]}" r="${art==='empty'?6:8}" fill="var(--dot)" stroke="none"/></svg><h3>${h}</h3><p>${p}</p>${a}</div>`;
export const offline=to=>state('offline',t('No connection','مفيش إنترنت'),t('Reconnect and try again.','اتصل بالنت وجرّب تاني.'),`<button class="btn sm" data-again>${t('Try again','جرّب تاني')}</button>`);
export const fail=to=>state('error',t('This didn’t load','الصفحة ما حمّلتش'),t('Something went wrong on our side. Try again, or message us if it keeps happening.','حصلت مشكلة عندنا. جرّب تاني، ولو اتكررت ابعتلنا.'),`<button class="btn sm" data-again>${t('Try again','جرّب تاني')}</button>`);
export const skel=(n=4,h=84)=>`<div class="skl" role="status" aria-busy="true" aria-label="${t('Loading','بيحمّل')}">${Array.from({length:n},()=>`<div class="sk" style="height:${h}px;margin-bottom:12px"></div>`).join('')}</div>`;
