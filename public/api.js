import {t} from './core.js';
/* one door to the server */
export async function call(method,path,body){
  let r;
  try{r=await fetch('/api'+path,{method,credentials:'same-origin',headers:body===undefined?{}:{'content-type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)})}
  catch{throw Object.assign(new Error('offline'),{code:'offline'})}
  const j=await r.json().catch(()=>null);
  if(!r.ok||!j)throw Object.assign(new Error('api'),{...j,code:j?.error||'server',status:r.status});
  return j}
export const get=p=>call('GET',p),post=(p,b={})=>call('POST',p,b),put=(p,b)=>call('PUT',p,b),patch=(p,b)=>call('PATCH',p,b),del=p=>call('DELETE',p);
export const MAX=4*1048576;
export const pack=f=>new Promise((ok,no)=>{if(f.size>MAX)return no(Object.assign(new Error('big'),{code:'big'}));const r=new FileReader();r.onload=()=>ok({name:f.name,type:f.type,data:r.result.slice(r.result.indexOf(',')+1)});r.onerror=()=>no(Object.assign(new Error('file'),{code:'file'}));r.readAsDataURL(f)});
const E={
  offline:()=>t('No connection. Check the internet and try again.','مفيش نت. راجع الاتصال وجرّب تاني.'),
  server:()=>t('Something broke on our side. Try again in a minute.','حصلت مشكلة عندنا. جرّب كمان دقيقة.'),
  slow:()=>t('Too many tries. Wait a little, then try again.','محاولات كتير. استنى شوية وجرّب تاني.'),
  wrong:()=>t('That email and password don’t match.','الإيميل وكلمة السر مش متطابقين.'),
  team:()=>t('This account isn’t on the team. Use the client login.','الحساب ده مش من الفريق. ادخل من دخول العملاء.'),
  taken:()=>t('This email already has an account.','الإيميل ده ليه حساب قبل كده.'),
  'pick-client':()=>t('This person already has an account. Pick the client by name.','الشخص ده ليه حساب. اختار العميل من القايمة.'),
  'pass-needed':()=>t('Enter your current password to change the email.','اكتب كلمة السر الحالية عشان تغيّر الإيميل.'),
  old:()=>t('The current password isn’t right.','كلمة السر الحالية غلط.'),
  owner:()=>t('The owner account can’t be deleted here.','حساب المالك مش بيتمسح من هنا.'),
  code:()=>t('That code is wrong or has expired.','الكود غلط أو انتهى.'),
  slot:()=>t('Someone just booked that time. Pick another.','الميعاد ده لسه محجوز. اختار غيره.'),
  date:()=>t('That date doesn’t work. Pick another.','التاريخ ده مش مناسب. اختار غيره.'),
  answered:()=>t('This was already answered.','اترد على ده قبل كده.'),
  role:()=>t('Your role can’t do this.','دورك مش مسموحله بده.'),
  gone:()=>t('This isn’t here any more.','ده مبقاش موجود.'),
  big:()=>t('Files can be up to 4 MB. Compress it, or send a link.','أقصى حجم 4 ميجا. صغّره أو ابعت لينك.'),
  file:()=>t('We couldn’t read that file. Try another.','مقدرناش نقرا الملف. جرّب غيره.'),
  phone:()=>t('Enter an Egyptian mobile: 11 digits starting with 01.','اكتب رقم موبايل مصري: 11 رقم بيبدأ بـ 01.'),
  number:()=>t('Use whole numbers only.','اكتب أرقام صحيحة بس.'),
  cart:()=>t('The order has an item that changed. Clear it and add again.','في صنف اتغيّر في الطلب. فضّيه وضيف تاني.'),
  stock:e=>t(`Only ${e.left} left of ${e.en}.`,`باقي ${e.left} بس من ${e.ar}.`),
  receipt:()=>t('No receipt with that number. Check it and try again.','مفيش فاتورة بالرقم ده. راجعه وجرّب تاني.'),
  returned:()=>t('Some of that was already returned.','جزء من ده رجع قبل كده.'),
  pick:()=>t('Choose at least one item.','اختار صنف واحد على الأقل.'),
  shift:()=>t('Open a shift first.','افتح الشيفت الأول.'),
  'code-taken':()=>t('Another item uses this barcode.','في صنف تاني بنفس الباركود.')};
export const why=e=>(E[e?.code]||(()=>t('Check the form and try again.','راجع البيانات وجرّب تاني.')))(e||{});
