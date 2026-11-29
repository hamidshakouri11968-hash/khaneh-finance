import './style.css';
import {workshop} from './workshop.js';
import {controls,wire} from './revisions.js';
import migrationText from '../supabase/02-expense-revisions.sql?raw';
import {configError,supabase,memberships,accounts,addAccount,expenses,send} from './db.js';
import {signIn,signOut} from './auth.js';
import {renderLoginForm} from './components/LoginForm.js';
import {dayText,toISO,rials,bindAmount} from './entry.js';
import {escapeHTML as h,formatToman,jalaliDate,jalaliDateTime,jalaliMonthKey,jalaliMonthLabel,toPersianDigits,toEnglishDigits} from './utils.js';
const $=id=>document.getElementById(id), root=$('content'), notice=$('notice');
let uid=null, email='', books=[], book='', acc=[], rows=[], month='', epoch=0;
const msg=(s='',kind='info')=>{notice.hidden=!s;notice.textContent=s;notice.className='notice '+kind;};
function today(){const p=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());return ['year','month','day'].map(k=>p.find(x=>x.type===k).value).join('-');}
function option(v,t,sel){return `<option value="${h(v)}"${v===sel?' selected':''}>${h(t)}</option>`;}
function queueKey(){return `khaneh:02:${uid}:${book}`;}
function drafts(){const q=JSON.parse(localStorage.getItem(queueKey())||'[]');if(!Array.isArray(q))throw Error('صف محلی قابل خواندن نیست.');return q;}
function put(q){localStorage.setItem(queueKey(),JSON.stringify(q));}
function login(){root.innerHTML=renderLoginForm();$('login-form').onsubmit=async e=>{e.preventDefault();const f=e.currentTarget;if(!f.reportValidity())return;const b=f.querySelector('button');b.disabled=true;try{await signIn(f.email.value.trim(),f.password.value);}catch(x){msg(x.message,'error');}finally{b.disabled=false;}};}
function migrationButton(){const btn=$('copy-upgrade');if(btn)btn.onclick=async()=>{try{await navigator.clipboard.writeText(migrationText);msg('متن ارتقا کپی شد؛ مدیر پروژه آن را در SQL Editor بازبینی و اجرا کند.');}catch{msg('کپی ممکن نشد؛ فایل supabase/02-expense-revisions.sql را دستی باز کنید.','error');}};}
function logoutButton(){if($('logout'))$('logout').onclick=()=>signOut().catch(e=>msg(e.message,'error'));}
async function load(feedback=''){
 const token=++epoch;msg('در حال خواندن دفتر…');root.innerHTML='';
 try{const bs=await memberships(uid);if(epoch!==token)return;books=bs;if(!bs.some(x=>x.ledger_id===book))book=bs[0]?.ledger_id||'';
 if(!book){root.innerHTML='<p>این حساب عضو هیچ دفتری نیست.</p><button id="logout">خروج</button>';logoutButton();msg();return;}
 const [a,r]=await Promise.all([accounts(book),expenses(book)]);if(epoch!==token)return;acc=a;rows=r;draw();msg(feedback);
 }catch(e){if(epoch!==token)return;root.innerHTML='<button id="reload">تلاش دوباره</button> <button id="copy-upgrade">کپی SQL ارتقا (بدون اجرا)</button> <button id="logout">خروج</button>';migrationButton();$('reload').onclick=()=>load();logoutButton();msg('خواندن دفتر ناموفق بود: '+e.message,'error');}}
function draw(){const q=drafts(), current=books.find(x=>x.ledger_id===book);const months=[...new Set([jalaliMonthKey(today()),...rows.map(r=>jalaliMonthKey(r.financial_date))])].sort().reverse();if(!months.includes(month))month=months[0];const list=rows.filter(x=>jalaliMonthKey(x.financial_date)===month);
 root.innerHTML=`<section class="panel stack"><b>ثبت‌کننده: <bdi>${h(email)}</bdi></b><label>دفتر<select id="books">${books.map(b=>option(b.ledger_id,b.ledgers?.name||'دفتر',book)).join('')}</select></label><button id="logout">خروج</button></section>
 <div id="workshop-preview"></div>
 ${current.role==='owner'?'<form class="panel stack" id="newaccount"><label>نام حساب جدید (مثلاً حساب مشترک)<input name="title" maxlength="80" required></label><button>افزودن حساب به منو</button><button type="button" id="copy-upgrade">کپی SQL ارتقا (بدون اجرا)</button></form>':''}
 <form class="panel stack" id="expense"><h2>ثبت هزینه</h2><label>برداشت از حساب<select name="account" required><option value="">انتخاب کنید</option>${acc.map(a=>option(a.id,a.name,'')).join('')}</select></label>${acc.length?'':'<p>مالک دفتر باید ابتدا یک حساب اضافه کند.</p>'}<label>مبلغ به ریال<input name="amount" required dir="ltr" maxlength="27" inputmode="numeric"></label><output id="amount-preview" aria-live="polite"></output><label>تاریخ مالی شمسی (سال/ماه/روز)<input dir="ltr" type="text" name="day" required value="${dayText(today())}"></label><label>بابت<input name="note" maxlength="160"></label><button class="primary" ${acc.length?'':'disabled'}>ثبت هزینه</button></form>
 <section class="panel stack"><h2>ارسال تأییدنشده (${q.length})</h2>${q.map(d=>`<div>${h(d.description)} · ${h(acc.find(a=>a.id===d.source_account_id)?.name||'حساب')} · ${formatToman(d.amount_rials)} <button data-retry="${h(d.client_id)}">تلاش دوباره</button></div>`).join('')}</section>
 <section class="panel stack"><label>ماه شمسی<select id="month">${months.map(k=>option(k,jalaliMonthLabel(k),month)).join('')}</select></label><button id="reload">به‌روزرسانی از پایگاه</button><strong>جمع هزینه: ${formatToman(list.filter(r=>!r.voided_at).reduce((sum,r)=>sum+BigInt(r.amount_rials),0n))}</strong>${list.map(r=>`<article><b>${formatToman(r.amount_rials)}</b> · ${h(r.description)}<br>حساب: ${h(r.payer_name||'نامشخص')} · تاریخ مالی: ${h(jalaliDate(r.financial_date))}<br>ثبت‌کننده: <bdi>${h(r.recorder_email||(r.recorded_by===uid?email:'ایمیل در ثبت قدیمی ذخیره نشده'))}</bdi><br>زمان ثبت در سرور (تهران): ${h(jalaliDateTime(r.created_at))}${controls(r,current.role==='owner'||uid===r.recorded_by)}</article>`).join('')||'<p>این ماه هزینه‌ای ندارد.</p>'}</section>`;
 workshop($('workshop-preview'),{book,uid,owner:current.role==='owner',accounts:acc,today:today()});
 wire(root,list,book,acc,load);migrationButton();logoutButton();$('reload').onclick=()=>load();$('books').onchange=e=>{book=e.target.value;month='';load();};$('month').onchange=e=>{month=e.target.value;draw();};
 if($('newaccount'))$('newaccount').onsubmit=e=>{e.preventDefault();const title=e.currentTarget.elements.title.value.trim();if(!title)return;run(async()=>{await addAccount(book,title);return 'حساب به منو اضافه شد.';});};
 bindAmount($('expense').elements.amount,$('amount-preview'));$('expense').elements.day.oninput=e=>{const el=e.target,p=el.selectionStart;el.value=toPersianDigits(toEnglishDigits(el.value));el.setSelectionRange(p,p);};
 $('expense').onsubmit=e=>{e.preventDefault();const f=e.currentTarget.elements;const value=rials(f.amount.value),day=toISO(f.day.value);if(!value||!day){msg(!value?'مبلغ صحیح به ریال وارد کنید.':'تاریخ شمسی معتبر مانند ۱۴۰۵/۰۹/۰۷ وارد کنید.','error');return;}const d={client_id:crypto.randomUUID(),ledger_id:book,source_account_id:f.account.value,amount_rials:value,description:f.note.value.trim(),financial_date:day};run(async()=>{put([d,...drafts()]);return deliver(d);});};
 root.querySelectorAll('[data-retry]').forEach(b=>b.onclick=()=>run(()=>deliver(q.find(d=>d.client_id===b.dataset.retry))));}
async function deliver(d){const token=epoch;await send(d);if(token===epoch)put(drafts().filter(x=>x.client_id!==d.client_id));return 'ثبت در سرور تأیید شد.';}
async function run(fn){const token=epoch;root.querySelectorAll('input,select,button').forEach(x=>x.disabled=true);try{const text=await fn();if(epoch===token)await load(text);}catch(e){if(epoch!==token)return;try{draw();}catch{root.innerHTML='<p>حافظهٔ محلی در دسترس نیست. تنظیمات مرورگر را بررسی کنید.</p>';}msg('عملیات تأیید نشد: '+e.message,'error');}}
if(configError){msg(configError,'error');}else{msg('در حال بررسی ورود…');let initial=true;supabase.auth.onAuthStateChange((_event,s)=>{const next=s?.user?.id||null;if(!initial&&uid===next)return;initial=false;++epoch;uid=next;email=s?.user?.email||'';books=[];acc=[];rows=[];book='';month='';root.innerHTML='';msg();const token=epoch;setTimeout(()=>{if(token!==epoch)return;if(uid)load();else login();},0);});}
if(import.meta.env.PROD && 'serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));
