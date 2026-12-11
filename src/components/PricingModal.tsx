import { useState } from 'react';
import { Check, X, PartyPopper } from 'lucide-react';
import type { AppData } from '@/types';
import { formatRupee } from '@/lib/format';

interface Props {
  open: boolean;
  onClose: () => void;
  onStart: () => void;
  data: AppData;
}

export default function PricingModal({ open, onClose, onStart, data }: Props) {
  const [yearly, setYearly] = useState(false);
  if (!open) return null;

  const benefits = [
    'नाम या फोन का कुछ हिस्सा लिखो — पुराना ग्राहक तुरंत मिलेगा',
    'ग्राहक का पुराना इतिहास और भरोसेमंदपन एक नज़र में',
    '4+ दिन पुराना उधार लाल अलर्ट में सबसे ऊपर',
    'एक टैप में WhatsApp रिमाइंडर भेजो',
    'कैंसिल के लिए सुरक्षित "YES" टाइपिंग',
    'बिना नेट के भी काम करता है — डेटा सेव रहता है',
    'मोबाइल में ऐप की तरह इंस्टॉल करो (PWA)',
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4 overflow-y-auto" role="dialog" aria-modal="true">
      <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl my-0 sm:my-8">
        <div className="flex items-start justify-between mb-1">
          <h2 className="text-xl font-bold text-slate-900">प्राइसिंग</h2>
          <button onClick={onClose} className="p-2 -mr-2 rounded-full hover:bg-slate-100 text-slate-400" aria-label="बंद करें">
            <X size={20} />
          </button>
        </div>
        <p className="text-sm text-slate-500 mb-5">सिर्फ वही चीज़ें जो दुकान पर काम आएं।</p>

        <div className="rounded-3xl border-2 border-blue-700 bg-blue-50 p-5 relative">
          <span className="absolute -top-3 left-5 bg-blue-700 text-white text-[11px] font-bold px-3 py-1 rounded-full">सबसे लोकप्रिय</span>
          <h3 className="font-bold text-slate-900 text-lg">Udhar Setu — दुकानदार प्लान</h3>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-blue-700">{yearly ? '₹3,000' : '₹300'}</span>
            <span className="text-slate-600 font-medium">{yearly ? '/ साल' : '/ महीना'}</span>
          </div>
          {yearly && <p className="text-xs text-green-700 font-semibold mt-1">₹600 की बचत — 2 महीने फ्री!</p>}
          <p className="text-xs text-amber-700 font-semibold mt-2">ये प्रस्तावित कीमतें हैं। भुगतान और सब्सक्रिप्शन अभी चालू नहीं हैं।</p>
          <button
            onClick={() => setYearly(!yearly)}
            className="mt-3 text-sm text-blue-700 underline underline-offset-2 font-medium"
          >
            {yearly ? 'महीने का प्लान देखें' : 'साल का सेवर प्लान देखें (₹3,000/साल)'}
          </button>

          <ul className="mt-4 space-y-2.5">
            {benefits.map((b) => (
              <li key={b} className="flex items-start gap-2 text-sm text-slate-700 leading-relaxed">
                <Check size={18} className="text-green-600 shrink-0 mt-0.5" />
                <span>{b}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-2">
          <button
            onClick={onStart}
            className="w-full rounded-2xl py-3.5 font-bold bg-blue-700 text-white hover:bg-blue-800 active:scale-[0.98] transition"
          >
            अभी शुरू करें
          </button>
          <button
            onClick={onStart}
            className="w-full rounded-2xl py-3 font-semibold border border-slate-300 text-slate-700 hover:bg-slate-50 active:scale-[0.98] transition"
          >
            डेमो चलाएं
          </button>
        </div>

        {data.entries.length > 0 && (
          <p className="text-xs text-slate-400 text-center mt-4 flex items-center justify-center gap-1">
            <PartyPopper size={14} /> अभी {data.entries.length} उधार चल रहे हैं ({formatRupee(data.entries.reduce((s, e) => s + e.amount, 0))})
          </p>
        )}
      </div>
    </div>
  );
}
