import { tr } from '@/lib/language';
import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock3, XCircle, RefreshCw } from 'lucide-react';
import { supabase } from '@/lib/supabase';

type Result = 'checking' | 'paid' | 'failed' | 'pending' | 'error';

interface Subscription {
  plan: 'monthly' | 'yearly' | 'lifetime';
  status: string;
  current_period_start: string;
  current_period_end: string;
}

interface Props {
  orderId: string;
  userId: string | null;
  onOpenPlans: () => void;
  onRequireSignIn: () => void;
  onSubscriptionChange: (subscription: Subscription | null) => void;
}

export default function PaymentResultPage({ orderId, userId, onOpenPlans, onRequireSignIn, onSubscriptionChange }: Props) {
  const [result, setResult] = useState<Result>('checking');
  const [message, setMessage] = useState('Cashfree से भुगतान की पुष्टि की जा रही है…');

  const verify = useCallback(async () => {
    if (!userId) {
      setResult('error');
      setMessage('भुगतान की पुष्टि देखने के लिए उसी Google अकाउंट से साइन इन करें।');
      return;
    }
    setResult('checking');
    setMessage('Cashfree से भुगतान की पुष्टि की जा रही है…');
    let timeoutId: number | undefined;
    try {
      const verification = supabase.functions.invoke('cashfree-verify-order', { body: { order_id: orderId } });
      const timeout = new Promise<never>((_, reject) => {
        timeoutId = window.setTimeout(() => reject(new Error('Payment verification timed out')), 20000);
      });
      const { data, error } = await Promise.race([verification, timeout]);
      if (error) {
        setResult('error');
        setMessage('अभी Cashfree से पुष्टि नहीं मिल सकी। कुछ देर बाद दोबारा जाँचें; भुगतान दोबारा न करें।');
        return;
      }
      if (data?.status === 'paid') {
        const { data: subscription, error: subscriptionError } = await supabase
          .from('user_subscriptions')
          .select('plan,status,current_period_start,current_period_end')
          .eq('user_id', userId)
          .maybeSingle();
        if (subscriptionError || !subscription || subscription.status !== 'active' || new Date(subscription.current_period_end).getTime() <= Date.now()) {
          setResult('error');
          setMessage('Cashfree ने भुगतान सफल बताया है, लेकिन प्लान स्टेटस अभी sync नहीं हुआ। दोबारा जाँचें; भुगतान फिर से न करें।');
          return;
        }
        onSubscriptionChange(subscription as Subscription);
        setResult('paid');
        setMessage('भुगतान सफल और सत्यापित हो गया। आपका प्लान सक्रिय है।');
      } else if (data?.status === 'failed' || data?.status === 'cancelled') {
        setResult('failed');
        setMessage(data.status === 'cancelled'
          ? 'भुगतान रद्द हो गया। कोई नया प्लान सक्रिय नहीं किया गया। आप चाहें तो दोबारा कोशिश कर सकते हैं।'
          : 'भुगतान पूरा नहीं हुआ। कोई नया प्लान सक्रिय नहीं किया गया। आप दोबारा कोशिश कर सकते हैं।');
      } else {
        setResult('pending');
        setMessage('भुगतान की पुष्टि अभी लंबित है। भुगतान दोबारा न करें; कुछ देर बाद स्टेटस जाँचें।');
      }
    } catch {
      setResult('error');
      setMessage('सर्वर से जवाब नहीं मिला या जाँच में अधिक समय लगा। इंटरनेट जाँचकर स्टेटस दोबारा जाँचें; भुगतान दोबारा न करें।');
    } finally {
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    }
  }, [orderId, userId, onSubscriptionChange]);

  useEffect(() => { void verify(); }, [verify]);

  const Icon = result === 'paid' ? CheckCircle2 : result === 'failed' ? XCircle : result === 'checking' || result === 'pending' ? Clock3 : RefreshCw;
  const tone = result === 'paid' ? 'text-green-700 bg-green-50 border-green-200' : result === 'failed' ? 'text-red-700 bg-red-50 border-red-200' : 'text-amber-800 bg-amber-50 border-amber-200';

  return (
    <main className="fixed inset-0 z-[100] h-[100dvh] overflow-y-auto overscroll-contain bg-blue-50/60 px-4 py-6">
      <section className="mx-auto my-2 w-full max-w-md rounded-3xl bg-white border border-slate-200 p-6 text-center shadow-sm">
        <div className={`mx-auto mb-4 h-16 w-16 rounded-full border flex items-center justify-center ${tone}`}>
          <Icon size={32} className={result === 'checking' ? 'animate-pulse' : ''} />
        </div>
        <h1 className="text-xl font-extrabold text-slate-900">
          {tr(result === 'paid' ? 'भुगतान सफल' : result === 'failed' ? 'भुगतान असफल' : result === 'pending' ? 'भुगतान की पुष्टि लंबित' : result === 'checking' ? 'भुगतान सत्यापित हो रहा है' : 'पुष्टि उपलब्ध नहीं')}
        </h1>
        <p role="status" className="mt-3 text-sm text-slate-600">{tr(message)}</p>
        <p className="mt-4 text-xs text-slate-400 break-all">Order ID: {orderId}</p>
        <div className="mt-6 grid gap-2">
          {(result === 'pending' || result === 'error') && (
            <button onClick={() => void verify()} className="w-full rounded-xl bg-blue-700 px-4 py-3 font-bold text-white disabled:opacity-60">{tr("स्टेटस दोबारा जाँचें")}</button>
          )}
          {result === 'error' && !userId && (
            <button onClick={onRequireSignIn} className="w-full rounded-xl bg-blue-700 px-4 py-3 font-bold text-white">{tr("Google से साइन इन करें")}</button>
          )}
          {(result === 'failed' || (result === 'error' && Boolean(userId))) && (
            <button onClick={onOpenPlans} className="w-full rounded-xl border border-slate-300 px-4 py-3 font-bold text-slate-700">{tr("प्लान पर वापस जाएँ")}</button>
          )}
          {result === 'paid' && (
            <button onClick={onOpenPlans} className="w-full rounded-xl bg-blue-700 px-4 py-3 font-bold text-white">{tr("ऐप पर जाएँ")}</button>
          )}
        </div>
      </section>
    </main>
  );
}
