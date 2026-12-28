import { tr } from '@/lib/language';
import { useState } from 'react';


interface Props {
  open: boolean;
  onGoogle: () => Promise<void>;
}

export default function SignInModal({ open, onGoogle }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleGoogle = async () => {
    setLoading(true);
    setError(null);
    try {
      await onGoogle();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : tr('Google साइन-इन नहीं हो पाया। कृपया दोबारा कोशिश करें।'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center bg-black/50 p-3 sm:p-4 overflow-y-auto overscroll-contain" role="dialog" aria-modal="true">
      <div className="bg-white w-full sm:max-w-md max-h-[92dvh] overflow-y-auto overscroll-contain rounded-3xl p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-2xl bg-blue-700 flex items-center justify-center text-white text-xl font-bold">₹</div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">Udhar Setu</h2>
              <p className="text-xs text-slate-500">{tr(tr("दुकानदारों का उधार हिसाब"))}</p>
            </div>
          </div>
        </div>

        <div className="space-y-3 mt-6">
          <button
            onClick={handleGoogle}
            disabled={loading}
            className="w-full flex items-center justify-center gap-3 border border-slate-300 rounded-2xl py-3.5 font-semibold text-slate-800 hover:bg-slate-50 active:scale-[0.98] transition disabled:opacity-50"
          >
            <GoogleIcon />
            {loading ? tr("साइन इन हो रहा है…") : 'Continue with Google'}
          </button>

          {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <p className="text-center text-sm text-slate-600">{tr(tr("साइन इन के बाद 3 दिन का Free Trial शुरू होगा।"))}</p>
        </div>

        <p className="text-[11px] text-slate-400 text-center mt-4 leading-relaxed">
          {tr("आपका उधार डेटा आपके Google अकाउंट से सुरक्षित रूप से जुड़ा रहेगा।")}
        </p>
      </div>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
    </svg>
  );
}
