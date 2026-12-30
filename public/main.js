import {S,R,A,t,ic,save,validate,check1,toast,dialog,egp,latin,field,form} from './core.js';
import {paper,hours,PROJ} from './site.js';import {bub} from './app.js';import {qline} from './admin.js';import {cart,items,total,SHOT} from './pos.js';
import {get,post,why,MAX} from './api.js';
import {createStage} from './scene.js';
const $=(q,r=document)=>r.querySelector(q),$$=(q,r=document)=>[...r.querySelectorAll(q)],view=$('#view'),root=document.documentElement,veil=$('.veil');
const stage=createStage($('#stage'));let cur='',first=true,poses=[],ro;
export const parse=()=>{const h=location.hash.slice(1)||'home',[id,...a]=h.split('/');return R[id]?[id,decodeURIComponent(a.join('/'))]:['404','']};
const MENU=[['app-home',['Home','الرئيسية']],['projects',['Projects','المشاريع']],['new-1',['New request','طلب جديد']],['chats',['Messages','الرسايل']],['book-app',['Book a call','احجز مكالمة']],['invoices',['Invoices','الفواتير']],['notifications',['Notifications','الإشعارات']],['app-settings',['Settings','الإعدادات']],['support',['Help','مساعدة']]];
function side(id){return [`<aside class="side a"><h2>${t('The client app','أبلكيشن العميل')}</h2><p class="muted">${t('Follow your project, approve designs, see invoices and talk to the team. It works the same on your phone.','تابع مشروعك، اعتمد التصميمات، شوف الفواتير، وكلّم الفريق. وبيشتغل بنفس الشكل على موبايلك.')}</p><div class="row"><a class="btn sm" href="#home">${t('Back to website','ارجع للموقع')}</a><button class="lang" data-lang>${t('ع','EN')}</button><button class="icb" data-theme-btn aria-label="${t('Switch light or dark','غيّر بين الفاتح والغامق')}">${ic(S.theme==='dark'?'sun':'moon')}</button></div></aside>`,S.me&&!S.me.team?`<nav class="side b" aria-label="${t('App sections','أقسام الأبلكيشن')}">${MENU.map(([h,l])=>`<a class="sl" href="#${h}" ${h===id?'aria-current="page"':''}>${t(...l)}</a>`).join('')}</nav>`:'<div class="side b" style="visibility:hidden"></div>']}
function draw(){
  const id=S.id,r=R[id];cur=id;root.lang=S.lang;root.dir=S.lang==='ar'?'rtl':'ltr';root.dataset.theme=S.theme;document.body.dataset.zone=r.zone;document.body.style.overflow='';
  $('meta[name=theme-color]').content=S.theme==='dark'?'#0A1B2C':'#EDF3E6';document.title=t(...r.title)+' · Markode';
  const h=r.render(S.d);if(r.zone==='app'){const [a,b]=side(id);view.innerHTML=`<div class="stagew">${a}${h}${b}</div>`}else view.innerHTML=h;
  mount(id)}
/* load the data first, then draw: every screen has a real loading, error and offline state */
const STATE={offline:'offline',gone:'gone',role:'role'};
let turn=0;
export async function go(quiet){
  const my=++turn,[id,arg]=parse(),r=R[id],hash=location.hash.slice(1)||'home',same=quiet===true||id===cur&&R[cur]?.zone!=='site';
  const calm=first||same||root.classList.contains('still')||matchMedia('(prefers-reduced-motion:reduce)').matches;first=false;
  let data={},variant='',ready=!r.load;S.arg=arg;S.hash=hash;
  const put=()=>{if(my!==turn)return;S.id=id;S.d=data;S.variant=ready?variant:'loading';if(S.link&&S.link.for!==hash)S.link=null;const typed=quiet===true?$$('form:not(.sent) .in',view).filter(i=>i.id&&i.value).map(i=>[i.id,i.value]):[];draw();typed.forEach(([k,v])=>{const i=document.getElementById(k);if(i&&!i.value)i.value=v});if(!quiet||quiet!==true)scrollTo({top:0,behavior:'instant'});if(!same)$('#main')?.focus({preventScroll:true})};
  const job=r.load&&Promise.resolve().then(()=>r.load(arg)).then(d=>{data=d||{};if(data.to)variant='to'}).catch(e=>{
    if(!e.code)console.error(e);
    variant=e.code==='login'?'login':e.code==='pin'?'pin':e.code==='shift'?'shift':e.code==='is-team'?'is-team':e.code==='team'?'team':STATE[e.code]||'error'}).then(()=>{ready=true});
  const move={to:()=>data.to,login:()=>{S.me=null;S.want=hash;return r.zone==='admin'?'admin-login':'login'},pin:()=>'pos-pin',shift:()=>'shift-open','is-team':()=>'overview',team:()=>'admin-login'};
  const done=()=>{if(my!==turn)return;if(move[variant]){const to=move[variant]();location.replace('#'+to);return}put()};
  if(!calm){veil.classList.remove('on');void veil.offsetWidth;veil.classList.add('on');await new Promise(k=>setTimeout(k,300));if(ready)return done();put()}
  else if(ready)return done();
  else if(!same){const w=setTimeout(()=>{if(!ready)put()},250);await job;clearTimeout(w);return done()}
  await job;done()}
export const nav=to=>{if(to===(location.hash.slice(1)||'home'))return go();location.hash=to};
let poll;function mount(id){clearInterval(poll);
  $$('dialog,.toast').forEach(d=>d.remove());ro?.disconnect();ro=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in-v');ro.unobserve(e.target)}}),{threshold:.12,rootMargin:'0px 0px -6% 0px'});$$('.rv').forEach(e=>ro.observe(e));
  $$('[data-shot]').forEach(e=>{const k=[S.variant,S.d,S.counts];S.variant='';S.d=SHOT;S.counts={held:1};const w=1280,html=R[e.dataset.shot].render().replace(/ (id|for|name)="/g,' data-x-$1="').replace(/ href="[^"]*"/g,'').replace(/<main/g,'<div').replace(/<\/main/g,'</div').replace(/<h1/g,'<h2 class="h1x"').replace(/<\/h1/g,'</h2');[S.variant,S.d,S.counts]=k;e.innerHTML=`<div class="mini" inert aria-hidden="true" style="width:${w}px">${html}</div>`;const f=()=>{const s=e.clientWidth/w;e.firstChild.style.transform=`scale(${s})`;e.style.height=Math.round(Math.min(e.firstChild.offsetHeight||w*.62,w*.62)*s)+'px'};f();new ResizeObserver(f).observe(e)});
  poses=$$('[data-pose]:not(canvas)').filter(e=>e.dataset.pose);if(stage){stage.run=R[id].zone==='site';stage.theme(S.theme==='dark');pose()}
  gal(id);
  $$('canvas.ob3d').forEach(c=>{const g=createStage(c);if(g){g.theme(S.theme==='dark');mini(g,c)}});
  const log=$('#log');if(log){const end=()=>{const b=R[id].zone==='app'?$('.con'):log;b.scrollTop=b.scrollHeight};end();const ch=R[id].chat?.();if(ch)poll=setInterval(()=>{if(!document.hidden)fresh(ch,end)},8000)}
  if(id==='checkout')payway();
  if(id==='splash'&&!root.classList.contains('still'))setTimeout(()=>{if(parse()[0]==='splash')location.hash='app-lang'},2400)}
async function fresh(ch,end){const log=$('#log');if(!log)return;const last=$$('[data-m]',log).at(-1)?.dataset.m||0;try{const d=await get(ch+'?after='+last);if(!log.isConnected)return;const l=d.messages.filter(m=>!$(`[data-m="${m.id}"]`,log));if(l.length){$('.day',log)?.remove();log.insertAdjacentHTML('beforeend',l.map(m=>bub(m,R[cur].zone==='admin')).join(''));end()}}catch{}}
const scrollEnd=()=>{const l=$('#log'),b=R[cur].zone==='app'?$('.con'):l;b.scrollTop=b.scrollHeight};
function mini(g,c){g.target({a:c.dataset.pose,b:c.dataset.pose,t:0,x:0,y:0,s:1.04,ry:-.3});if(root.classList.contains('still')){g.still(true);return}const m=()=>{if(!c.isConnected)return;g.frame(performance.now());requestAnimationFrame(m)};m()}
/* the project scenes load only on pages that show them */
let halls=null,galOn=0;
function gal(id){halls=null;const l=$$('canvas[data-gal]'),my=++galOn;if(!l.length)return;const rtl=S.lang==='ar'?-1:1,flat=()=>root.classList.add('no3d');
  import('./gallery.js').then(g=>{if(my!==galOn)return;const v=g.mount(l.map(c=>({c,dir:(+c.dataset.dir||1)*rtl,big:'big'in c.dataset,...(c.dataset.gal==='hall'?{names:Object.keys(PROJ)}:{name:c.dataset.gal})})),{dark:S.theme==='dark',still:root.classList.contains('still')||matchMedia('(prefers-reduced-motion:reduce)').matches});halls={g,v:v.find(x=>x.names)};walk()}).catch(e=>{console.warn(e);flat()})}
function walk(){const h=$('[data-hall]');halls?.g.wake();if(!h)return;const b=h.getBoundingClientRect(),n=$$('[data-hp]',h).length-1,q=Math.min(1,Math.max(0,-b.top/(b.height-innerHeight)))*n,i=Math.floor(q),f=q-i,e=f<.26?0:f>.74?1:(f-.26)/.48,p=Math.min(n,i+e*e*(3-2*e)),on=Math.round(p);if(halls?.v)halls.v.to=p;$$('[data-hp]',h).forEach((x,j)=>x.classList.toggle('on',j===on));$$('[data-hgo]',h).forEach((x,j)=>j===on?x.setAttribute('aria-current','true'):x.removeAttribute('aria-current'))}
addEventListener('scroll',walk,{passive:true});addEventListener('resize',walk);
/* the line follows the scroll */
export function pose(){
  if(!stage||!poses.length)return;const vh=innerHeight,c=scrollY+vh*.5,m=innerWidth<960,dir=S.lang==='ar'?-1:1;
  const P=poses.map(e=>{const b=e.getBoundingClientRect();return{k:e.dataset.pose,y:b.top+scrollY+b.height/2,end:!!e.querySelector('.half.end'),hero:e.classList.contains('hero'),cta:e.classList.contains('cta'),top:e.classList.contains('page-top'),half:!!e.querySelector('.half'),glass:e.dataset.pose!=='wave'&&!!e.querySelector('.panel,.glass')||e.classList.contains('prose'),duo:e.classList.contains('duo')}});
  let i=0;while(i<P.length-1&&P[i+1].y<c)i++;const A=P[i],B=P[Math.min(i+1,P.length-1)],d=B.y-A.y||1;let q=Math.min(1,Math.max(0,(c-A.y)/d));q=q<.3?0:q>.7?1:(q-.3)/.4;q=q*q*(3-2*q);
  const bare=m&&/^(contact|book|quote-\d|privacy|terms|offer)$/.test(cur);const at=p=>{const free=p.half||p.hero||p.cta||p.top;if(!free&&!p.glass){if(m||!p.duo&&!/wave|coil/.test(p.k))return{x:m?0:.5*dir,y:m?.3:0,s:.0001};if(p.duo)return{x:-.52*dir,y:-.46,s:.4}}return bare?{x:0,y:.3,s:.0001}:m?{x:0,y:p.cta?-.45:p.top?.34:p.hero?.36:.4,s:p.hero?.52:.46}:p.k==='wave'&&p.top?{x:.7*dir,y:.12,s:.5}:p.k==='wave'&&!p.top?{x:.62*dir,y:.62,s:.42}:p.k==='coil'&&!p.top?{x:.66*dir,y:.5,s:.42}:{x:(p.end?-.46:p.hero?.54:p.top?.6:.5)*dir,y:p.cta?-.42:p.top?.1:p.hero?.1:0,s:p.hero?.94:p.cta?.72:p.top?.7:.92}};const a=at(A),b=at(B),l=(u,w)=>u+(w-u)*q;
  /* the projects carry their own line, so this one steps aside */
  let cover=0;for(const e of $$('.hall,.wk,.show')){const r=e.getBoundingClientRect();cover+=Math.max(0,Math.min(vh,r.bottom)-Math.max(0,r.top))/vh}const room=Math.max(.0001,1-cover*2.6);
  stage.target({a:A.k,b:B.k,t:q,x:l(a.x,b.x),y:l(a.y,b.y),s:l(a.s,b.s)*Math.min(1,innerWidth/1180+.25)*room,ry:-.35*dir+Math.sin(scrollY/900)*.5})}
const way=()=>$('[name=pay]:checked')?.value||'cash';
const short=()=>{const w=way(),T=total();if(w==='card'||w==='wallet')return true;const g=+latin($('#got').value||'0'),d=g-T,f=$('[data-f=got]');let m='';if(w==='split'){$('#chg').innerHTML=egp(Math.max(0,T-g));if(g>=T)m=t('The cash part must be less than the total.','جزء الكاش لازم يكون أقل من الإجمالي.')}else{$('#chg').innerHTML=egp(Math.max(0,d));if(g&&d<0)m=t(`Still ${-d} EGP to collect.`,`لسه فاضل ${-d} جنيه.`)}if(m){f.classList.add('err');$('.msg span',f).textContent=m}return !m};
function payway(){const w=way(),n=w==='card'||w==='wallet',b=$('#cashbox');b.hidden=n;$('#got').toggleAttribute('data-req',!n);if(n)$('#got').value='';$('#chl').textContent=w==='split'?t('Left for card or wallet','الباقي على الكارت أو المحفظة'):t('Change','الباقي');$('#chg').innerHTML=egp(w==='split'?total():0);$('[data-f=got]').classList.remove('err')}
const recart=()=>{const c=$('#cart');if(c){const s=$('ul',c)?.scrollTop;c.innerHTML=cart();$('ul',c).scrollTop=s||0}};
/* title, text, button, action, danger, extra fields */
const DL={
 approve:()=>[t('Approve this?','تعتمد؟'),t('We start building right away. Later changes may move the hand-over date.','هنبدأ التنفيذ على طول. أي تعديل بعد كده ممكن يأجّل التسليم.'),t('Approve','اعتمد'),'approve'],
 logout:()=>[t('Log out?','تخرج؟'),t('You’ll need your password to come back.','هتحتاج كلمة السر عشان ترجع.'),t('Log out','اخرج'),'logout'],
 delete:()=>[t('Delete your account?','تمسح حسابك؟'),t('Projects, files and messages go with it. This can’t be undone.','المشاريع والملفات والرسايل هتتمسح معاه ومش هترجع.'),t('Delete account','امسح الحساب'),'delete',1,field('d-pass',t('Your password','كلمة السر'),{type:'password',ac:'current-password'})],
 decline:()=>[t('Decline this request?','تعتذر عن الطلب؟'),t('Clients with an account are told in the app. Call the others yourself.','العميل اللي ليه حساب هيعرف من الأبلكيشن. غيره كلّمه بنفسك.'),t('Decline','اعتذر'),'rstat:declined',1],
 uncall:()=>[t('Cancel this call?','تلغي المكالمة؟'),t('The time opens again for booking.','الميعاد هيرجع متاح للحجز.'),t('Cancel the call','الغي المكالمة'),'uncall',1],
 member:()=>[t('Remove this member?','تشيل العضو ده؟'),t('They’re logged out and can’t open the dashboard.','هيخرج ومش هيقدر يفتح اللوحة.'),t('Remove','شيله'),'member',1],
 item:()=>[t('Delete this item?','تمسح الصنف ده؟'),t('Old receipts keep it. It won’t appear in the sales screen.','هيفضل في الفواتير القديمة، ومش هيظهر في البيع.'),t('Delete item','امسح الصنف'),'item',1]};
export const openDialog=k=>{const [h,p,a,act,bad,extra]=DL[k](),B=x=>`<div class="row" style="margin-top:6px">${x}<button type="button" class="btn plain" data-close>${t('Cancel','إلغاء')}</button></div>`;return dialog(`<h3>${h}</h3><p class="muted">${p}</p>${extra?form('',extra+B(`<button class="btn ${bad?'danger':''}" type="submit">${a}</button>`),{act}):B(`<button class="btn ${bad?'danger':''}" data-do="${act}">${a}</button>`)}`)};
/* run something on the server, once, and say what happened */
async function run(act,args,el,say){
  if(el?.classList.contains('busy'))return;el?.classList.add('busy');el?.closest('form')?.classList.add('sent');
  try{const to=await A[act](...args);if(to===false)return;$('dialog')?.close();if(to)nav(to);else await go(true);if(say)setTimeout(()=>toast(say),to?450:0)}
  catch(e){if(!e.code)console.error(e);if(e.code==='login'||e.code==='pin'){$('dialog')?.close();go();return}const f=el?.closest('form');f?show(f,e):toast(why(e),'circle-alert')}
  finally{el?.classList.remove('busy');el?.closest('form')?.classList.remove('sent')}}
const AT={taken:'[data-rule=email]',email:'[data-rule=email]',phone:'[data-rule=phone]',code:'[data-otp]',old:'[id$=old],[id=d-pass]','pass-needed':'#p-pass',receipt:'#rn','code-taken':'#ib'};
function show(f,e){const x=AT[e.code]&&$(AT[e.code],f)?.closest('.f');if(x){x.classList.add('err');$('.msg span',x).textContent=why(e);$('.in',x)?.focus();return}
  let n=$('.note.api',f);if(!n){n=document.createElement('div');n.className='note bad api';n.setAttribute('role','alert');f.querySelector('[type=submit]').before(n)}n.innerHTML=ic('circle-alert')+'<span></span>';$('span',n).textContent=why(e);n.scrollIntoView({block:'nearest'})}
const values=f=>{const v={};for(const i of f.elements){if(!i.name)continue;if(i.type==='file'){if(i.files[0])v[i.name]=i.files[0]}else if(i.type==='radio'){if(i.checked)v[i.name]=i.value}else if(i.type==='checkbox'){if(i.closest('[data-pick]')){(v[i.name]||=[]);if(i.checked)v[i.name].push(i.value)}else v[i.name]=i.checked}else v[i.name]=i.dataset.rule==='num'||i.dataset.rule==='whole'?latin(i.value.trim()):i.type==='password'?i.value:i.value.trim()}const o=$('[data-otp]',f);if(o)v.otp=latin([...o.children].map(i=>i.value).join(''));return v};
let pin='';
async function enter(p,d){try{const r=await post('/pos/pin',{pin:p});location.hash=r.shift?'pos-sell':'shift-open'}catch(e){d.classList.add('bad');[...d.children].forEach(x=>x.classList.remove('on'));$('#pmsg').textContent=e.code==='pin-wrong'?t('Wrong code. Try again.','الكود غلط. جرّب تاني.'):why(e)}}
document.addEventListener('click',e=>{const q=s=>e.target.closest(s);let b;
  if(b=q('[data-lang]')){S.lang=S.lang==='ar'?'en':'ar';save();const y=scrollY/Math.max(1,root.scrollHeight-innerHeight);draw();scrollTo(0,y*(root.scrollHeight-innerHeight))}
  else if(b=q('[data-setlang]')){S.lang=b.dataset.setlang;save();location.hash=b.dataset.to}
  else if(q('[data-theme-btn]')){S.theme=S.theme==='dark'?'light':'dark';save();root.dataset.theme=S.theme;stage?.theme(S.theme==='dark');$$('[data-theme-btn]').forEach(x=>x.innerHTML=ic(S.theme==='dark'?'sun':'moon'))}
  else if(q('[data-menu]')){const s=$('#sheet'),o=!s.classList.contains('open');s.classList.toggle('open',o);s.inert=!o;$('.burger').setAttribute('aria-expanded',o);document.body.style.overflow=o?'hidden':'';if(o)$('.icb',s).focus();else $('.burger').focus()}
  else if(b=q('[data-bill]')){const i=+b.dataset.bill,k=S.bill.indexOf(i);k<0?S.bill.push(i):S.bill.splice(k,1);b.setAttribute('aria-pressed',k<0);$('#paper').innerHTML=paper()}
  else if(b=q('[data-hgo]')){const h=$('[data-hall]'),n=$$('[data-hgo]',h).length-1;scrollTo({top:h.getBoundingClientRect().top+scrollY+(h.offsetHeight-innerHeight)*b.dataset.hgo/n,behavior:root.classList.contains('still')?'instant':'smooth'})}
  else if(b=q('[data-eye]')){const i=b.previousElementSibling,s=i.type==='password';i.type=s?'text':'password';b.innerHTML=ic(s?'eye-off':'eye');b.setAttribute('aria-label',s?t('Hide password','اخفي كلمة السر'):t('Show password','اظهر كلمة السر'))}
  else if(b=q('[data-dialog]')){S.x=b.dataset.x;openDialog(b.dataset.dialog)}
  else if(b=q('[data-do]')){const [a,...x]=b.dataset.do.split(':');run(a,x,b)}
  else if(q('[data-again]'))go();
  else if(q('[data-back]'))history.back();
  else if(q('[data-print]'))print();
  else if(b=q('[data-copy]'))navigator.clipboard.writeText(b.dataset.copy).then(()=>toast(t('Link copied','اللينك اتنسخ')),()=>{const i=b.previousElementSibling;i.focus();i.select()});
  else if(q('[data-line-add]')){const l=$('#lines');l.insertAdjacentHTML('beforeend',qline(l.children.length));l.lastElementChild.querySelector('.in').focus()}
  else if(b=q('button[data-toast]'))toast(b.dataset.toast);
  else if(b=q('[data-go]'))location.hash=b.dataset.go;
  else if(b=q('[data-add]')){const i=+b.dataset.add,l=S.cart.find(c=>c[0]===i);if(l){if(l[1]>=S.d.items.find(x=>x.id===i).qty)toast(t('That’s all we have in stock','دي كل الكمية الموجودة'),'circle-alert');else l[1]++}else S.cart.push([i,1]);recart()}
  else if(b=q('[data-q]')){const [i,d]=b.dataset.q.split(',').map(Number),l=S.cart.find(c=>c[0]===i);l[1]=Math.min(S.d.items.find(x=>x.id===i).qty,l[1]+d);S.cart=S.cart.filter(c=>c[1]>0);recart()}
  else if(q('[data-clear]')){S.cart=[];recart()}
  else if(b=q('[data-cash]')){$('#got').value=b.dataset.cash;check1($('[data-f=got]'));short()}
  else if(b=q('[data-pin]')){const v=b.dataset.pin;pin=v==='x'?pin.slice(0,-1):(pin+v).slice(0,4);const d=$('#pd');d.classList.remove('bad');$('#pmsg').textContent='';[...d.children].forEach((x,i)=>x.classList.toggle('on',i<pin.length));if(pin.length===4){const p=pin;pin='';enter(p,d)}}
  else if(!q('a')&&(b=q('tr[data-href]')))location.hash=b.dataset.href;
  if(q('.sheet a')){const s=$('#sheet');s.classList.remove('open');s.inert=true;$('.burger')?.setAttribute('aria-expanded',false);document.body.style.overflow=''}});
document.addEventListener('submit',async e=>{e.preventDefault();const f=e.target;
  if(f.matches('[data-chat]')){const i=$('#cmsg',f),v=i.value.trim();if(!v||f.classList.contains('busy'))return;f.classList.add('busy');try{await A.say(v);i.value='';await fresh(R[cur].chat(),scrollEnd)}catch(x){toast(why(x),'circle-alert')}finally{f.classList.remove('busy');i.focus()}return}
  if(!validate(f)||($('#got',f)&&!short()))return;
  $('.note.api',f)?.remove();const b=$('[type=submit]',f);
  if(f.dataset.act)return run(f.dataset.act,[values(f),f],b,f.dataset.toast);
  location.hash=f.dataset.next});
document.addEventListener('focusout',e=>{const f=e.target.closest?.('[data-f]');if(f&&e.target.value&&!$('[data-otp]',f)&&e.target.matches('.in')){check1(f);if(e.target.id==='got')short()}});
document.addEventListener('change',e=>{const n=e.target;if(n.matches('[data-theme-sw]')){S.theme=n.checked?'dark':'light';save();root.dataset.theme=S.theme}if(n.type==='file'&&n.files[0]){const x=n.files[0];if(x.size>MAX){toast(why({code:'big'}),'circle-alert');n.value='';return}if(n.dataset.up){const l=n.closest('label');n.value='';l.classList.add('busy');(async()=>{try{const r=await A[n.dataset.up](x);if(r===false)await fresh(R[cur].chat(),scrollEnd);else await go(true);toast(t('File sent','الملف اتبعت'))}catch(z){toast(why(z),'circle-alert')}finally{l.classList.remove('busy')}})();return}const l=n.parentElement.querySelector('[data-file]');if(l)l.textContent=x.name}
  if(n.name==='day'){S.day=n.value;$('#hours').innerHTML=hours(S.d,n.value)}if(n.name==='pay')payway();
  if(n.name==='pf'){const k=n.value,l=$$('[data-stage]');l.forEach(c=>c.hidden=k==='run'?+c.dataset.stage===5:k==='done'?+c.dataset.stage!==5:false);$('#nohit').hidden=l.some(c=>!c.hidden)}
  if(n.dataset.task)A.task(n.dataset.task,n.checked).catch(x=>{n.checked=!n.checked;toast(why(x),'circle-alert')});if(n.dataset.stg)A.stage(n.dataset.stg+','+n.value).then(()=>toast(t('Moved. The client was told.','اتنقل، والعميل وصله إشعار.')),x=>{toast(why(x),'circle-alert');go(true)});
  if(n.matches('[type=radio],[type=checkbox]')){const f=n.closest('.f.err');f&&check1(f)}});
document.addEventListener('input',e=>{const n=e.target;
  if(n.closest('[data-otp]')){n.value=latin(n.value).replace(/\D/g,'').slice(-1);if(n.value)n.nextElementSibling?.focus()}
  const m=n.closest('.f')?.querySelector('.meter');if(m){const v=n.value;m.dataset.v=!v?0:Math.max(1,(v.length>7)+(/\d/.test(v)&&/\D/.test(v))+(v.length>11)+(/[^\w\s]/.test(v)))}
  if(n.closest('.f.err'))check1(n.closest('.f'));if(n.id==='got')short();
  if(n.matches('[data-items]'))$('#items').innerHTML=items(n.value.trim());
  if(n.matches('[data-search]')){const q=n.value.trim().toLowerCase();$$('.desk-m tbody tr').forEach(r=>r.hidden=!r.textContent.toLowerCase().includes(q));const tb=$('.desk-m tbody'),tc=tb?.closest('table');let em=$('#nohit');const none=tb&&$$('tr',tb).every(r=>r.hidden);if(none&&!em){em=document.createElement('p');em.id='nohit';em.className='muted';em.setAttribute('role','status');em.style.padding='20px 12px';em.textContent=t('No match. Try another word.','مفيش نتيجة. جرّب كلمة تانية.');tc.after(em)}else if(!none)em?.remove()}
  if(/^q[lp]\d/.test(n.id)){const s=$$('[id^=qp]').reduce((a,x)=>a+(+latin(x.value)||0),0);$('[data-total]').innerHTML=egp(s)}});
document.addEventListener('keydown',e=>{if(e.target.closest?.('[data-otp]')&&e.key==='Backspace'&&!e.target.value)e.target.previousElementSibling?.focus();if(e.key==='Escape'&&$('.sheet.open'))$('.sheet [data-menu]').click();if(cur==='pos-pin'&&/^\d$|^Backspace$/.test(e.key))$(`[data-pin="${e.key==='Backspace'?'x':e.key}"]`)?.click()});
document.addEventListener('paste',e=>{const o=e.target.closest?.('[data-otp]');if(o){e.preventDefault();const v=latin(e.clipboardData.getData('text')).replace(/\D/g,'');[...o.children].forEach((i,k)=>i.value=v[k]||'')}});
let dragged;document.addEventListener('dragstart',e=>{dragged=e.target.closest?.('.kan .card')});document.addEventListener('dragover',e=>{const c=e.target.closest?.('[data-col]');if(c&&dragged){e.preventDefault();$$('.drop').forEach(x=>x.classList.remove('drop'));c.classList.add('drop')}});document.addEventListener('drop',e=>{const c=e.target.closest?.('[data-col]');$$('.drop').forEach(x=>x.classList.remove('drop'));if(c&&dragged){e.preventDefault();c.append(dragged);A.stage(dragged.dataset.id+','+c.dataset.col).then(()=>toast(t('Moved. The client was told.','اتنقل، والعميل وصله إشعار.')),x=>{toast(why(x),'circle-alert');go(true)})}dragged=null});
addEventListener('scroll',pose,{passive:true});addEventListener('resize',pose);addEventListener('hashchange',()=>go());addEventListener('offline',()=>toast(t('You’re offline','النت فصل'),'wifi-off'));
if(CSS.supports('backdrop-filter','url(#x)')&&/Chrome\//.test(navigator.userAgent))root.classList.add('refract');
go();stage?.start();document.fonts?.ready.then(pose);
window.MK={R,S,A,go};
