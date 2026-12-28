export interface Customer {
  id: string;
  name: string;
  phone: string; // cleaned: 10 digits, or '' if not given
  history: HistoryEntry[];
  createdAt: string;
}

export interface PaymentRecord {
  id: string;
  amount: number;
  paidAt: string;
}

export interface HistoryEntry {
  id: string;
  entryId: string;
  customerId?: string;
  customerName?: string;
  phone?: string; // current active entry id if this record is the live one
  amount: number;
  note: string;
  takenDate: string; // yyyy-mm-dd (may be backdated)
  settledDate: string | null; // ISO datetime
  settledAmount: number;
  daysTaken: number | null;
  kind: 'settled' | 'cancelled-deleted';
  payments?: PaymentRecord[]; // earlier partial payments; final settlement is settledAmount minus this total
}

export interface Entry {
  id: string;
  customerId: string;
  customerName: string;
  phone: string;
  amount: number;
  note: string;
  date: string; // yyyy-mm-dd taken (may be backdated)
  createdAt: string;
  reminderSentOn: string | null; // date the WhatsApp reminder was opened
  payments?: PaymentRecord[]; // partial payments already collected against this active entry
}

export interface AppData {
  language?: 'hi' | 'en';
  version: number;
  shopName: string;
  shopPhone: string;
  entries: Entry[]; // active udhar
  customers: Customer[]; // includes past settled history
  history: HistoryEntry[]; // settled/cancelled records
}

export interface Filter {
  type: 'all' | 'red' | 'recent';
}

export type View = 'active' | 'history' | 'pricing' | 'settings' | 'account';
