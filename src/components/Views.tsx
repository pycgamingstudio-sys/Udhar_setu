import { tr, locale } from '@/lib/language';
import { useState, useMemo } from 'react';
import { Search, CircleAlert, ClipboardList, CheckCheck, SearchX, Undo2 } from 'lucide-react';
import type { AppData, Entry, Filter } from '@/types';
import { formatRupee, daysOld, isRed } from '@/lib/format';
import { sortEntries, redEntries } from '@/lib/store';
import EntryCard from '@/components/EntryCard';

interface Props {
  data: AppData;
  todayKey: string;
  onWhatsApp: (e: Entry) => void;
  onCall: (e: Entry) => void;
  onCancel: (e: Entry) => void;
  onEdit: (e: Entry) => void;
  onPartial: (e: Entry) => void;
  onMerge: (e: Entry) => void;
}

const filters: Array<{ id: Filter['type']; label: string }> = [
  { id: 'all', label: "सब" },
  { id: 'red', label: "लाल अलर्ट (4+ दिन)" },
  { id: 'recent', label: "हाल के" },
];

export function ActiveView({ data, todayKey, onWhatsApp, onCall, onCancel, onEdit, onPartial, onMerge }: Props) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter['type']>('all');

  const sorted = useMemo(() => sortEntries(data.entries), [data.entries, todayKey]);
  const red = useMemo(() => redEntries(data), [data, todayKey]);
  const redAmount = red.reduce((s, e) => s + e.amount, 0);
  const total = data.entries.reduce((s, e) => s + e.amount, 0);
  const uniqueCustomers = new Set(data.entries.map((e) => e.customerId)).size;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = sorted;
    if (filter === 'red') list = list.filter((e) => isRed(daysOld(e.date)));
    if (filter === 'recent') list = list.filter((e) => daysOld(e.date) <= 2);
    if (q) {
      list = list.filter((e) => {
        if (e.customerName.toLowerCase().includes(q)) return true;
        if (q.replace(/\D/g, '').length >= 2 && e.phone.includes(q.replace(/\D/g, ''))) return true;
        if (String(e.amount).includes(q)) return true;
        return false;
      });
    }
    return list;
  }, [sorted, filter, query, todayKey]);

  return (
    <div className="space-y-4">
      <div className="bg-gradient-to-br from-blue-700 to-blue-600 rounded-3xl p-5 text-white shadow-lg">
        <p className="text-blue-100 text-sm font-medium">{tr(tr("कुल चल रहा उधार"))}</p>
        <p className="text-4xl font-extrabold mt-1 tracking-tight">{formatRupee(total)}</p>
        <div className="grid grid-cols-2 gap-3 mt-4">
          <div className="bg-white/15 backdrop-blur rounded-2xl px-4 py-3">
            <p className="text-blue-100 text-xs">{tr(tr("ग्राहक"))}</p>
            <p className="text-xl font-bold">{uniqueCustomers}</p>
          </div>
          <div className={`rounded-2xl px-4 py-3 ${red.length ? 'bg-red-500/90' : 'bg-white/15 backdrop-blur'}`}>
            <p className="text-xs text-white/90">{tr(tr("लाल अलर्ट (4+ दिन)"))}</p>
            <p className="text-xl font-bold">{red.length} · {formatRupee(redAmount)}</p>
          </div>
        </div>
      </div>

      <div className="relative">
        <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={tr(tr("नाम, नंबर के आखिरी अंक, या रकम से खोजें"))}
          className="w-full border border-slate-300 rounded-2xl pl-11 pr-4 py-3 text-base bg-white focus:ring-2 focus:ring-blue-600 outline-none"
        />
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        {filters.map((f) => (
          <button
            key={f.id}
            onClick={() => setFilter(f.id)}
            className={`shrink-0 px-4 py-2 rounded-full text-sm font-semibold border transition ${
              filter === f.id ? 'bg-blue-700 text-white border-blue-700' : 'bg-white text-slate-600 border-slate-300'
            }`}
          >
            {tr(f.label)}
            {f.id === 'red' && red.length > 0 && (
              <span className={`ml-1.5 text-xs font-bold ${filter === f.id ? 'text-red-200' : 'text-red-600'}`}>{red.length}</span>
            )}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        data.entries.length === 0 ? (
          <div className="text-center py-14 px-4">
            <div className="text-6xl mb-3">🎉</div>
            <p className="text-2xl font-extrabold text-slate-800">{tr(tr("सब क्लियर!"))}</p>
            <p className="text-slate-500 mt-1">{tr(tr("कोई उधार बाकी नहीं है। शुभकामनाएं!"))}</p>
          </div>
        ) : (
          <div className="text-center py-10 text-slate-500 flex flex-col items-center gap-2">
            <SearchX size={32} />
            <p>{tr(tr("कुछ नहीं मिला — खोज या फिल्टर बदलें"))}</p>
          </div>
        )
      ) : (
        <div className="space-y-3">
          {filtered.map((entry) => (
            <EntryCard
              key={entry.id}
              entry={entry}
              data={data}
              onWhatsApp={onWhatsApp}
              onCall={onCall}
              onCancel={onCancel}
              onEdit={onEdit}
              onPartial={onPartial}
              onMerge={onMerge}
            />
          ))}
        </div>
      )}

      {data.entries.length > 0 && filtered.length > 0 && (
        <p className="text-xs text-slate-400 text-center pt-2 flex items-center justify-center gap-1">
          <CircleAlert size={12} /> {tr("4 दिन से ज़्यादा पुराना उधार अपने आप लाल में सबसे ऊपर आ जाता है")}
        </p>
      )}
      <div className="h-2" />
    </div>
  );
}

export function HistoryView({ data, onReopen }: { data: AppData; onReopen: (historyId: string) => void }) {
  const [reopenId, setReopenId] = useState<string | null>(null);
  const weeklySettled = data.history.filter((h) => {
    if (h.kind === 'cancelled-deleted' || !h.settledDate) return false;
    const age = Date.now() - new Date(h.settledDate).getTime();
    return age >= 0 && age < 7 * 86400000;
  }).length;
  const allPartialPayments = [
    ...data.entries.flatMap((entry) => entry.payments ?? []),
    ...data.history.flatMap((record) => record.payments ?? []),
  ];
  const weeklyPartial = allPartialPayments.filter((payment) => {
    const age = Date.now() - new Date(payment.paidAt).getTime();
    return age >= 0 && age < 7 * 86400000;
  }).length;
  const weeklyPaidCount = weeklySettled + weeklyPartial;
  const weeklyNew = data.entries.filter((entry) => {
    const age = Date.now() - new Date(entry.createdAt).getTime();
    return age >= 0 && age < 7 * 86400000;
  }).length;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs text-slate-500 flex items-center gap-1"><ClipboardList size={12} /> {tr(tr("इस हफ्ते नए उधार"))}</p>
          <p className="text-2xl font-extrabold text-blue-700">{weeklyNew}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs text-slate-500 flex items-center gap-1"><CheckCheck size={12} /> {tr(tr("इस हफ्ते जमा / कैंसिल"))}</p>
          <p className="text-2xl font-extrabold text-green-700">{weeklyPaidCount}</p>
        </div>
      </div>

      {data.history.length === 0 ? (
        <div className="text-center py-14 px-4">
          <div className="text-5xl mb-3">📖</div>
          <p className="text-xl font-bold text-slate-800">{tr(tr("अभी कोई इतिहास नहीं"))}</p>
          <p className="text-slate-500 mt-1 text-sm">{tr(tr("चुकाया या कैंसिल किया उधार यहाँ दिखेगा।"))}</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {data.history.map((h) => {
            const cust = data.customers.find((c) => c.history.some((x) => x.id === h.id));
            return (
              <div key={h.id} className="bg-white border border-slate-200 rounded-2xl p-4">
                <div className="flex justify-between items-start gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 truncate">{cust?.name ?? h.customerName ?? '—'}</p>
                    <p className="text-xs text-slate-500">
                      {h.amount ? `${formatRupee(h.amount)} ${tr('का उधार')}` : tr('एंट्री')} · {h.settledDate ? new Date(h.settledDate).toLocaleDateString(locale(), { day: 'numeric', month: 'short' }) : ''} · {h.daysTaken != null ? `${h.daysTaken} दिन में` : ''}
                    </p>
                    {h.payments?.length ? (
                      <p className="text-xs text-emerald-700 mt-0.5">
                        {tr("पहले जमा")}: {formatRupee(h.payments.reduce((sum, payment) => sum + payment.amount, 0))} · {h.payments.length} {tr("आंशिक भुगतान")}
                      </p>
                    ) : null}
                    {h.note && <p className="text-xs text-slate-400 mt-0.5">{h.note}</p>}
                  </div>
                  <div className="text-right shrink-0">
                    <p className={`font-extrabold ${h.kind === 'cancelled-deleted' ? 'text-slate-400 line-through' : 'text-green-700'}`}>
                      {h.kind === 'cancelled-deleted' ? tr("डिलीट") : formatRupee(h.settledAmount)}
                    </p>
                    {h.kind !== 'cancelled-deleted' && (
                      <button onClick={() => setReopenId(h.id)} className="text-xs text-blue-700 font-semibold underline underline-offset-2 mt-1 flex items-center gap-1 ml-auto">
                        <Undo2 size={11} /> {tr("दोबारा खोलें")}
                      </button>
                    )}
                  </div>
                </div>
                {reopenId === h.id && (
                  <div className="mt-3 rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm">
                    <p className="font-semibold">{tr(tr("क्या यह उधार फिर से चालू करना है?"))}</p>
                    <p className="text-xs mt-1">{tr(tr("यह हिस्ट्री से हटकर चालू उधार में जाएगा।"))}</p>
                    <div className="flex gap-2 mt-2">
                      <button onClick={() => setReopenId(null)} className="flex-1 rounded-lg border px-3 py-2">{tr(tr("वापस"))}</button>
                      <button onClick={() => { onReopen(h.id); setReopenId(null); }} className="flex-1 rounded-lg bg-blue-700 text-white px-3 py-2">{tr(tr("हाँ, खोलें"))}</button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
