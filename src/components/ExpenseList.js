import {formatToman,jalaliDate,escapeHTML} from '../utils.js';
export function ExpenseList(expenses,drafts) {
 const pending=drafts.map(d=>`<li class="expense pending"><div><strong>${formatToman(d.amount_rials)}</strong><span class="badge">ارسال نشده</span><p>${escapeHTML(d.description || 'بدون شرح')}</p></div><button class="secondary retry" data-id="${escapeHTML(d.id)}">ارسال مجدد</button></li>`).join('');
 const rows=expenses.map(e=>`<li class="expense"><div><strong>${formatToman(e.amount_rials)}</strong><p>${escapeHTML(e.description || 'بدون شرح')}</p><small>${escapeHTML(e.payer_name || 'پرداخت‌کننده نامشخص')} · ${jalaliDate(e.financial_date)}</small></div></li>`).join('');
 return `<section class="panel list-panel"><div class="list-head"><h2>هزینه‌ها</h2><button id="refresh" class="icon-button" aria-label="تازه‌سازی" title="تازه‌سازی">↻</button></div>${pending?`<h3 class="pending-title">پیش‌نویس‌های ارسال‌نشده</h3><ul class="expenses">${pending}</ul>`:''}${rows?`<ul class="expenses">${rows}</ul>`:`<p class="empty">هنوز هزینه‌ای ثبت نشده است.</p>`}</section>`;
}
