const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export const JALALI_MONTHS = [
  'فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور',
  'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند',
];

export function toPersianDigits(input) {
  return String(input).replace(/[0-9]/g, (digit) => FA_DIGITS[Number(digit)]);
}

export function toEnglishDigits(input) {
  return String(input)
    .replace(/[۰-۹]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (ch) => String(ch.charCodeAt(0) - 0x0660));
}

export function groupDigits(value) {
  const raw = typeof value === 'bigint' ? value.toString() : String(value);
  return toPersianDigits(raw.replace(/\B(?=(\d{3})+(?!\d))/g, '٬'));
}

export function formatToman(rials) {
  try {
    const value = typeof rials === 'bigint' ? rials : BigInt(String(rials).trim());
    return groupDigits(value / 10n) + (value % 10n ? '٫' + groupDigits(value % 10n) : '') + ' تومان';
  } catch {
    return '[نامعتبر]';
  }
}

export function parseToman(input) {
  const raw = toEnglishDigits(input).trim();
  if (!/^(?:[0-9]+|[0-9]{1,3}(?:٬[0-9]{3})+|[0-9]{1,3}(?:,[0-9]{3})+)$/.test(raw)) return null;
  const cleaned = raw.replace(/[,٬]/g, '');
  if (!/^[0-9]+$/.test(cleaned)) return null;
  const toman = BigInt(cleaned);
  if (toman <= 0n || toman > 900000000000000000n) return null;
  return (toman * 10n).toString();
}

const jalaliFormatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
  year: 'numeric', month: 'numeric', day: 'numeric', timeZone: 'UTC',
});

export function jalaliParts(isoDate) {
  const date = new Date(String(isoDate) + 'T00:00:00Z');
  if (Number.isNaN(date.getTime())) return { year: 0, month: 1, day: 1 };
  const parts = jalaliFormatter.formatToParts(date);
  const pick = (type) => {
    const found = parts.find((part) => part.type === type);
    if (!found) return 0;
    return Number(toEnglishDigits(found.value).replace(/[^0-9]/g, '')) || 0;
  };
  return { year: pick('year'), month: pick('month'), day: pick('day') };
}

export function jalaliMonthKey(isoDate) {
  const { year, month } = jalaliParts(isoDate);
  return String(year) + '-' + String(month).padStart(2, '0');
}

export function jalaliDate(isoDate) {
  const { year, month, day } = jalaliParts(isoDate);
  return toPersianDigits(day) + ' ' + (JALALI_MONTHS[month - 1] || '') + ' ' + toPersianDigits(year);
}

export function jalaliMonthLabel(key) {
  if (!key || key === 'all') return 'همه ماه ها';
  const [year, month] = key.split('-').map(Number);
  return (JALALI_MONTHS[month - 1] || '') + ' ' + toPersianDigits(year);
}

const tehranTime = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: 'Asia/Tehran',
});

// ساعتِ ثبت از created_at؛ بدون تاریخ، تا با financial_date اشتباه نشود
export function jalaliTime(isoTimestamp) {
  if (!isoTimestamp) return '';
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return '';
  return toPersianDigits(tehranTime.format(date));
}

// تاریخ و ساعت کاملِ ثبت، برای tooltip
export function jalaliDateTime(isoTimestamp) {
  if (!isoTimestamp) return '';
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return '';
  const day = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
    year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Asia/Tehran',
  }).format(date);
  return day + '، ساعت ' + jalaliTime(isoTimestamp);
}

export function todayISO() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
}

export function escapeHTML(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
