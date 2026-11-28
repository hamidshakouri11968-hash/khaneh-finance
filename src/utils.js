const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
export function toPersianDigits(value) { return String(value).replace(/[0-9]/g, d => FA_DIGITS[Number(d)]); }
export function toEnglishDigits(value) { return String(value).replace(/[۰-۹٠-٩]/g, d => String('۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩'.indexOf(d) % 10)); }
export function formatToman(rials) {
  const toman = BigInt(rials) / 10n;
  return `${new Intl.NumberFormat('fa-IR').format(toman)} تومان`;
}
export function parseToman(input) {
  const cleaned = toEnglishDigits(input).replace(/[٬,،\s]/g, '');
  if (!/^\d+$/.test(cleaned)) return null;
  const toman = BigInt(cleaned);
  if (toman <= 0n || toman > 900000000000000000n) return null;
  return String(toman * 10n);
}
export function jalaliDate(iso) {
  // For locale-safe Jalali conversion at scale, install date-fns-jalali.
  return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {year:'numeric',month:'short',day:'numeric'}).format(new Date(`${iso}T12:00:00`));
}
export function todayISO() { return new Date().toISOString().slice(0,10); }
export function escapeHTML(value='') { return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
