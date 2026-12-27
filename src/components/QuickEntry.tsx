import { tr } from '@/lib/language';
import { useState, useRef, useEffect } from 'react';
import { Plus, CalendarDays, AlertTriangle } from 'lucide-react';
import type { AppData, Customer } from '@/types';
import { addEntry, findMatches, customerActiveSummary } from '@/lib/store';
import { cleanPhone, formatRupee, parseAmountInput, todayLocal } from '@/lib/format';
import MatchList, { HistoryBanner } from '@/components/MatchList';

interface Props {
  data: AppData;
  todayKey: string;
  onCommit: (data: AppData, message: string) => boolean | void;
}

export default function QuickEntry({ data, todayKey, onCommit }: Props) {
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState('');
  const [backdated, setBackdated] = useState(false);
  const [date, setDate] = useState(todayLocal());
  const [selected, setSelected] = useState<Customer | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false); // duplicate tap guard
  const amountRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const noteRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (selected) amountRef.current?.focus();
  }, [selected]);

  useEffect(() => {
    setDate(todayLocal());
  }, [todayKey]);

  const matches = findMatches(data, name, phone).filter((c) => c.id !== selected?.id);
  const showMatches = !selected && (name.trim().length >= 2 || phone.replace(/\D/g, '').length >= 3);

  const pickCustomer = (c: Customer) => {
    setSelected(c);
    setName(c.name);
    setPhone(c.phone);
    setError('');
  };

  const existingActive = selected ? customerActiveSummary(data, selected.id) : null;

  const submit = () => {
    if (busy) return;
    const amt = parseAmountInput(amount);
    if (!name.trim()) { setError(tr("ग्राहक का नाम लिखें")); return; }
    if (amt == null || amt <= 0 || Math.abs(Math.round(amt * 100) - amt * 100) >= 0.000001) { setError(tr("सही रकम लिखें (0 या माइनस नहीं, अधिकतम 2 दशमलव)")); return; }
    if (amt >= 100000) { setError(tr("इतनी बड़ी रकम? फिर से जांचें")); return; }

    setBusy(true);
    setError('');
    // Fresh data ref in case list changed
    let result: ReturnType<typeof addEntry>;
    try {
      result = addEntry(data, { name: name.trim(), amount: amt, phone, note, date: backdated ? date : undefined });
    } catch (cause) {
      setError(cause instanceof Error ? tr(cause.message) : tr("एंट्री सेव नहीं हो सकी।"));
      setBusy(false);
      return;
    }
    const label = backdated && date !== todayLocal() ? `${formatRupee(amt)} · ${tr('पुरानी एंट्री जोड़ी गई')}` : `${formatRupee(amt)} · ${tr('उधार एंट्री जोड़ी गई')}`;
    if (onCommit(result.data, label) === false) {
      setError(tr("एंट्री सेव नहीं हुई। जगह खाली करके दोबारा कोशिश करें।"));
      setBusy(false);
      return;
    }
    setName('');
    setAmount('');
    setPhone('');
    setNote('');
    setSelected(null);
    setBackdated(false);
    setDate(todayLocal());
    setTimeout(() => setBusy(false), 400);
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-4">
      <h2 className="font-bold text-slate-900 mb-3 flex items-center gap-2">
        <Plus size={18} className="text-blue-700" /> {tr('नया उधार जोड़ें')}
      </h2>

      {selected && <div className="mb-3"><HistoryBanner data={data} customerId={selected.id} /></div>}

      {existingActive && existingActive.count > 0 && (
        <div className="mb-3 bg-orange-50 border border-orange-300 rounded-2xl p-3 text-sm flex items-start gap-2">
          <AlertTriangle size={18} className="text-orange-600 shrink-0 mt-0.5" />
          <span className="text-orange-800">
            <b>{tr('इस ग्राहक का पहले से उधार चल रहा है:')} {formatRupee(existingActive.total)}</b> ({existingActive.count} {tr('एंट्री')}) {tr('यह नई एंट्री अलग से जोड़ी जाएगी — उधार की उम्र अलग ट्रैक होगी।')}
          </span>
        </div>
      )}

      <div className="space-y-2.5">
        <div>
          <input
            value={name}
            onChange={(e) => { const value = e.target.value; setName(value); if (selected && value.trim().toLocaleLowerCase() !== selected.name.toLocaleLowerCase()) setSelected(null); setError(''); }}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); amountRef.current?.focus(); } }}
            placeholder={tr(tr("ग्राहक का नाम (आवाज़ से टाइप भी कर सकते हैं)"))}
            className="w-full border border-slate-300 rounded-2xl px-4 py-3 text-base focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none"
            autoComplete="off"
            maxLength={80}
            inputMode="text"
          />
          {showMatches && matches.length > 0 && <MatchList matches={matches} data={data} onPick={pickCustomer} />}
        </div>

        <input
          ref={amountRef}
          value={amount}
          onChange={(e) => { setAmount(e.target.value); setError(''); }}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); phoneRef.current?.focus(); } }}
          placeholder={tr(tr("रकम (₹)"))}
          className="w-full border border-slate-300 rounded-2xl px-4 py-3 text-lg font-bold focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none"
          inputMode="decimal"
          type="text"
          autoComplete="off"
        />
        {amount && parseAmountInput(amount) != null && parseAmountInput(amount)! > 0 && (
          <p className="text-xs text-slate-500 -mt-1 px-1">{formatRupee(parseAmountInput(amount)!)}</p>
        )}

        <input
          ref={phoneRef}
          value={phone}
          onChange={(e) => { const value = e.target.value; setPhone(value); if (selected && cleanPhone(value) !== selected.phone) setSelected(null); setError(''); }}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); noteRef.current?.focus(); } }}
          placeholder={tr(tr("मोबाइल नंबर (optional — न हो तो छोड़ दें)"))}
          className="w-full border border-slate-300 rounded-2xl px-4 py-3 text-base focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none"
          inputMode="tel"
          type="tel"
          autoComplete="off"
        />
        {phone && cleanPhone(phone) === '' && (
          <p className="text-xs text-orange-600 -mt-1 px-1">{tr(tr("नंबर पूरा नहीं लग रहा — फिर भी सेव कर सकते हैं"))}</p>
        )}

        <input
          ref={noteRef}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); submit(); } }}
          placeholder={tr(tr("सामान / नोट (optional)"))}
          className="w-full border border-slate-300 rounded-2xl px-4 py-3 text-base focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none"
          autoComplete="off"
        />

        {backdated && (
          <div className="flex items-center gap-2">
            <CalendarDays size={18} className="text-blue-700" />
            <input
              type="date"
              value={date}
              max={todayLocal()}
              onChange={(e) => setDate(e.target.value)}
              className="border border-slate-300 rounded-2xl px-4 py-2.5 text-base focus:ring-2 focus:ring-blue-600 outline-none"
            />
          </div>
        )}

        {error && <p className="text-sm text-red-600 font-semibold px-1">{error}</p>}

        <div className="flex gap-2">
          <button
            onClick={submit}
            disabled={busy}
            className="flex-1 bg-blue-700 text-white font-bold text-lg rounded-2xl py-3.5 hover:bg-blue-800 active:scale-[0.98] transition disabled:opacity-60"
          >
            {tr('उधार जोड़ें')}
          </button>
          <button
            onClick={() => setBackdated(!backdated)}
            className={`px-4 rounded-2xl border font-semibold text-sm transition ${
              backdated ? 'bg-blue-50 border-blue-600 text-blue-700' : 'border-slate-300 text-slate-600'
            }`}
            title={tr(tr("पुरानी तारीख की एंट्री"))}
          >
            <CalendarDays size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
