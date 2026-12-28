import { tr, locale } from '@/lib/language';
import type { AppData } from '@/types';
import { formatRupee } from '@/lib/format';

export default function ReadOnlyLedger({ data }: { data: AppData }) {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        {tr("प्लान समाप्त है। पुराना हिसाब और प्रोफाइल देख सकते हैं। नई एंट्री, बदलाव और कैंसिल करने के लिए प्लान लें।")}
      </div>
      <section className="rounded-2xl bg-white border border-slate-200 p-4">
        <h2 className="font-bold text-lg">{tr("दुकान की प्रोफाइल")}</h2>
        <p className="mt-2">{data.shopName || '—'}</p>
        <p className="text-sm text-slate-600">{data.shopPhone || '—'}</p>
      </section>
      <section className="rounded-2xl bg-white border border-slate-200 p-4">
        <h2 className="font-bold text-lg">{tr("चल रहा उधार")}</h2>
        <p className="text-2xl font-bold text-blue-700">{formatRupee(data.entries.reduce((sum, e) => sum + e.amount, 0))}</p>
        {data.entries.length === 0 && <p className="text-sm text-slate-500">{tr("कोई उधार बाकी नहीं।")}</p>}
        {data.entries.map(e => (
          <div key={e.id} className="border-t border-slate-100 mt-3 pt-3">
            <p className="font-semibold">{e.customerName} · {formatRupee(e.amount)}</p>
            <p className="text-sm text-slate-600">{e.phone || tr("फोन नहीं")} · {e.date}</p>
            {e.note && <p className="text-sm text-slate-600">{e.note}</p>}
            {e.payments?.map(p => <p key={p.id} className="text-sm text-slate-600">{tr("जमा")}: {formatRupee(p.amount)} · {new Date(p.paidAt).toLocaleDateString(locale())}</p>)}
          </div>
        ))}
      </section>
      <section className="rounded-2xl bg-white border border-slate-200 p-4">
        <h2 className="font-bold text-lg">{tr("पुराना इतिहास")}</h2>
        {data.history.length === 0 && <p className="text-sm text-slate-500">{tr("अभी कोई इतिहास नहीं।")}</p>}
        {data.history.map(h => (
          <div key={h.id} className="border-t border-slate-100 mt-3 pt-3">
            <p className="font-semibold">{h.customerName || tr("ग्राहक")} · {h.kind === 'cancelled-deleted' ? tr('कैंसिल') : formatRupee(h.settledAmount)}</p>
            <p className="text-sm text-slate-600">{h.phone || ''} · {tr("उधार")}: {formatRupee(h.amount)} · {h.takenDate}</p>
            {h.note && <p className="text-sm text-slate-600">{h.note}</p>}
            {h.payments?.map(p => <p key={p.id} className="text-sm text-slate-600">{tr("जमा")}: {formatRupee(p.amount)} · {new Date(p.paidAt).toLocaleDateString(locale())}</p>)}
            <p className="text-sm text-slate-600">{h.settledDate ? new Date(h.settledDate).toLocaleDateString(locale()) : ''}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
