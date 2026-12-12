import { useRef, useState } from 'react';
import { Download, Upload, Database, Trash2, Smartphone, Store } from 'lucide-react';
import type { AppData } from '@/types';
import { defaultData, normalizeAppData } from '@/lib/store';
import { todayLocal } from '@/lib/format';

interface Props {
  data: AppData;
  onCommit: (data: AppData, message: string) => boolean | void;
  shopName: string;
  onShopName: (name: string) => void;
}

export default function SettingsView({ data, onCommit, shopName, onShopName }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [confirmClear, setConfirmClear] = useState(0);
  const [importMsg, setImportMsg] = useState('');

  const exportBackup = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `udhar-setu-backup-${todayLocal()}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const importBackup = (file: File) => {
    if (file.size > 20 * 1024 * 1024) {
      setImportMsg('बैकअप फाइल 20 MB से छोटी होनी चाहिए।');
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => setImportMsg('फाइल पढ़ने में दिक्कत — दोबारा कोशिश करें।');
    reader.onload = () => {
      try {
        const parsed = normalizeAppData(JSON.parse(String(reader.result)));
        if (!parsed) {
          setImportMsg('यह फाइल सही Udhar Setu बैकअप नहीं है।');
          return;
        }
        if (onCommit(parsed, 'बैकअप रीस्टोर हो गया') === false) {
          setImportMsg('बैकअप सेव नहीं हुआ। डिवाइस की स्टोरेज खाली करें और फिर कोशिश करें।');
          return;
        }
        setImportMsg('');
      } catch {
        setImportMsg('फाइल पढ़ने में दिक्कत — सही JSON बैकअप चुनें');
      }
    };
    reader.readAsText(file);
  };

  const handleClear = () => {
    if (confirmClear === 0) { setConfirmClear(1); return; }
    onCommit(defaultData(), 'सारा डेटा साफ हो गया');
    setConfirmClear(0);
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-3xl p-4">
        <h3 className="font-bold text-slate-900 flex items-center gap-2 mb-3"><Store size={18} className="text-blue-700" /> दुकान का नाम</h3>
        <input
          value={shopName}
          onChange={(e) => onShopName(e.target.value)}
          className="w-full border border-slate-300 rounded-2xl px-4 py-3 text-base focus:ring-2 focus:ring-blue-600 outline-none"
          maxLength={60}
          placeholder="मेरी दुकान"
        />
        <p className="text-xs text-slate-500 mt-1">WhatsApp रिमाइंडर मैसेज में यही नाम जाएगा।</p>
      </div>

      <div className="bg-white border border-slate-200 rounded-3xl p-4">
        <h3 className="font-bold text-slate-900 flex items-center gap-2 mb-1"><Database size={18} className="text-blue-700" /> बैकअप और रिस्टोर</h3>
        <p className="text-xs text-slate-500 mb-3">डेटा इस फोन में ऑफलाइन उपयोग के लिए सेव रहता है। Google से साइन इन होने पर यह Supabase क्लाउड में भी सिंक होता है (इंटरनेट और सफल सिंक आवश्यक)। JSON बैकअप अलग से डाउनलोड करके सुरक्षित रखें।</p>
        <div className="flex gap-2">
          <button onClick={exportBackup} className="flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl bg-blue-700 text-white font-bold text-sm active:scale-[0.98] transition">
            <Download size={16} /> बैकअप लें
          </button>
          <button onClick={() => fileRef.current?.click()} className="flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl border border-slate-300 text-slate-700 font-bold text-sm active:scale-[0.98] transition">
            <Upload size={16} /> रिस्टोर करें
          </button>
          <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) importBackup(f); e.target.value = ''; }} />
        </div>
        {importMsg && <p className="text-sm text-red-600 font-semibold mt-2">{importMsg}</p>}
      </div>

      <div className="bg-white border border-slate-200 rounded-3xl p-4">
        <h3 className="font-bold text-slate-900 flex items-center gap-2 mb-3"><Smartphone size={18} className="text-blue-700" /> ऐप इंस्टॉल करें (PWA)</h3>
        <ol className="text-sm text-slate-600 space-y-1.5 list-decimal list-inside leading-relaxed">
          <li>फोन के ब्राउज़र (Chrome) में यह साइट खोलें</li>
          <li>ऊपर दाईं तरफ तीन बिंदु (⋮) दबाएं</li>
          <li>"Install app" / "ऐप इंस्टॉल करें" चुनें</li>
          <li>होम स्क्रीन से सीधे ऐप खुलेगा — बिना नेट भी</li>
        </ol>
      </div>

      <div className="bg-white border border-slate-200 rounded-3xl p-4">
        <h3 className="font-bold text-slate-900 flex items-center gap-2 mb-3"><Trash2 size={18} className="text-red-700" /> डेटा साफ करें</h3>
        <button
          onClick={handleClear}
          className={`w-full py-3 rounded-2xl font-bold text-sm active:scale-[0.98] transition ${
            confirmClear === 0 ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-red-600 text-white'
          }`}
        >
          {confirmClear === 0 ? 'सारा डेटा साफ करें' : 'पक्का? फिर दबाएं'}
        </button>
        {confirmClear === 1 && <p className="text-xs text-red-600 font-semibold mt-2">ध्यान दें: सारा हिसाब मिट जाएगा। दोबारा दबाने पर साफ हो जाएगा।</p>}
      </div>
    </div>
  );
}
