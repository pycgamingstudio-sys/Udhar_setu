import type { AppData, Customer, Entry, HistoryEntry } from '@/types';
import { cleanPhone, todayLocal } from '@/lib/format';

const KEY = 'udhar-setu-data-v1';
const dataKey = (userId?: string | null) => userId ? `${KEY}:${userId}` : KEY;
const SESSION_KEY = 'udhar-setu-session-v1';

export const defaultData = (): AppData => ({
  version: 1,
  shopName: 'मेरी दुकान',
  entries: [],
  customers: [],
  history: [],
});

export function loadData(userId?: string | null): AppData {
  try {
    const raw = localStorage.getItem(dataKey(userId));
    if (!raw) return defaultData();
    const parsed = JSON.parse(raw) as AppData;
    if (!parsed || !Array.isArray(parsed.entries) || !Array.isArray(parsed.customers)) return defaultData();
    return { ...defaultData(), ...parsed };
  } catch {
    return defaultData();
  }
}

export function saveData(data: AppData, userId?: string | null): void {
  localStorage.setItem(dataKey(userId), JSON.stringify(data));
}

export function saveSession(session: { mode: 'google' | 'guest'; name?: string; email?: string } | null): void {
  if (!session) localStorage.removeItem(SESSION_KEY);
  else localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function loadSession(): { mode: 'google' | 'guest'; name?: string; email?: string } | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}

export function addEntry(
  data: AppData,
  input: { name: string; amount: number; phone: string; note: string; date?: string }
): { data: AppData; entry: Entry } {
  const phone = cleanPhone(input.phone);
  const date = input.date || todayLocal();
  const now = new Date().toISOString();

  let customer = data.customers.find(
    (c) => c.name.trim().toLowerCase() === input.name.trim().toLowerCase() && c.phone === phone
  );
  const newCustomer: Customer | null = customer
    ? null
    : {
        id: uid(),
        name: input.name.trim(),
        phone,
        history: [],
        createdAt: now,
      };
  if (newCustomer) {
    data.customers.push(newCustomer);
    customer = newCustomer;
  }

  const entry: Entry = {
    id: uid(),
    customerId: customer!.id,
    customerName: input.name.trim(),
    phone,
    amount: input.amount,
    note: input.note.trim(),
    date,
    createdAt: now,
    reminderSentOn: null,
  };
  data.entries.push(entry);
  return { data, entry };
}

// Settlement record for an entry (partial or full): reduce amount or move to history
export function settleEntry(data: AppData, entryId: string, paidAmount: number): AppData {
  const idx = data.entries.findIndex((e) => e.id === entryId);
  if (idx === -1) return data;
  const entry = data.entries[idx];
  if (paidAmount >= entry.amount) {
    // Full settle -> move to history
    data.entries.splice(idx, 1);
    const days = Math.max(
      0,
      Math.round(
        (new Date().getTime() - new Date(entry.date + 'T00:00:00').getTime()) / 86400000
      )
    );
    const rec: HistoryEntry = {
      id: uid(),
      entryId: entry.id,
      amount: entry.amount,
      note: entry.note,
      takenDate: entry.date,
      settledDate: new Date().toISOString(),
      settledAmount: entry.amount,
      daysTaken: days,
      kind: 'settled',
    };
    data.history.unshift(rec);
    const cust = data.customers.find((c) => c.id === entry.customerId);
    if (cust) cust.history.unshift({ ...rec });
  } else {
    // Partial payment
    entry.amount = entry.amount - paidAmount;
    entry.reminderSentOn = null;
  }
  return data;
}

export function mergeEntries(data: AppData, entryIds: string[]): AppData {
  if (entryIds.length < 2) return data;
  const selected = data.entries.filter((e) => entryIds.includes(e.id));
  if (!selected.length) return data;
  const total = selected.reduce((s, e) => s + e.amount, 0);
  const keep = selected.reduce((a, b) => (a.date <= b.date ? a : b)); // oldest date kept for aging
  const others = selected.filter((e) => e.id !== keep.id);
  keep.amount = total;
  keep.note = others.reduce((acc, e) => acc + (e.note ? ` | ${e.note}` : ''), keep.note).slice(0, 200);
  data.entries = data.entries.filter((e) => !others.includes(e));
  return data;
}

export function cancelEntry(data: AppData, entryId: string): AppData {
  const idx = data.entries.findIndex((e) => e.id === entryId);
  if (idx === -1) return data;
  const entry = data.entries[idx];
  data.entries.splice(idx, 1);
  const days = Math.max(
    0,
    Math.round((new Date().getTime() - new Date(entry.date + 'T00:00:00').getTime()) / 86400000)
  );
  const rec: HistoryEntry = {
    id: uid(),
    entryId: entry.id,
    amount: entry.amount,
    note: entry.note,
    takenDate: entry.date,
    settledDate: new Date().toISOString(),
    settledAmount: 0,
    daysTaken: days,
    kind: 'settled',
  };
  data.history.unshift(rec);
  const cust = data.customers.find((c) => c.id === entry.customerId);
  if (cust) cust.history.unshift({ ...rec });
  return data;
}

export function deleteEntry(data: AppData, entryId: string): AppData {
  const idx = data.entries.findIndex((e) => e.id === entryId);
  if (idx === -1) return data;
  const entry = data.entries[idx];
  data.entries.splice(idx, 1);
  const rec: HistoryEntry = {
    id: uid(),
    entryId: entry.id,
    amount: entry.amount,
    note: entry.note,
    takenDate: entry.date,
    settledDate: new Date().toISOString(),
    settledAmount: 0,
    daysTaken: null,
    kind: 'cancelled-deleted',
  };
  data.history.unshift(rec);
  return data;
}

export function reopenEntry(data: AppData, historyId: string): AppData {
  const idx = data.history.findIndex((h) => h.id === historyId);
  if (idx === -1) return data;
  const rec = data.history[idx];
  data.history.splice(idx, 1);
  // Rebuild as active entry
  const cust = data.customers.find((c) => c.history.some((h) => h.id === historyId));
  if (cust) {
    cust.history = cust.history.filter((h) => h.id !== historyId);
  }
  const entry: Entry = {
    id: uid(),
    customerId: cust?.id ?? uid(),
    customerName: cust?.name ?? 'अनजान',
    phone: cust?.phone ?? '',
    amount: rec.amount,
    note: rec.note,
    date: rec.takenDate,
    createdAt: new Date().toISOString(),
    reminderSentOn: null,
  };
  data.entries.push(entry);
  return data;
}

export function updateEntry(
  data: AppData,
  entryId: string,
  patch: Partial<Pick<Entry, 'amount' | 'phone' | 'note' | 'date' | 'customerName'>>
): AppData {
  const entry = data.entries.find((e) => e.id === entryId);
  if (!entry) return data;
  Object.assign(entry, patch);
  return data;
}

export function updateCustomerPhone(data: AppData, customerId: string, phone: string): AppData {
  const cust = data.customers.find((c) => c.id === customerId);
  if (cust) cust.phone = cleanPhone(phone);
  data.entries
    .filter((e) => e.customerId === customerId)
    .forEach((e) => {
      e.phone = cleanPhone(phone);
    });
  return data;
}

// Matching: partial name OR partial phone (3+ digits, anywhere)
export function findMatches(data: AppData, nameQuery: string, phoneQuery: string): Customer[] {
  const nameQ = nameQuery.trim().toLowerCase();
  const phoneQ = phoneQuery.replace(/\D/g, '');
  const results: Array<{ c: Customer; score: number }> = [];
  for (const c of data.customers) {
    let score = 0;
    if (nameQ && c.name.toLowerCase().includes(nameQ)) score += 2;
    if (phoneQ.length >= 3 && c.phone.includes(phoneQ)) score += 2;
    if (score > 0) results.push({ c, score });
  }
  results.sort((a, b) => b.score - a.score);
  return results.map((r) => r.c);
}

export function activeTotal(data: AppData): number {
  return data.entries.reduce((s, e) => s + e.amount, 0);
}

export function redEntries(data: AppData): Entry[] {
  return data.entries.filter((e) => {
    const [y, m, d] = e.date.split('-').map(Number);
    const taken = new Date(y, m - 1, d);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.round((today.getTime() - taken.getTime()) / 86400000) > 4;
  });
}

// Sort: red (days > 4) on top with highest days first, then by date desc
export function sortEntries(entries: Entry[]): Entry[] {
  const days = (e: Entry) => {
    const [y, m, d] = e.date.split('-').map(Number);
    const taken = new Date(y, m - 1, d);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.round((today.getTime() - taken.getTime()) / 86400000);
  };
  return [...entries].sort((a, b) => {
    const da = days(a);
    const db = days(b);
    const ra = da > 4 ? 1 : 0;
    const rb = db > 4 ? 1 : 0;
    if (ra !== rb) return rb - ra;
    if (ra === 1) return db - da;
    return da - db;
  });
}

export function customerActiveSummary(data: AppData, customerId: string): { count: number; total: number } {
  const rel = data.entries.filter((e) => e.customerId === customerId);
  return { count: rel.length, total: rel.reduce((s, e) => s + e.amount, 0) };
}

export function sampleData(): AppData {
  const data = defaultData();
  const now = new Date().toISOString();
  const dayStr = (offset: number) => {
    const d = new Date();
    d.setDate(d.getDate() - offset);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const mk = (name: string, phone: string, amount: number, days: number, note = '') => {
    const cid = uid();
    data.customers.push({ id: cid, name, phone, history: [], createdAt: now });
    data.entries.push({
      id: uid(),
      customerId: cid,
      customerName: name,
      phone,
      amount,
      note,
      date: dayStr(days),
      createdAt: now,
      reminderSentOn: null,
    });
  };
  mk('राजेश कुमार', '9876543210', 1200, 2, 'किराना सामान');
  mk('राजेश शर्मा', '9123456780', 500, 6, 'चाय बिस्कुट');
  mk('अमित वर्मा', '9988776655', 2400, 8, 'तेल आटा');
  mk('अमित सेठी', '9812345671', 800, 1);
  mk('सुनीता देवी', '9765432109', 350, 0, 'सब्ज़ी');
  mk('मोहन लाल', '', 600, 3, 'नंबर नहीं दिया');
  mk('प्रिया सिंह', '9700112233', 1500, 5, 'दूध पौध');
  mk('रमेश गुप्ता', '9355544332', 900, 4, 'मिठाई');
  // A settled history record
  const hist: HistoryEntry = {
    id: uid(),
    entryId: uid(),
    amount: 700,
    note: 'पुराना हिसाब',
    takenDate: dayStr(20),
    settledDate: now,
    settledAmount: 700,
    daysTaken: 6,
    kind: 'settled',
  };
  const oldCust: Customer = { id: uid(), name: 'सुरेश यादव', phone: '9811122233', history: [hist], createdAt: now };
  data.customers.push(oldCust);
  data.history.unshift(hist);
  return data;
}
