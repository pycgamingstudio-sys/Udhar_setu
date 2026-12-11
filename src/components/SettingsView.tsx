import { useRef, useState } from 'react';
import { Download, Upload, Database, Trash2, Smartphone, Store, ShieldCheck } from 'lucide-react';
import type { AppData } from '@/types';
import { defaultData, sampleData } from '@/lib/store';

interface Props {
  data: AppData;
  onCommit: (data: AppData, message: string) => void;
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
    a.download = `udhar-setu-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importBackup = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppData;
        if (!parsed || !Array.isArray(parsed.entries) || !Array.isArray(parsed.customers)) {
          setImportMsg('यह फाइल सही बैकअप नहीं लगती');
          return;
        }
        onCommit({ ...defaultData(), ...parsed }, 'बैकअप रीस्टोर हो गया');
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
          placeholder="मेरी दुकान"
        />
        <p className="text-xs text-slate-500 mt-1">WhatsApp रिमाइंडर मैसेज में यही नाम जाएगा।</p>
      </div>

      <div className="bg-white border border-slate-200 rounded-3xl p-4">
        <h3 className="font-bold text-slate-900 flex items-center gap-2 mb-1"><Database size={18} className="text-blue-700" /> बैकअप और रिस्टोर</h3>
        <p className="text-xs text-slate-500 mb-3">डेटा इस फोन में सेव रहता है (ऑफलाइन भी चलता है)। JSON फाइल में बैकअप लेकर रखें।</p>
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
        <h3 className="font-bold text-slate-900 flex items-center gap-2 mb-3"><ShieldCheck size={18} className="text-blue-700" /> टेस्टिंग / डेमो</h3>
        <div className="flex gap-2">
          <button onClick={() => onCommit(sampleData(), 'सैंपल डेटा लोड हो गया')} className="flex-1 py-3 rounded-2xl bg-amber-100 text-amber-900 font-bold text-sm active:scale-[0.98] transition">
            सैंपल डेटा लोड करें
          </button>
          <button
            onClick={handleClear}
            className={`flex-1 py-3 rounded-2xl font-bold text-sm active:scale-[0.98] transition ${
              confirmClear === 0 ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-red-600 text-white'
            }`}
          >
            {confirmClear === 0 ? (
              <span className="flex items-center justify-center gap-2"><Trash2 size={16} /> सारा डेटा साफ करें</span>
            ) : (
              'पक्का? फिर दबाएं'
            )}
          </button>
        </div>
        {confirmClear === 1 && <p className="text-xs text-red-600 font-semibold mt-2">ध्यान दें: सारा हिसाब मिट जाएगा। दोबारा दबाने पर साफ हो जाएगा।</p>}
      </div>
    </div>
  );
}
