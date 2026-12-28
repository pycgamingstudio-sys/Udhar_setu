import { tr } from '@/lib/language';
import { MessageCircle, Phone, CheckCheck, X, Pencil, Check, Undo2 } from 'lucide-react';
import type { Entry, AppData } from '@/types';
import { formatRupee, ageLabel, daysOld, isRed, maskPhone, whatsappLink, buildReminderMessage } from '@/lib/format';

interface Props {
  entry: Entry;
  data: AppData;
  onWhatsApp: (e: Entry) => void;
  onCall: (e: Entry) => void;
  onCancel: (e: Entry) => void;
  onEdit: (e: Entry) => void;
  onPartial: (e: Entry) => void;
  onMerge: (e: Entry) => void;
}

export default function EntryCard({ entry, data, onWhatsApp, onCall, onCancel, onEdit, onPartial, onMerge }: Props) {
  const days = daysOld(entry.date);
  const red = isRed(days);

  return (
    <div className={`rounded-3xl border p-4 shadow-sm ${red ? 'border-red-300 bg-red-50' : 'border-slate-200 bg-white'}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className={`font-bold truncate ${red ? 'text-red-700' : 'text-slate-900'}`}>{entry.customerName}</p>
          <p className="text-xs text-slate-500">{maskPhone(entry.phone)}</p>
          {entry.note && <p className="text-xs text-slate-600 mt-0.5 truncate">{entry.note}</p>}
        </div>
        <div className="text-right shrink-0">
          <p className={`text-xl font-extrabold ${red ? 'text-red-700' : 'text-blue-700'}`}>{formatRupee(entry.amount)}</p>
          <p className={`text-xs font-semibold ${red ? 'text-red-600' : 'text-slate-500'}`}>{ageLabel(days)}</p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 mt-1 flex-wrap">
        {Boolean(entry.payments?.length) && (
          <span className="text-[10px] text-emerald-700 bg-emerald-50 rounded-full px-2 py-0.5 font-semibold">
            {tr("पहले जमा")} {formatRupee(entry.payments!.reduce((sum, payment) => sum + payment.amount, 0))}
          </span>
        )}
        {entry.reminderSentOn && (
          <span className="text-[10px] text-green-700 bg-green-100 rounded-full px-2 py-0.5 flex items-center gap-1 font-semibold">
            <CheckCheck size={11} /> {tr("रिमाइंडर खोला")}
          </span>
        )}
        {daysOld(entry.date) >= 1 && daysOld(entry.date) <= 4 && (
          <span className="text-[10px] text-amber-700 bg-amber-100 rounded-full px-2 py-0.5 font-semibold">{ageLabel(days)}</span>
        )}
      </div>

      <div className="flex flex-wrap gap-2 mt-3">
        <button
          onClick={() => onWhatsApp(entry)}
          disabled={!entry.phone}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl font-bold text-sm active:scale-95 transition ${
            entry.phone ? 'bg-green-600 text-white hover:bg-green-700' : 'bg-slate-100 text-slate-400 cursor-not-allowed'
          }`}
        >
          <MessageCircle size={16} /> WhatsApp
        </button>
        <button
          onClick={() => onCall(entry)}
          disabled={!entry.phone}
          className={`px-3 py-2.5 rounded-xl font-bold text-sm active:scale-95 transition ${
            entry.phone ? 'bg-blue-700 text-white hover:bg-blue-800' : 'bg-slate-100 text-slate-400 cursor-not-allowed'
          }`}
          aria-label={tr(tr("कॉल करें"))}
        >
          <Phone size={16} />
        </button>
        <button
          onClick={() => onPartial(entry)}
          className="px-3 py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-sm active:scale-95 transition"
          aria-label={tr(tr("पैसा जमा हुआ"))}
          title={tr(tr("पैसा जमा हुआ (अंशिक भी)"))}
        >
          <Check size={16} />
        </button>
        <button
          onClick={() => onEdit(entry)}
          className="px-3 py-2.5 rounded-xl bg-slate-100 text-slate-700 active:scale-95 transition"
          aria-label={tr(tr("बदलाव करें"))}
        >
          <Pencil size={16} />
        </button>
        <button
          onClick={() => onCancel(entry)}
          className="px-3 py-2.5 rounded-xl bg-slate-100 text-red-600 active:scale-95 transition"
          aria-label={tr(tr("कैंसिल करें"))}
        >
          <X size={16} />
        </button>
        <button
          onClick={() => onMerge(entry)}
          disabled={data.entries.filter((e) => e.customerId === entry.customerId).length < 2}
          className={`px-3 py-2.5 rounded-xl text-sm active:scale-95 transition ${
            data.entries.filter((e) => e.customerId === entry.customerId).length >= 2
              ? 'bg-amber-100 text-amber-800'
              : 'bg-slate-100 text-slate-400 cursor-not-allowed'
          }`}
          aria-label={tr(tr("एंट्री जोड़ें"))}
          title={tr(tr("इसी ग्राहक की सभी एंट्री जोड़ें"))}
        >
          <Undo2 size={16} className="rotate-90" />
        </button>
      </div>

      {!entry.phone && (
        <p className="text-[11px] text-orange-700 mt-2 font-medium">
          {tr("फोन नंबर नहीं है — WhatsApp/Call के लिए नंबर जोड़ें (पेंसिल आइकन से)।")}
        </p>
      )}
    </div>
  );
}

export function openWhatsApp(entry: Entry, shopName: string) {
  if (!entry.phone || entry.phone.length !== 10) return false;
  const days = daysOld(entry.date);
  const msg = buildReminderMessage(shopName, entry.customerName, entry.amount, days);
  const opened = window.open(whatsappLink(entry.phone, msg), '_blank');
  if (opened) opened.opener = null;
  return opened !== null;
}
