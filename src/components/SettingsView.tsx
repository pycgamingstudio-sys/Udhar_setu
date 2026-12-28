import { tr } from '@/lib/language';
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
  const [pendingRestore, setPendingRestore] = useState<AppData | null>(null);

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
      setImportMsg(tr("बैकअप फाइल 20 MB से छोटी होनी चाहिए।"));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => setImportMsg(tr("फाइल पढ़ने में दिक्कत — दोबारा कोशिश करें।"));
    reader.onload = () => {
      try {
        const parsed = normalizeAppData(JSON.parse(String(reader.result)));
        if (!parsed) {
          setImportMsg(tr("यह फाइल सही Udhar Setu बैकअप नहीं है।"));
          return;
        }
        setPendingRestore(parsed);
        setImportMsg(tr("बैकअप जाँच लिया गया है। मौजूदा हिसाब बदलने से पहले नीचे पुष्टि करें।"));
      } catch {
        setImportMsg(tr("फाइल पढ़ने में दिक्कत — सही JSON बैकअप चुनें"));
      }
    };
    reader.readAsText(file);
  };

  const confirmRestore = () => {
    if (!pendingRestore) return;
    if (onCommit(pendingRestore, 'बैकअप रीस्टोर हो गया') === false) {
      setImportMsg(tr("बैकअप सेव नहीं हुआ। डिवाइस की स्टोरेज खाली करें और फिर कोशिश करें।"));
      return;
    }
    setPendingRestore(null);
    setImportMsg(tr("बैकअप रीस्टोर हो गया।"));
  };

  const handleClear = () => {
    if (confirmClear === 0) { setConfirmClear(1); return; }
    onCommit(defaultData(), tr("सारा डेटा साफ हो गया"));
    setConfirmClear(0);
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-3xl p-4">
        <h3 className="font-bold text-slate-900 mb-3">{tr(tr("भाषा / Language"))}</h3>
        <div className="flex gap-2">
          {(['hi', 'en'] as const).map((language) => (
            <button key={language} type="button" aria-pressed={(data.language ?? 'hi') === language}
              onClick={() => onCommit({ ...data, language }, language === 'en' ? 'Language saved' : 'भाषा सेव हो गई')}
              className={`flex-1 rounded-xl border px-4 py-3 font-semibold ${(data.language ?? 'hi') === language ? 'bg-blue-700 text-white border-blue-700' : 'bg-white text-slate-700 border-slate-300'}`}>
              {language === 'hi' ? 'हिंदी' : 'English'}
            </button>
          ))}
        </div>
      </div>
      <div className="bg-white border border-slate-200 rounded-3xl p-4">
        <h3 className="font-bold text-slate-900 flex items-center gap-2 mb-3"><Store size={18} className="text-blue-700" /> {tr(tr("दुकान का नाम"))}</h3>
        <input
          value={shopName}
          onChange={(e) => onShopName(e.target.value)}
          className="w-full border border-slate-300 rounded-2xl px-4 py-3 text-base focus:ring-2 focus:ring-blue-600 outline-none"
          maxLength={60}
          placeholder={tr(tr("मेरी दुकान"))}
        />
        <p className="text-xs text-slate-500 mt-1">{tr(tr("WhatsApp रिमाइंडर मैसेज में यही नाम जाएगा।"))}</p>
      </div>

      <div className="bg-white border border-slate-200 rounded-3xl p-4">
        <h3 className="font-bold text-slate-900 flex items-center gap-2 mb-1"><Database size={18} className="text-blue-700" /> {tr(tr("बैकअप और रिस्टोर"))}</h3>
        <p className="text-xs text-slate-500 mb-3">{tr("डेटा इस फोन में ऑफलाइन उपयोग के लिए सेव रहता है। Google से साइन इन होने पर यह Supabase क्लाउड में भी सिंक होता है (इंटरनेट और सफल सिंक आवश्यक)। JSON बैकअप अलग से डाउनलोड करके सुरक्षित रखें।")}</p>
        <div className="flex gap-2">
          <button onClick={exportBackup} className="flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl bg-blue-700 text-white font-bold text-sm active:scale-[0.98] transition">
            <Download size={16} /> {tr("बैकअप लें")}
          </button>
          <button onClick={() => fileRef.current?.click()} className="flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl border border-slate-300 text-slate-700 font-bold text-sm active:scale-[0.98] transition">
            <Upload size={16} /> {tr("रिस्टोर करें")}
          </button>
          <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) importBackup(f); e.target.value = ''; }} />
        </div>
        {importMsg && <p role="status" className="text-sm text-slate-700 font-semibold mt-2">{importMsg}</p>}
        {pendingRestore && (
          <div className="mt-3 rounded-2xl border border-amber-300 bg-amber-50 p-3">
            <p className="text-sm font-bold text-amber-900">{tr(tr("मौजूदा हिसाब बदल जाएगा"))}</p>
            <p className="mt-1 text-xs text-amber-800">{tr("पुष्टि करने पर इस डिवाइस का मौजूदा डेटा चुने गए बैकअप से बदल जाएगा। पहले जरूरत हो तो “बैकअप लें” से वर्तमान डेटा सुरक्षित कर लें।")}</p>
            <div className="mt-3 flex gap-2">
              <button onClick={() => { setPendingRestore(null); setImportMsg('रिस्टोर रद्द कर दिया गया।'); }} className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700">{tr(tr("रद्द करें"))}</button>
              <button onClick={confirmRestore} className="flex-1 rounded-xl bg-amber-700 px-3 py-2 text-sm font-bold text-white">{tr(tr("हिसाब बदलकर रिस्टोर करें"))}</button>
            </div>
          </div>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-3xl p-4">
        <h3 className="font-bold text-slate-900 flex items-center gap-2 mb-3"><Smartphone size={18} className="text-blue-700" /> {tr(tr("ऐप इंस्टॉल करें (PWA)"))}</h3>
        <ol className="text-sm text-slate-600 space-y-1.5 list-decimal list-inside leading-relaxed">
          <li>{tr("फोन के ब्राउज़र (Chrome) में यह साइट खोलें")}</li>
          <li>{tr("ऊपर दाईं तरफ तीन बिंदु (⋮) दबाएं")}</li>
          <li>"Install app" / "ऐप इंस्टॉल करें" चुनें</li>
          <li>{tr("होम स्क्रीन से सीधे ऐप खुलेगा — बिना नेट भी")}</li>
        </ol>
      </div>

      <div className="bg-white border border-slate-200 rounded-3xl p-4">
        <h3 className="font-bold text-slate-900 flex items-center gap-2 mb-3"><Trash2 size={18} className="text-red-700" /> {tr(tr("डेटा साफ करें"))}</h3>
        <button
          onClick={handleClear}
          className={`w-full py-3 rounded-2xl font-bold text-sm active:scale-[0.98] transition ${
            confirmClear === 0 ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-red-600 text-white'
          }`}
        >
          {confirmClear === 0 ? tr("सारा डेटा साफ करें") : tr("पक्का? फिर दबाएं")}
        </button>
        {confirmClear === 1 && <p className="text-xs text-red-600 font-semibold mt-2">{tr("ध्यान दें: सारा हिसाब मिट जाएगा। दोबारा दबाने पर साफ हो जाएगा।")}</p>}
      </div>
    </div>
  );
}
