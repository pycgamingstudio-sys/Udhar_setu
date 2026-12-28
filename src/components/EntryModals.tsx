import { tr } from '@/lib/language';
import { useState } from 'react';
import { X, AlertTriangle } from 'lucide-react';
import type { Entry, AppData } from '@/types';
import { formatRupee, parseAmountInput, cleanPhone, todayLocal, daysOld } from '@/lib/format';
import { cancelEntry, deleteEntry, updateEntry, updateCustomerPhone, mergeEntries, settleEntry } from '@/lib/store';

interface BaseProps {
  entry: Entry;
  data: AppData;
  onClose: () => void;
  onCommit: (data: AppData, message: string) => boolean | void;
}

export function CancelModal({ entry, data, onClose, onCommit, onCancelled }: BaseProps & { onCancelled: () => void }) {
  const [deleteMode, setDeleteMode] = useState(false);
  return (
    <ModalShell title={deleteMode ? tr("गलत एंट्री हटाएँ?") : tr("उधार कैंसिल करें?")} onClose={onClose}>
      <div className="bg-red-50 border border-red-200 rounded-2xl p-3 text-sm text-red-800 mb-4 flex items-start gap-2">
        <AlertTriangle size={18} className="shrink-0 mt-0.5" />
        <span>
          <b>{entry.customerName}</b> · {formatRupee(entry.amount)} {tr('बाकी')}
          <br />
          {deleteMode
            ? tr("यह एंट्री पूरी तरह हट जाएगी और हिस्ट्री में नहीं जाएगी। पहले जमा हुए पैसे का रिकॉर्ड भी हट जाएगा।")
            : tr("कैंसिल करने पर बाकी उधार चुकाया हुआ मानकर हिस्ट्री में जाएगा। पैसे मिले हों तो वापस जाकर टिक बटन इस्तेमाल करें।")}
        </span>
      </div>
      <div className="flex gap-2">
        <button onClick={deleteMode ? () => setDeleteMode(false) : onClose} className="flex-1 py-3 rounded-2xl border border-slate-300 font-semibold text-slate-600">{tr(tr("वापस"))}</button>
        <button
          onClick={() => {
            const next = deleteMode ? deleteEntry(data, entry.id) : cancelEntry(data, entry.id);
            if (onCommit(next, deleteMode ? tr("गलत एंट्री हटाई गई") : tr("एंट्री कैंसिल हुई")) === false) return;
            onClose();
            if (!deleteMode) onCancelled();
          }}
          className="flex-1 py-3 rounded-2xl bg-red-600 text-white font-bold active:scale-[0.98] transition"
        >
          {deleteMode ? tr("हाँ, एंट्री हटाएँ") : tr("हाँ, कैंसिल करें")}
        </button>
      </div>
      {!deleteMode && (
        <button onClick={() => setDeleteMode(true)} className="w-full mt-3 text-sm text-slate-500 underline underline-offset-2">
          {tr('गलती से बनी एंट्री हटाएँ')}
        </button>
      )}
    </ModalShell>
  );
}

export function EditModal({ entry, data, onClose, onCommit }: BaseProps) {
  const [amount, setAmount] = useState(String(entry.amount));
  const [phone, setPhone] = useState(entry.phone);
  const [note, setNote] = useState(entry.note);
  const [date, setDate] = useState(entry.date);
  const [error, setError] = useState('');

  const save = () => {
    const amt = parseAmountInput(amount);
    if (amt == null || amt <= 0 || (amt !== entry.amount && Math.abs(Math.round(amt * 100) - amt * 100) >= 0.000001)) {
      setError(tr("रकम सही लिखें (0 से अधिक और अधिकतम 2 दशमलव)।"));
      return;
    }
    if (!date || date > todayLocal()) { setError(tr("सही तारीख चुनें।")); return; }
    if (phone.trim() && !cleanPhone(phone)) { setError(tr("सही 10 अंकों का मोबाइल नंबर लिखें।")); return; }
    let next = updateEntry(data, entry.id, { amount: amt, phone: cleanPhone(phone), note: note.trim(), date });
    const cust = data.customers.find((c) => c.id === entry.customerId);
    if (cust && cleanPhone(phone) !== cust.phone) next = updateCustomerPhone(next, entry.customerId, phone);
    if (next === data) { setError(tr("एंट्री अपडेट नहीं हो सकी। दोबारा जाँचें।")); return; }
    if (onCommit(next, tr("एंट्री अपडेट हो गई")) === false) { setError(tr("डिवाइस में जगह नहीं है; एंट्री सेव नहीं हुई।")); return; }
    onClose();
  };

  return (
    <ModalShell title={tr(tr("एंट्री बदलें"))} onClose={onClose}>
      <div className="space-y-3">
        <LabeledInput label={tr("रकम (₹)")} value={amount} onChange={setAmount} inputMode="decimal" />
        <LabeledInput label={tr("मोबाइल नंबर")} value={phone} onChange={setPhone} inputMode="tel" placeholder={tr(tr("नया नंबर"))} />
        <LabeledInput label={tr("नोट")} value={note} onChange={setNote} />
        {error && <p role="alert" className="text-sm text-red-600 font-semibold">{error}</p>}
        <div>
          <label className="text-xs font-semibold text-slate-500 block mb-1">{tr(tr("तारीख (Backdated भी चुन सकते हैं)"))}</label>
          <input type="date" value={date} max={todayLocal()} onChange={(e) => setDate(e.target.value)} className="w-full border border-slate-300 rounded-2xl px-4 py-3 text-base focus:ring-2 focus:ring-blue-600 outline-none" />
          <p className="text-xs text-slate-500 mt-1">{daysOld(date)} {tr('दिन पुराना होगा')}</p>
        </div>
      </div>
      <button onClick={save} className="w-full mt-4 py-3.5 rounded-2xl bg-blue-700 text-white font-bold active:scale-[0.98] transition">{tr(tr("सेव करें"))}</button>
    </ModalShell>
  );
}

export function PartialModal({ entry, data, onClose, onCommit }: BaseProps) {
  const [amount, setAmount] = useState('');
  const amt = parseAmountInput(amount) ?? 0;
  const remaining = entry.amount - amt;
  const valid = Number.isFinite(amt) && amt > 0 && amt <= entry.amount && (amt === entry.amount || Math.abs(Math.round(amt * 100) - amt * 100) < 0.000001);

  return (
    <ModalShell title={tr(tr("पैसा जमा हुआ"))} onClose={onClose}>
      <p className="text-sm text-slate-600 mb-3">
        <b>{entry.customerName}</b> का कुल {formatRupee(entry.amount)} {tr('बाकी')} है। कितना जमा हुआ?
      </p>
      <LabeledInput label={tr("जमा रकम (₹)")} value={amount} onChange={setAmount} inputMode="decimal" autoFocus />
      {amt > 0 && (
        <p className={`text-sm mt-2 font-semibold ${remaining <= 0 ? 'text-green-700' : 'text-slate-600'}`}>
          {remaining <= 0 ? tr("पूरा हिसाब चुक! ✅") : `बाकी रहेगा: ${formatRupee(remaining)}`}
        </p>
      )}
      <div className="flex gap-2 mt-4">
        <button
          onClick={() => { setAmount(String(entry.amount)); }}
          className="flex-1 py-2.5 rounded-xl border border-slate-300 font-semibold text-slate-600 text-sm"
        >
          {tr('पूरा जमा')} ({formatRupee(entry.amount)})
        </button>
        <button
          onClick={() => { setAmount(String(Math.round(entry.amount / 2))); }}
          className="flex-1 py-2.5 rounded-xl border border-slate-300 font-semibold text-slate-600 text-sm"
        >
          {tr('आधा')} ({formatRupee(entry.amount / 2)})
        </button>
      </div>
      <button
        onClick={() => { if (onCommit(settleEntry(data, entry.id, amt), amt >= entry.amount ? `${formatRupee(entry.amount)} पूरा वसूल!` : `${formatRupee(amt)} जमा, ${formatRupee(remaining)} बाकी`) === false) return; onClose(); }}
        disabled={!valid}
        className="w-full mt-4 py-3.5 rounded-2xl bg-emerald-600 text-white font-bold disabled:opacity-40 active:scale-[0.98] transition"
      >
        {tr('जमा दर्ज करें')}
      </button>
    </ModalShell>
  );
}

export function MergeModal({ entry, data, onClose, onCommit }: BaseProps) {
  const all = data.entries.filter((e) => e.customerId === entry.customerId);
  const [selectedIds, setSelectedIds] = useState<string[]>(all.map((e) => e.id));
  const total = all.filter((e) => selectedIds.includes(e.id)).reduce((s, e) => s + e.amount, 0);

  const toggle = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <ModalShell title={tr(tr("एंट्री जोड़ें (Merge)"))} onClose={onClose}>
      <p className="text-sm text-slate-600 mb-3">
        <b>{entry.customerName}</b> {tr('की अलग-अलग एंट्री एक में जोड़ दें — हिसाब साफ रहेगा। सबसे पुरानी तारीख की उम्र गिनी जाएगी।')}
      </p>
      <div className="space-y-2">
        {all.map((e) => (
          <label key={e.id} className={`flex items-center gap-3 p-3 rounded-2xl border cursor-pointer transition ${selectedIds.includes(e.id) ? 'border-blue-600 bg-blue-50' : 'border-slate-200'}`}>
            <input type="checkbox" checked={selectedIds.includes(e.id)} onChange={() => toggle(e.id)} className="w-5 h-5 accent-blue-700" />
            <span className="flex-1 text-sm font-semibold text-slate-800">{formatRupee(e.amount)}</span>
            <span className="text-xs text-slate-500">{e.date}</span>
          </label>
        ))}
      </div>
      <p className="text-sm font-bold text-slate-800 mt-3">{tr('कुल')}: {formatRupee(total)}</p>
      <button
        onClick={() => { if (onCommit(mergeEntries(data, selectedIds), `${selectedIds.length} एंट्री जोड़कर ${formatRupee(total)} बनी`) === false) return; onClose(); }}
        disabled={selectedIds.length < 2}
        className="w-full mt-4 py-3.5 rounded-2xl bg-blue-700 text-white font-bold disabled:opacity-40 active:scale-[0.98] transition"
      >
        {tr('जोड़ें')}
      </button>
    </ModalShell>
  );
}

function ModalShell({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-3 sm:p-4 overflow-y-auto overscroll-contain" role="dialog" aria-modal="true">
      <div className="bg-white w-full sm:max-w-md rounded-3xl p-5 shadow-2xl max-h-[92dvh] overflow-y-auto overscroll-contain">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-slate-900">{title}</h3>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-slate-100 text-slate-400" aria-label={tr(tr("बंद करें"))}>
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function LabeledInput({ label, value, onChange, inputMode, placeholder, autoFocus }: { label: string; value: string; onChange: (v: string) => void; inputMode?: 'decimal' | 'tel' | 'text'; placeholder?: string; autoFocus?: boolean }) {
  return (
    <div>
      <label className="text-xs font-semibold text-slate-500 block mb-1">{label}</label>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        inputMode={inputMode}
        placeholder={placeholder}
        autoFocus={autoFocus}
        className="w-full border border-slate-300 rounded-2xl px-4 py-3 text-base focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none"
      />
    </div>
  );
}
