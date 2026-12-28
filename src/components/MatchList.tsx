import { tr } from '@/lib/language';
import { useState } from 'react';
import { User, UserCheck, AlertTriangle, History, Phone } from 'lucide-react';
import type { AppData, Customer } from '@/types';
import { formatRupee, maskPhone } from '@/lib/format';
import { customerActiveSummary } from '@/lib/store';

interface Props {
  matches: Customer[];
  data: AppData;
  onPick: (c: Customer) => void;
}

export default function MatchList({ matches, data, onPick }: Props) {
  if (!matches.length) return null;
  const groups: Record<string, Customer[]> = {};
  matches.forEach((m) => {
    const key = m.name.trim().toLowerCase();
    (groups[key] ||= []).push(m);
  });

  return (
    <div className="mt-2 space-y-2">
      {Object.entries(groups).map(([key, group]) => (
        <div key={key} className="bg-blue-50 border border-blue-200 rounded-2xl p-2">
          {group.length > 1 && (
            <p className="text-[11px] font-semibold text-blue-800 px-2 pt-1 flex items-center gap-1">
              <AlertTriangle size={12} /> {group.length} {tr('ग्राहक इसी नाम के — सही वाले को चुनें')}
            </p>
          )}
          {group.map((c) => (
            <MatchRow key={c.id} c={c} data={data} onPick={onPick} ambiguous={group.length > 1} />
          ))}
        </div>
      ))}
    </div>
  );
}

function MatchRow({ c, data, onPick, ambiguous }: { c: Customer; data: AppData; onPick: (c: Customer) => void; ambiguous: boolean }) {
  const [confirm, setConfirm] = useState(false);
  const active = customerActiveSummary(data, c.id);
  const hasActive = active.count > 0;
  const last = c.history[0];

  if (!confirm) {
    return (
      <button
        onClick={() => setConfirm(true)}
        className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-blue-100 active:bg-blue-100 transition text-left"
      >
        <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${hasActive ? 'bg-orange-100 text-orange-600' : 'bg-slate-200 text-slate-500'}`}>
          <User size={18} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-slate-800 text-sm truncate">
            {c.name}
            {ambiguous && c.phone ? <span className="text-slate-500 font-normal"> · {maskPhone(c.phone)}</span> : null}
          </p>
          <p className="text-xs text-slate-500 flex flex-wrap gap-x-2">
            {hasActive ? (
              <span className="text-orange-600 font-semibold">{tr('चालू उधार')}: {formatRupee(active.total)} ({active.count})</span>
            ) : (
              <span className="text-green-700">{tr("{tr('कोई चालू उधार नहीं')}")}</span>
            )}
            {last && <span>· {tr('पिछला')} {formatRupee(last.amount)}</span>}
          </p>
        </div>
        <span className="text-xs font-semibold text-blue-700 shrink-0">{tr("{tr('ये वही हैं →')}")}</span>
      </button>
    );
  }

  return (
    <div className="p-2.5 rounded-xl bg-white border border-blue-300">
      <p className="text-sm font-bold text-slate-800 mb-1 flex items-center gap-1.5">
        <UserCheck size={16} className="text-blue-700" /> {c.name} — {tr('यही हैं?')}
      </p>
      <div className="text-xs text-slate-600 space-y-0.5 mb-2">
        {c.phone ? <p className="flex items-center gap-1"><Phone size={11} /> {c.phone.slice(0, 5)}••••{c.phone.slice(-3)}</p> : <p>{tr("{tr('फोन नंबर सेव नहीं')}")}</p>}
        <p>
          {tr('पुराने उधार')}: {c.history.length} · {tr('चालू')}: {active.count} ({formatRupee(active.total)})
        </p>
        {c.history.slice(0, 3).map((h) => (
          <p key={h.id} className="flex items-center gap-1 text-slate-500">
            <History size={11} /> {formatRupee(h.amount)} — {h.daysTaken != null ? (h.daysTaken <= 4 ? tr("समय पर चुकाया") : `${h.daysTaken} दिन लेट`) : '—'}
          </p>
        ))}
      </div>
      <div className="flex gap-2">
        <button onClick={() => onPick(c)} className="flex-1 py-2 rounded-xl bg-blue-700 text-white text-sm font-bold active:scale-95 transition">
          {tr('हाँ, यही हैं')}
        </button>
        <button onClick={() => setConfirm(false)} className="px-4 py-2 rounded-xl border border-slate-300 text-slate-600 text-sm font-semibold active:scale-95 transition">
          {tr('नहीं')}
        </button>
      </div>
    </div>
  );
}

export function HistoryBanner({ data, customerId }: { data: AppData; customerId: string }) {
  const c = data.customers.find((x) => x.id === customerId);
  if (!c) return null;
  const active = customerActiveSummary(data, customerId);
  const onTime = c.history.filter((h) => h.daysTaken != null && h.daysTaken <= 4).length;
  const late = c.history.filter((h) => h.daysTaken != null && h.daysTaken > 4).length;
  const last = c.history[0];

  return (
    <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3 text-sm">
      <p className="font-bold text-slate-800 mb-1">{c.name} {tr('का रिकॉर्ड')}</p>
      <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-slate-700">
        <span>{tr('पुराने उधार')}: <b>{c.history.length}</b></span>
        <span>{tr('समय पर चुकाए')}: <b className="text-green-700">{onTime}</b></span>
        <span>{tr('लेट चुकाए')}: <b className="text-red-600">{late}</b></span>
        <span>{tr('चालू')}: <b>{active.count ? `${active.count} (${formatRupee(active.total)})` : 'कोई नहीं'}</b></span>
      </div>
      {last && (
        <p className="text-xs text-slate-500 mt-1">
          पिछला: {formatRupee(last.amount)}, {last.daysTaken != null ? `${last.daysTaken} दिन में` : '—'} चुकाया
        </p>
      )}
      {active.count > 1 && (
        <p className="text-xs font-semibold text-orange-700 mt-1">
          ⚠️ इस ग्राहक का कुल {tr('चालू उधार')}: {formatRupee(active.total)} — नया अलग एंट्री बनेगा (उधार की उम्र अलग-अलग ट्रैक होगी)
        </p>
      )}
    </div>
  );
}
