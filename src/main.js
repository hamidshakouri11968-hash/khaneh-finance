import './style.css';
import {configError,supabase,getMembership,fetchExpenses,readDrafts,saveAndSend,retryDraft} from './db.js';
import {signIn,signOut,currentSession} from './auth.js';
import {LoginForm} from './components/LoginForm.js';
import {ExpenseForm} from './components/ExpenseForm.js';
import {ExpenseList} from './components/ExpenseList.js';
import {parseToman,formatToman,todayISO,escapeHTML} from './utils.js';
const content=document.querySelector('#content'), notice=document.querySelector('#notice');
let session=null,membership=null;
function message(text,type='info'){notice.className=`notice ${type}`;notice.textContent=text;}
async function doLogout(){try{await signOut();session=null;message('از حساب خارج شدید.');await render();}catch(err){message(`خروج ناموفق بود: ${err.message}`,'error');}}
async function render(){
 if(configError){content.innerHTML='<section class="panel"><h2>تنظیمات اتصال کامل نیست</h2><p>فایل .env بسازید و مقدارهای Supabase را طبق راهنمای README.fa.md وارد کنید.</p></section>';return;}
 if(!session){content.innerHTML=LoginForm();document.querySelector('#login-form').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.currentTarget);try{session=await signIn(f.get('email'),f.get('password'));await render();}catch(err){message(`ورود ناموفق بود: ${err.message}`,'error');}});return;}
 try{membership=await getMembership(session.user.id);}catch(err){message(`دریافت عضویت ناموفق بود: ${err.message}`,'error');content.innerHTML='<button id="logout" class="secondary">خروج</button>';document.querySelector('#logout').onclick=doLogout;return;}
 if(!membership){content.innerHTML='<section class="panel"><h2>عضویت در دفتر پیدا نشد</h2><p>این حساب هنوز به دفتر آزمایشی اضافه نشده است.</p><button id="logout" class="secondary">خروج</button></section>';document.querySelector('#logout').onclick=doLogout;return;}
 let expenses=[];try{expenses=await fetchExpenses(membership.ledger_id);}catch(err){message(`دریافت هزینه‌ها ناموفق بود: ${err.message}`,'error');}
 const drafts=readDrafts().filter(d=>d.ledger_id===membership.ledger_id);
 content.innerHTML=`<div class="account"><span>دفتر: <b>${escapeHTML(membership.ledgers?.name || 'دفتر مشترک')}</b></span><button id="logout" class="text-button">خروج</button></div>${ExpenseForm()}${ExpenseList(expenses,drafts)}`;
 document.querySelector('#logout').onclick=doLogout;
 const amount=document.querySelector('#amount'),preview=document.querySelector('#amount-preview');
 amount.addEventListener('input',()=>{const r=parseToman(amount.value);preview.textContent=r?formatToman(r):'مبلغ معتبر را وارد کنید';preview.classList.toggle('invalid',!r);});
 document.querySelector('#expense-form').addEventListener('submit',async e=>{e.preventDefault();const fd=new FormData(e.currentTarget),rials=parseToman(fd.get('amount'));if(!rials){message('مبلغ واردشده معتبر نیست.','error');return;}const draft={id:crypto.randomUUID(),amount_rials:rials,description:String(fd.get('description')).trim(),payer_name:String(fd.get('payer_name')).trim(),financial_date:todayISO(),ledger_id:membership.ledger_id,recorded_by:session.user.id,status:'pending'};try{await saveAndSend(draft);message('هزینه با موفقیت در دفتر مشترک ثبت شد.','success');await render();}catch(err){message(`ارسال انجام نشد و پیش‌نویس روی همین دستگاه ذخیره شد: ${err.message}`,'error');await render();}});
 document.querySelector('#refresh').onclick=()=>render();
 document.querySelectorAll('.retry').forEach(button=>button.addEventListener('click',async()=>{const draft=readDrafts().find(d=>d.id===button.dataset.id);if(!draft)return;try{await retryDraft(draft);message('ارسال با تأیید سرور انجام شد.','success');await render();}catch(err){message(`ارسال مجدد ناموفق بود: ${err.message}`,'error');}}));
}
supabase?.auth.onAuthStateChange((_event,nextSession)=>{session=nextSession;render();});
if('serviceWorker' in navigator) window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));
currentSession().then(s=>{session=s;return render();}).catch(err=>message(`بازیابی نشست ناموفق بود: ${err.message}`,'error'));
