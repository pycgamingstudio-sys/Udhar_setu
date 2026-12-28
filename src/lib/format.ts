import { locale, tr } from './language';
// Clean phone number: strip spaces, dashes, leading 0 or +91, keep last 10 digits if valid
export function cleanPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  let s = digits;
  if (s.length > 10 && s.startsWith('91')) s = s.slice(2);
  if (s.length > 10 && s.startsWith('0')) s = s.slice(1);
  if (s.length === 10 && /^[6-9]/.test(s)) return s;
  if (s.length === 11 && s.startsWith('0')) return s.slice(1);
  return '';
}

export function formatRupee(n: number): string {
  if (!Number.isFinite(n)) return '₹0';
  const whole = Math.round(n * 100) / 100;
  if (Number.isInteger(whole)) {
    return '₹' + whole.toLocaleString('en-IN');
  }
  return '₹' + whole.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function todayLocal(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// Days old computed via local midnight difference (date-only)
export function daysOld(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return 0;
  const taken = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((today.getTime() - taken.getTime()) / 86400000);
}

export function ageLabel(days: number): string {
  if (days <= 0) return tr('आज');
  if (days === 1) return tr('1 दिन पुराना');
  return locale() === 'en-IN' ? `${days} days old` : `${days} दिन पुराना`;
}

export function isRed(days: number): boolean {
  return days >= 4;
}

export function formatDateDisplay(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' });
}

export function maskPhone(phone: string): string {
  if (!phone || phone.length < 4) return phone || tr('नंबर नहीं');
  return '••• ' + phone.slice(-4);
}

export function parseAmountInput(raw: string): number | null {
  const cleaned = raw.replace(/[₹,\s]/g, '');
  if (!cleaned) return null;
  const n = Number(cleaned);
  if (!Number.isFinite(n)) return null;
  return n;
}

export function whatsappLink(phone: string, message: string): string {
  return `https://wa.me/91${phone}?text=${encodeURIComponent(message)}`;
}

export function buildReminderMessage(shopName: string, name: string, amount: number, days: number): string {
  const amountStr = '₹' + amount.toLocaleString('en-IN');
  if (locale() === 'en-IN') {
    const when = days <= 0 ? 'today' : `${days} days ago`;
    return `Hello ${name}, 🙏\nYour credit of ${amountStr} from ${shopName} (${when}) is outstanding. Please pay when convenient. Thank you!`;
  }
  const daysStr = days <= 0 ? 'आज' : `${days} दिन पहले`;
  return `नमस्ते ${name} जी, 🙏\n${shopName} से ${daysStr} का उधार ${amountStr} बाकी है। जब आराम हो तक पैसा जमा कर दीजिएगा। धन्यवाद!`;
}
