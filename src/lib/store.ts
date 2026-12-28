import type { AppData, Customer, Entry, HistoryEntry, PaymentRecord } from '@/types';
import { cleanPhone, todayLocal } from '@/lib/format';

const KEY = 'udhar-setu-data-v1';
const dataKey = (userId?: string | null) => userId ? `${KEY}:${userId}` : KEY;
export const defaultData = (): AppData => ({
  version: 1,
  shopName: 'मेरी दुकान',
  shopPhone: '',
  entries: [],
  customers: [],
  history: [],
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function normalizePayments(value: unknown, strict: boolean): PaymentRecord[] | null {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) return strict ? null : [];
  const valid = value.filter((item): item is Record<string, unknown> => isRecord(item) &&
    typeof item.id === 'string' && item.id.trim().length > 0 && typeof item.amount === 'number' &&
    Number.isFinite(item.amount) && item.amount > 0 && hasMaxTwoDecimals(item.amount) && typeof item.paidAt === 'string' &&
    (!strict || Number.isFinite(Date.parse(item.paidAt)))
  );
  if (strict && (valid.length !== value.length || new Set(valid.map((item) => item.id)).size !== valid.length)) return null;
  return valid.map((item) => ({
    id: item.id as string,
    amount: item.amount as number,
    paidAt: item.paidAt as string,
  }));
}

function normalizeHistory(value: unknown, strict: boolean): HistoryEntry[] | null {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) return strict ? null : [];
  const valid = value.filter((item): item is Record<string, unknown> => isRecord(item) &&
    typeof item.id === 'string' && item.id.trim().length > 0 && typeof item.entryId === 'string' && item.entryId.trim().length > 0 &&
    (item.customerId === undefined || (typeof item.customerId === 'string' && item.customerId.trim().length > 0)) &&
    (item.customerName === undefined || (typeof item.customerName === 'string' && item.customerName.trim().length > 0)) &&
    (item.phone === undefined || (typeof item.phone === 'string' && (!strict || !item.phone || cleanPhone(item.phone) === item.phone))) &&
    typeof item.amount === 'number' && Number.isFinite(item.amount) && item.amount > 0 &&
    typeof item.note === 'string' && typeof item.takenDate === 'string' &&
    (!strict || (isValidLedgerDate(item.takenDate) && item.takenDate <= todayLocal())) &&
    (item.settledDate === null || (typeof item.settledDate === 'string' && (!strict || Number.isFinite(Date.parse(item.settledDate))))) &&
    typeof item.settledAmount === 'number' && Number.isFinite(item.settledAmount) && item.settledAmount >= 0 && item.settledAmount <= item.amount &&
    (item.daysTaken === null || (typeof item.daysTaken === 'number' && Number.isFinite(item.daysTaken) && item.daysTaken >= 0)) &&
    (item.kind === 'settled' || item.kind === 'cancelled-deleted')
  );
  if (strict && (valid.length !== value.length || new Set(valid.map((item) => item.id)).size !== valid.length)) return null;
  const normalized: HistoryEntry[] = [];
  for (const item of valid) {
    const payments = normalizePayments(item.payments, strict);
    if (payments === null) return null;
    const priorPaid = payments.reduce((sum, payment) => sum + payment.amount, 0);
    if (strict && (priorPaid >= Number(item.amount) ||
        (item.kind === 'settled' && (item.settledAmount !== item.amount || !item.settledDate)))) return null;
    normalized.push({
      id: item.id as string,
      entryId: item.entryId as string,
      customerId: item.customerId as string | undefined,
      customerName: item.customerName as string | undefined,
      phone: item.phone as string | undefined,
      amount: item.amount as number,
      note: item.note as string,
      takenDate: item.takenDate as string,
      settledDate: item.settledDate as string | null,
      settledAmount: item.settledAmount as number,
      daysTaken: item.daysTaken as number | null,
      kind: item.kind as HistoryEntry['kind'],
      payments,
    });
  }
  return normalized;
}

export function normalizeAppData(value: unknown, strict = true): AppData | null {
  if (!isRecord(value) || !Array.isArray(value.entries) || !Array.isArray(value.customers)) return null;
  const validEntries = value.entries.filter((item): item is Record<string, unknown> => isRecord(item) &&
    typeof item.id === 'string' && item.id.trim().length > 0 && typeof item.customerId === 'string' && item.customerId.trim().length > 0 &&
    typeof item.customerName === 'string' && item.customerName.trim().length > 0 &&
    typeof item.phone === 'string' && (!strict || !item.phone || cleanPhone(item.phone) === item.phone) &&
    typeof item.amount === 'number' && Number.isFinite(item.amount) && item.amount > 0 &&
    typeof item.note === 'string' && typeof item.date === 'string' &&
    (!strict || (isValidLedgerDate(item.date) && item.date <= todayLocal())) &&
    typeof item.createdAt === 'string' && (!strict || Number.isFinite(Date.parse(item.createdAt))) &&
    (item.reminderSentOn === null || item.reminderSentOn === undefined || (typeof item.reminderSentOn === 'string' && (!strict || isValidLedgerDate(item.reminderSentOn))))
  );
  if (strict && (validEntries.length !== value.entries.length || new Set(validEntries.map((item) => item.id)).size !== validEntries.length)) return null;
  const entries: Entry[] = [];
  for (const item of validEntries) {
    const payments = normalizePayments(item.payments, strict);
    if (payments === null) return null;
    entries.push({
      id: item.id as string,
      customerId: item.customerId as string,
      customerName: item.customerName as string,
      phone: item.phone as string,
      amount: item.amount as number,
      note: item.note as string,
      date: item.date as string,
      createdAt: item.createdAt as string,
      reminderSentOn: (item.reminderSentOn as string | null | undefined) ?? null,
      payments,
    });
  }
  const validCustomers = value.customers.filter((item): item is Record<string, unknown> => isRecord(item) &&
    typeof item.id === 'string' && item.id.trim().length > 0 && typeof item.name === 'string' && item.name.trim().length > 0 &&
    typeof item.phone === 'string' && (!strict || !item.phone || cleanPhone(item.phone) === item.phone) &&
    typeof item.createdAt === 'string' && (!strict || Number.isFinite(Date.parse(item.createdAt)))
  );
  if (strict && (validCustomers.length !== value.customers.length || new Set(validCustomers.map((item) => item.id)).size !== validCustomers.length)) return null;
  const customers: Customer[] = [];
  for (const item of validCustomers) {
    const history = normalizeHistory(item.history, strict);
    if (history === null) return null;
    customers.push({
      id: item.id as string,
      name: item.name as string,
      phone: item.phone as string,
      createdAt: item.createdAt as string,
      history: history.map((record) => ({ ...record, customerId: item.id as string, customerName: item.name as string, phone: item.phone as string })),
    });
  }
  const history = normalizeHistory(value.history, strict);
  if (history === null) return null;
  if (strict) {
    const paymentIds = new Set<string>();
    const allPayments = [
      ...entries.flatMap((entry) => entry.payments ?? []),
      ...history.flatMap((record) => record.payments ?? []),
    ];
    for (const payment of allPayments) {
      if (paymentIds.has(payment.id)) return null;
      paymentIds.add(payment.id);
    }
  }
  const knownCustomerIds = new Set(customers.map((customer) => customer.id));
  for (const entry of entries) {
    if (!knownCustomerIds.has(entry.customerId)) {
      customers.push({
        id: entry.customerId,
        name: entry.customerName,
        phone: entry.phone,
        createdAt: entry.createdAt,
        history: [],
      });
      knownCustomerIds.add(entry.customerId);
    }
  }
  for (const record of history) {
    let customer = customers.find((item) => item.history.some((historyRecord) => historyRecord.id === record.id)) ??
      (record.customerId ? customers.find((item) => item.id === record.customerId) : undefined);
    if (!customer && record.customerId) {
      customer = {
        id: record.customerId,
        name: record.customerName ?? 'अनजान',
        phone: record.phone ?? '',
        createdAt: record.settledDate ?? new Date().toISOString(),
        history: [],
      };
      customers.push(customer);
      knownCustomerIds.add(customer.id);
    }
    if (customer) {
      record.customerId = customer.id;
      record.customerName = customer.name;
      record.phone = customer.phone;
      if (!customer.history.some((item) => item.id === record.id)) {
        customer.history.push({ ...record, payments: record.payments?.map((payment) => ({ ...payment })) });
      }
    }
  }
  return {
    language: value.language === 'en' ? 'en' : 'hi',
    version: typeof value.version === 'number' && Number.isFinite(value.version) ? value.version : 1,
    shopName: typeof value.shopName === 'string' ? value.shopName : 'मेरी दुकान',
    shopPhone: typeof value.shopPhone === 'string' ? value.shopPhone : '',
    entries,
    customers,
    history,
  };
}

export function loadData(userId?: string | null): AppData {
  try {
    const raw = localStorage.getItem(dataKey(userId));
    if (!raw) return defaultData();
    return normalizeAppData(JSON.parse(raw), false) ?? defaultData();
  } catch {
    return defaultData();
  }
}

export function saveData(data: AppData, userId?: string | null): boolean {
  try {
    localStorage.setItem(dataKey(userId), JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}

export function addEntry(
  data: AppData,
  input: { name: string; amount: number; phone: string; note: string; date?: string }
): { data: AppData; entry: Entry } {
  const name = input.name.trim();
  const amount = input.amount;
  const date = input.date || todayLocal();
  if (!name) throw new Error('ग्राहक का नाम लिखें।');
  if (name.length > 80) throw new Error('ग्राहक का नाम 80 अक्षरों से छोटा रखें।');
  if (!Number.isFinite(amount) || amount <= 0 || amount >= 100000 || !hasMaxTwoDecimals(amount)) {
    throw new Error('रकम 0 से अधिक और ₹1,00,000 से कम होनी चाहिए (अधिकतम 2 दशमलव)।');
  }
  if (!isValidLedgerDate(date) || date > todayLocal()) throw new Error('एंट्री की तारीख सही चुनें।');

  const next = cloneAppData(data);
  const phone = cleanPhone(input.phone);
  const now = new Date().toISOString();
  const normalizedName = name.toLocaleLowerCase();
  let customer = next.customers.find(
    (item) => item.name.trim().toLocaleLowerCase() === normalizedName && item.phone === phone
  );
  if (!customer && !phone) {
    const sameNameCustomers = next.customers.filter((item) => item.name.trim().toLocaleLowerCase() === normalizedName);
    if (sameNameCustomers.length === 1) customer = sameNameCustomers[0];
  }
  if (!customer) {
    customer = { id: uid(), name, phone, history: [], createdAt: now };
    next.customers.push(customer);
  }

  const entry: Entry = {
    id: uid(),
    customerId: customer.id,
    customerName: name,
    phone: customer.phone || phone,
    amount,
    note: input.note.trim().slice(0, 200),
    date,
    createdAt: now,
    reminderSentOn: null,
  };
  next.entries.push(entry);
  return { data: next, entry };
}

function cloneAppData(data: AppData): AppData {
  return {
    ...data,
    entries: data.entries.map((entry) => ({ ...entry, payments: entry.payments?.map((payment) => ({ ...payment })) })),
    customers: data.customers.map((customer) => ({
      ...customer,
      history: customer.history.map((record) => ({ ...record, payments: record.payments?.map((payment) => ({ ...payment })) })),
    })),
    history: data.history.map((record) => ({ ...record, payments: record.payments?.map((payment) => ({ ...payment })) })),
  };
}

function hasMaxTwoDecimals(value: number): boolean {
  return Math.abs(Math.round(value * 100) - value * 100) < 0.000001;
}

function isValidLedgerDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

// Settlement record for an entry (partial or full): reduce amount or move to history.
export function settleEntry(data: AppData, entryId: string, paidAmount: number): AppData {
  const current = data.entries.find((entry) => entry.id === entryId);
  if (!current || !Number.isFinite(paidAmount) || paidAmount <= 0 ||
      (paidAmount !== current.amount && !hasMaxTwoDecimals(paidAmount)) || paidAmount > current.amount) return data;

  const next = cloneAppData(data);
  const idx = next.entries.findIndex((entry) => entry.id === entryId);
  const entry = next.entries[idx];
  if (paidAmount === entry.amount) {
    next.entries.splice(idx, 1);
    const days = Math.max(0, Math.round((Date.now() - new Date(entry.date + 'T00:00:00').getTime()) / 86400000));
    const previousPayments = entry.payments ?? [];
    const originalAmount = Number((entry.amount + previousPayments.reduce((sum, payment) => sum + payment.amount, 0)).toFixed(6));
    const rec: HistoryEntry = {
      id: uid(),
      entryId: entry.id,
      customerId: entry.customerId,
      customerName: entry.customerName,
      phone: entry.phone,
      amount: originalAmount,
      note: entry.note,
      takenDate: entry.date,
      settledDate: new Date().toISOString(),
      settledAmount: originalAmount,
      daysTaken: days,
      kind: 'settled',
      payments: previousPayments.map((payment) => ({ ...payment })),
    };
    next.history.unshift(rec);
    const customer = next.customers.find((item) => item.id === entry.customerId);
    if (customer) customer.history.unshift({ ...rec, payments: rec.payments?.map((payment) => ({ ...payment })) });
  } else {
    const payment: PaymentRecord = { id: uid(), amount: paidAmount, paidAt: new Date().toISOString() };
    entry.payments = [...(entry.payments ?? []), payment];
    entry.amount = Number((entry.amount - paidAmount).toFixed(6));
    entry.reminderSentOn = null;
  }
  return next;
}

export function mergeEntries(data: AppData, entryIds: string[]): AppData {
  const ids = [...new Set(entryIds)];
  if (ids.length < 2) return data;
  const selected = data.entries.filter((entry) => ids.includes(entry.id));
  if (selected.length !== ids.length || new Set(selected.map((entry) => entry.customerId)).size !== 1) return data;
  if (selected.some((entry) => !Number.isFinite(entry.amount) || entry.amount <= 0)) return data;

  const next = cloneAppData(data);
  const selectedIds = new Set(ids);
  const selectedCopies = next.entries.filter((entry) => selectedIds.has(entry.id));
  const total = Number(selectedCopies.reduce((sum, entry) => sum + entry.amount, 0).toFixed(6));
  if (!Number.isFinite(total) || total <= 0) return data;
  const keep = selectedCopies.reduce((oldest, entry) => entry.date <= oldest.date ? entry : oldest);
  const otherNotes = selectedCopies.filter((entry) => entry.id !== keep.id).map((entry) => entry.note.trim()).filter(Boolean);
  keep.amount = total;
  keep.payments = selectedCopies.flatMap((entry) => entry.payments ?? []).map((payment) => ({ ...payment }));
  keep.note = [keep.note.trim(), ...otherNotes].filter(Boolean).join(' | ').slice(0, 200);
  next.entries = next.entries.filter((entry) => !selectedIds.has(entry.id) || entry.id === keep.id);
  return next;
}

export function cancelEntry(data: AppData, entryId: string): AppData {
  const next = cloneAppData(data);
  const idx = next.entries.findIndex((entry) => entry.id === entryId);
  if (idx === -1) return data;
  const entry = next.entries[idx];
  next.entries.splice(idx, 1);
  const days = Math.max(0, Math.round((Date.now() - new Date(entry.date + 'T00:00:00').getTime()) / 86400000));
  const previousPayments = entry.payments ?? [];
  const originalAmount = Number((entry.amount + previousPayments.reduce((sum, payment) => sum + payment.amount, 0)).toFixed(6));
  const rec: HistoryEntry = {
    id: uid(),
    entryId: entry.id,
    customerId: entry.customerId,
    customerName: entry.customerName,
    phone: entry.phone,
    amount: originalAmount,
    note: entry.note,
    takenDate: entry.date,
    settledDate: new Date().toISOString(),
    settledAmount: originalAmount,
    daysTaken: days,
    kind: 'settled',
    payments: previousPayments.map((payment) => ({ ...payment })),
  };
  next.history.unshift(rec);
  const customer = next.customers.find((item) => item.id === entry.customerId);
  if (customer) customer.history.unshift({ ...rec, payments: rec.payments?.map((payment) => ({ ...payment })) });
  return next;
}

export function deleteEntry(data: AppData, entryId: string): AppData {
  if (!data.entries.some((entry) => entry.id === entryId)) return data;
  const next = cloneAppData(data);
  next.entries = next.entries.filter((entry) => entry.id !== entryId);
  return next;
}

export function reopenEntry(data: AppData, historyId: string): AppData {
  const record = data.history.find((item) => item.id === historyId);
  if (!record) return data;
  const next = cloneAppData(data);
  const idx = next.history.findIndex((item) => item.id === historyId);
  next.history.splice(idx, 1);
  let customer = next.customers.find((item) =>
    item.id === record.customerId || item.history.some((history) => history.id === historyId)
  );
  if (customer) {
    customer.history = customer.history.filter((history) => history.id !== historyId);
  } else {
    customer = {
      id: record.customerId ?? uid(),
      name: record.customerName ?? 'अनजान',
      phone: record.phone ?? '',
      history: [],
      createdAt: new Date().toISOString(),
    };
    next.customers.push(customer);
  }
  const remainingAmount = Number((record.amount - (record.payments ?? []).reduce((sum, payment) => sum + payment.amount, 0)).toFixed(6));
  if (!Number.isFinite(remainingAmount) || remainingAmount <= 0) return data;
  const entry: Entry = {
    id: uid(),
    customerId: customer.id,
    customerName: customer.name,
    phone: customer.phone,
    amount: remainingAmount,
    note: record.note,
    date: record.takenDate,
    createdAt: new Date().toISOString(),
    reminderSentOn: null,
    payments: (record.payments ?? []).map((payment) => ({ ...payment })),
  };
  next.entries.push(entry);
  return next;
}

export function updateEntry(
  data: AppData,
  entryId: string,
  patch: Partial<Pick<Entry, 'amount' | 'phone' | 'note' | 'date' | 'customerName'>>
): AppData {
  const current = data.entries.find((entry) => entry.id === entryId);
  if (!current) return data;
  if (patch.amount !== undefined && (!Number.isFinite(patch.amount) || patch.amount <= 0 ||
      (patch.amount !== current.amount && !hasMaxTwoDecimals(patch.amount)))) return data;
  if (patch.date !== undefined && (!isValidLedgerDate(patch.date) || patch.date > todayLocal())) return data;

  const next = cloneAppData(data);
  const entry = next.entries.find((item) => item.id === entryId)!;
  if (patch.phone !== undefined) entry.phone = cleanPhone(patch.phone);
  if (patch.amount !== undefined) entry.amount = patch.amount;
  if (patch.date !== undefined) entry.date = patch.date;
  if (patch.note !== undefined) entry.note = patch.note.trim().slice(0, 200);
  if (patch.customerName !== undefined && patch.customerName.trim()) entry.customerName = patch.customerName.trim().slice(0, 80);
  return next;
}

export function updateCustomerPhone(data: AppData, customerId: string, phone: string): AppData {
  const normalized = phone.trim() ? cleanPhone(phone) : '';
  if (phone.trim() && !normalized) return data;
  const next = cloneAppData(data);
  const customer = next.customers.find((item) => item.id === customerId);
  if (!customer) return data;
  customer.phone = normalized;
  const customerHistoryIds = new Set(customer.history.map((record) => record.id));
  customer.history = customer.history.map((record) => ({
    ...record,
    customerId,
    customerName: customer.name,
    phone: normalized,
    payments: record.payments?.map((payment) => ({ ...payment })),
  }));
  next.history = next.history.map((record) =>
    record.customerId === customerId || customerHistoryIds.has(record.id)
      ? { ...record, customerId, customerName: customer.name, phone: normalized }
      : record
  );
  next.entries.filter((entry) => entry.customerId === customerId).forEach((entry) => {
    entry.phone = normalized;
  });
  return next;
}

export function findMatches(data: AppData, nameQuery: string, phoneQuery: string): Customer[] {
  const nameQ = nameQuery.trim().toLowerCase();
  const rawPhoneQuery = phoneQuery.trim();
  let phoneQ = rawPhoneQuery.replace(/\D/g, '');
  if (/^0091/.test(phoneQ)) phoneQ = phoneQ.slice(4);
  else if (/^(?:\+91|91[\s-])/.test(rawPhoneQuery) || (phoneQ.length === 12 && phoneQ.startsWith('91'))) phoneQ = phoneQ.slice(2);
  else if (phoneQ.length === 11 && phoneQ.startsWith('0')) phoneQ = phoneQ.slice(1);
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
    return Math.round((today.getTime() - taken.getTime()) / 86400000) >= 4;
  });
}

// Sort: red (days >= 4) on top with highest days first, then by date desc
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
    const ra = da >= 4 ? 1 : 0;
    const rb = db >= 4 ? 1 : 0;
    if (ra !== rb) return rb - ra;
    if (ra === 1) return db - da;
    return da - db;
  });
}

export function customerActiveSummary(data: AppData, customerId: string): { count: number; total: number } {
  const rel = data.entries.filter((e) => e.customerId === customerId);
  return { count: rel.length, total: rel.reduce((s, e) => s + e.amount, 0) };
}

