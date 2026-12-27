import { tr, locale } from '@/lib/language';
import { useCallback, useEffect, useState } from 'react';
import { Check, X, PartyPopper, ShieldCheck } from 'lucide-react';
import type { AppData } from '@/types';
import { formatRupee } from '@/lib/format';
import { supabase } from '@/lib/supabase';

interface Props {
  open: boolean;
  onClose: () => void;
  onRequireSignIn: () => void;
  data: AppData;
  userId: string | null;
  onSubscriptionChange: (subscription: Subscription | null) => void;
  initialPlan: 'monthly' | 'yearly';
}

interface Subscription {
  plan: 'monthly' | 'yearly' | 'lifetime';
  status: string;
  current_period_start: string;
  current_period_end: string;
}

declare global {
  interface Window {
    Cashfree?: (options: { mode: 'sandbox' | 'production' }) => {
      checkout: (options: { paymentSessionId: string; redirectTarget: '_self' }) => Promise<unknown>;
    };
  }
}

function loadCashfreeSdk() {
  return new Promise<void>((resolve, reject) => {
    if (window.Cashfree) return resolve();

    let script = document.querySelector<HTMLScriptElement>('script[data-cashfree-sdk]');
    if (script?.dataset.failed === 'true' || (script?.dataset.loaded === 'true' && !window.Cashfree)) {
      script.remove();
      script = null;
    }
    if (!script) {
      script = document.createElement('script');
      script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
      script.async = true;
      script.dataset.cashfreeSdk = 'true';
    }

    let settled = false;
    let timeoutId = 0;
    const finish = (error?: Error) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      script?.removeEventListener('load', onLoad);
      script?.removeEventListener('error', onError);
      if (error) reject(error);
      else if (window.Cashfree) resolve();
      else reject(new Error('Cashfree SDK लोड हुआ, लेकिन checkout उपलब्ध नहीं है।'));
    };
    const onLoad = () => {
      if (script) script.dataset.loaded = 'true';
      finish();
    };
    const onError = () => {
      if (script) script.dataset.failed = 'true';
      script?.remove();
      finish(new Error('Cashfree checkout SDK लोड नहीं हुआ। इंटरनेट जाँचकर दोबारा कोशिश करें।'));
    };
    timeoutId = window.setTimeout(() => {
      script?.remove();
      finish(new Error('Cashfree SDK लोड होने में समय लग रहा है। इंटरनेट जाँचकर दोबारा कोशिश करें।'));
    }, 15000);

    script.addEventListener('load', onLoad, { once: true });
    script.addEventListener('error', onError, { once: true });
    if (!script.isConnected) document.head.appendChild(script);
  });
}

export default function PricingModal({ open, onClose, onRequireSignIn, data, userId, onSubscriptionChange, initialPlan }: Props) {
  const [yearly, setYearly] = useState(false);
  const [founder, setFounder] = useState(false);
  const [offerReady, setOfferReady] = useState(false);
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [subscription, setSubscription] = useState<Subscription | null>(null);

  useEffect(() => {
    let cancelled = false;
    setFounder(false);
    setOfferReady(false);
    if (!open || !userId) return;
    void Promise.all([
      supabase.from('founder_offer_slots').select('slot').eq('user_id', userId).maybeSingle(),
      supabase.from('user_trials').select('ends_at').eq('user_id', userId).maybeSingle(),
    ]).then(([slot, trial]) => {
      if (cancelled) return;
      if (slot.error || trial.error) {
        setMessage('ऑफर की स्थिति नहीं मिली। प्राइसिंग बंद करके दोबारा खोलें।');
      } else {
        setFounder(Boolean(slot.data && trial.data && new Date(trial.data.ends_at).getTime() <= Date.now()));
        setOfferReady(true);
      }
    });
    return () => { cancelled = true; };
  }, [open, userId]);
  useEffect(() => { setPhone(data.shopPhone ?? ''); }, [data.shopPhone, open]);
  useEffect(() => { if (open) setYearly(initialPlan === 'yearly'); }, [initialPlan, open]);

  const refreshSubscription = useCallback(async () => {
    if (!userId) return;
    const { data: row, error } = await supabase
      .from('user_subscriptions')
      .select('plan,status,current_period_start,current_period_end')
      .eq('user_id', userId)
      .maybeSingle();
    if (!error) {
      const next = row as Subscription | null;
      setSubscription(next);
      onSubscriptionChange(next);
    }
  }, [userId, onSubscriptionChange]);

  useEffect(() => {
    if (open && userId) void refreshSubscription();
  }, [open, userId, refreshSubscription]);

  if (!open) return null;

  const handlePayment = async () => {
    if (!userId) {
      onRequireSignIn();
      setMessage('भुगतान शुरू करने से पहले Google से साइन इन करें।');
      return;
    }
    const mobile = (data.shopPhone || phone).replace(/\D/g, '');
    if (!/^\d{10}$/.test(mobile)) {
      setMessage('पहले प्रोफाइल में सही 10 अंकों का दुकान मोबाइल नंबर सेव करें।');
      return;
    }

    setLoading(true);
    setMessage('');
    try {
      const { data: order, error } = await supabase.functions.invoke('cashfree-create-order', {
        body: { plan: founder ? 'lifetime' : yearly ? 'yearly' : 'monthly' },
      });
      if (error || !order?.payment_session_id) {
        let detail = order?.error;
        if (!detail && error?.context instanceof Response) {
          const payload = await error.context.clone().json().catch(() => null);
          detail = payload?.error;
        }
        throw new Error(detail || error?.message || 'Payment session नहीं बन पाया।');
      }
      await loadCashfreeSdk();
      const cashfree = window.Cashfree?.({ mode: order.environment });
      if (!cashfree) throw new Error('Cashfree checkout शुरू नहीं हुआ।');
      await cashfree.checkout({ paymentSessionId: order.payment_session_id, redirectTarget: '_self' });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'भुगतान शुरू नहीं हो पाया।');
    } finally {
      setLoading(false);
    }
  };

  const active = subscription?.status === 'active' && new Date(subscription.current_period_end).getTime() > Date.now();

  const benefits = [
    'नाम या फोन का कुछ हिस्सा लिखो — पुराना ग्राहक तुरंत मिलेगा',
    'ग्राहक का पुराना इतिहास और भरोसेमंदपन एक नज़र में',
    '4+ दिन पुराना उधार लाल अलर्ट में सबसे ऊपर',
    'एक टैप में WhatsApp रिमाइंडर भेजो',
    'कैंसिल करने से पहले पुष्टि',
    'बिना नेट के भी काम करता है — डेटा सेव रहता है',
    'मोबाइल में ऐप की तरह इंस्टॉल करो (PWA)',
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4 overflow-y-auto" role="dialog" aria-modal="true">
      <div className="bg-white w-full sm:max-w-md max-h-[92dvh] overflow-y-auto overscroll-contain rounded-3xl p-5 sm:p-6 shadow-2xl my-2">
        <div className="flex items-start justify-between mb-1">
          <h2 className="text-xl font-bold text-slate-900">{tr(tr("प्राइसिंग"))}</h2>
          <button onClick={onClose} className="p-2 -mr-2 rounded-full hover:bg-slate-100 text-slate-400" aria-label={tr(tr("बंद करें"))}>
            <X size={20} />
          </button>
        </div>
        <p className="text-sm text-slate-500 mb-5">{tr("सिर्फ वही चीज़ें जो दुकान पर काम आएं।")}</p>

        {subscription && (
          <div className="mb-4 rounded-2xl border border-green-200 bg-green-50 p-3 text-sm">
            <p className="font-bold text-green-800">{active ? tr("आपका प्लान सक्रिय है") : tr("आपका पिछला प्लान समाप्त हो गया है")}</p>
            <p className="text-green-700 mt-1">
              {subscription.plan === 'lifetime' ? 'Lifetime' : subscription.plan === 'yearly' ? '365 दिन' : '30 दिन'} प्लान · शुरू {new Date(subscription.current_period_start).toLocaleDateString(locale())} · समाप्त {new Date(subscription.current_period_end).toLocaleDateString(locale())}
            </p>
            <button onClick={() => void refreshSubscription()} className="mt-2 underline text-green-800 font-semibold">{tr("स्टेटस रीफ्रेश करें")}</button>
          </div>
        )}

        <div className="rounded-3xl border-2 border-blue-700 bg-blue-50 p-5 relative">
          <span className="absolute -top-3 left-5 bg-blue-700 text-white text-[11px] font-bold px-3 py-1 rounded-full">{tr("दुकानदार प्लान")}</span>
          <h3 className="font-bold text-slate-900 text-lg">Udhar Setu</h3>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-blue-700">{founder || yearly ? '₹3,000' : '₹300'}</span>
            <span className="text-slate-600 font-medium">{founder ? '/ Lifetime' : yearly ? '/ 365 दिन' : '/ 30 दिन'}</span>
          </div>
          {founder && <p className="text-xs text-green-700 font-semibold mt-1">{tr("पहले 50 दुकानदारों का Lifetime Offer")}</p>}
          {!founder && yearly && <p className="text-xs text-green-700 font-semibold mt-1">{tr("365 दिन की सदस्यता")}</p>}
          {!founder && <button
            onClick={() => setYearly(!yearly)}
            className="mt-3 text-sm text-blue-700 underline underline-offset-2 font-medium"
          >
            {yearly ? tr("30 दिन वाला प्लान देखें (₹300)") : tr("365 दिन वाला प्लान देखें (₹3,000)")}
          </button>}

          <ul className="mt-4 space-y-2.5">
            {benefits.map((b) => (
              <li key={b} className="flex items-start gap-2 text-sm text-slate-700 leading-relaxed">
                <Check size={18} className="text-green-600 shrink-0 mt-0.5" />
                <span>{tr(b)}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-4 space-y-2">
          <label htmlFor="cashfree-phone" className="block text-sm font-semibold text-slate-700">{tr("प्रोफाइल में सेव मोबाइल नंबर")}</label>
          <input
            id="cashfree-phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            maxLength={10}
            value={data.shopPhone || phone}
            onChange={(event) => setPhone(event.target.value.replace(/\D/g, '').slice(0, 10))}
            readOnly={Boolean(data.shopPhone)}
            placeholder={tr("10 अंकों का मोबाइल नंबर")}
            className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-600"
          />
          <p className="text-xs text-slate-500 flex items-center gap-1"><ShieldCheck size={14} /> {tr("सुरक्षित Cashfree Checkout · UPI और उपलब्ध भुगतान तरीके")}</p>
        </div>

        {message && <p role="status" className="mt-3 rounded-xl bg-amber-50 text-amber-800 p-3 text-sm">{message}</p>}

        <div className="mt-4 grid grid-cols-1 gap-2">
          <button
            onClick={() => void handlePayment()}
            disabled={loading || Boolean(userId && !offerReady)}
            className="w-full rounded-2xl py-3.5 font-bold bg-blue-700 text-white hover:bg-blue-800 active:scale-[0.98] transition disabled:opacity-60"
          >
            {loading ? tr("Cashfree Checkout खुल रहा है…") : userId ? tr("Cashfree से भुगतान करें") : tr("साइन इन करके भुगतान करें")}
          </button>
        </div>
        <p className="text-[11px] text-slate-500 text-center mt-3">{founder ? tr("एक बार ₹3,000 का भुगतान — Lifetime access।") : tr("भुगतान एक बार होगा। 30 दिन या 365 दिन की अवधि के बाद मैन्युअल रिचार्ज करना होगा।")}</p>

        {data.entries.length > 0 && (
          <p className="text-xs text-slate-400 text-center mt-4 flex items-center justify-center gap-1">
            <PartyPopper size={14} /> अभी {data.entries.length} उधार चल रहे हैं ({formatRupee(data.entries.reduce((s, e) => s + e.amount, 0))})
          </p>
        )}
      </div>
    </div>
  );
}
