import { tr, setLanguage } from '@/lib/language';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Wallet, ClipboardList, Settings, UserCircle, Tag, Undo2, X, Store, Phone } from 'lucide-react';
import type { AppData, Entry, View } from '@/types';
import { cleanPhone } from '@/lib/format';
import { loadData, saveData, reopenEntry, normalizeAppData } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { loadCloudData, saveCloudData } from '@/lib/cloud';
import QuickEntry from '@/components/QuickEntry';
import ReadOnlyLedger from '@/components/ReadOnlyLedger';
import { ActiveView, HistoryView } from '@/components/Views';
import SettingsView from '@/components/SettingsView';
import SignInModal from '@/components/SignInModal';
import LandingPage from '@/components/LandingPage';
import PricingModal from '@/components/PricingModal';
import PaymentResultPage from '@/components/PaymentResultPage';
import { CancelModal, EditModal, PartialModal, MergeModal } from '@/components/EntryModals';
import { openWhatsApp } from '@/components/EntryCard';
import { todayLocal } from '@/lib/format';

interface Toast {
  message: string;
  undo?: () => void;
}

type AccessState = {
  kind: 'trial' | 'paid' | 'expired' | 'checking' | 'unavailable';
  startedAt?: string;
  endsAt?: string;
  plan?: 'monthly' | 'yearly' | 'lifetime';
};

const accessCacheKey = (userId: string) => `udhar-setu-access-v1:${userId}`;

function readCachedAccess(userId: string): AccessState | null {
  try {
    const raw = localStorage.getItem(accessCacheKey(userId));
    if (!raw) return null;
    const cached = JSON.parse(raw) as AccessState;
    if (!cached || !['trial', 'paid', 'expired'].includes(cached.kind)) return null;
    if (cached.kind === 'expired') return cached;
    if (!cached.endsAt || !Number.isFinite(Date.parse(cached.endsAt))) return null;
    if (cached.kind === 'paid' && cached.plan !== 'monthly' && cached.plan !== 'yearly' && cached.plan !== 'lifetime') return null;
    if (new Date(cached.endsAt).getTime() <= Date.now()) {
      return { kind: 'expired', startedAt: cached.startedAt, endsAt: cached.endsAt };
    }
    return cached;
  } catch {
    return null;
  }
}

function writeCachedAccess(userId: string, access: AccessState): void {
  if (!['trial', 'paid', 'expired'].includes(access.kind)) return;
  try {
    localStorage.setItem(accessCacheKey(userId), JSON.stringify(access));
  } catch {
    // The verified server-side access check remains authoritative if storage is unavailable.
  }
}

export default function App() {
  const [data, setData] = useState<AppData>(() => loadData());
  setLanguage(data.language);
  const [userId, setUserId] = useState<string | null>(null);
  const [access, setAccess] = useState<AccessState>({ kind: 'checking' });
  const [authReady, setAuthReady] = useState(false);
  const [cloudReady, setCloudReady] = useState(false);
  const [view, setView] = useState<View>('active');
  const [todayKey, setTodayKey] = useState(() => todayLocal());
  const [showSignIn, setShowSignIn] = useState(false);
  const [paymentOrderId, setPaymentOrderId] = useState(() => new URLSearchParams(window.location.search).get('payment') === 'complete' ? new URLSearchParams(window.location.search).get('order_id') : null);
  const [showPricing, setShowPricing] = useState(() => new URLSearchParams(window.location.search).get('payment') === 'complete' && !new URLSearchParams(window.location.search).get('order_id'));
  const [pricingPlan, setPricingPlan] = useState<'monthly' | 'yearly'>('monthly');
  const [session, setSession] = useState<{ mode: 'google'; name?: string; email?: string } | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [modal, setModal] = useState<{ kind: 'cancel' | 'edit' | 'partial' | 'merge'; entry: Entry } | null>(null);
  const [pendingReopen, setPendingReopen] = useState<string | null>(null);
  const [profileLanguage, setProfileLanguage] = useState<'hi' | 'en'>('hi');
  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileError, setProfileError] = useState('');
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string, undo?: () => void) => {
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    setToast({ message: tr(message), undo });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, undo ? 6000 : 3000);
  }, []);

  useEffect(() => () => {
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
  }, []);

  useEffect(() => {
    let active = true;
    let hydratedUserId: string | null = null;
    let authGeneration = 0;

    const hydrateUser = async (user: { id: string; email?: string; user_metadata?: Record<string, unknown> }) => {
      if (hydratedUserId === user.id) return;
      hydratedUserId = user.id;
      const generation = ++authGeneration;
      setAuthReady(false);
      setCloudReady(false);
      setUserId(user.id);
      setAccess({ kind: 'checking' });
      setSession({
        mode: 'google',
        name: String(user.user_metadata?.full_name || user.user_metadata?.name || 'Google उपयोगकर्ता'),
        email: user.email,
      });
      try {
        const cloudData = await loadCloudData(user.id);
        if (active && generation === authGeneration) {
          const loaded = cloudData ?? loadData(user.id);
          setData({ ...loaded, shopPhone: loaded.shopPhone ?? '' });
          setProfileName(loaded.shopName === 'मेरी दुकान' ? '' : loaded.shopName);
          setProfilePhone(loaded.shopPhone ?? '');
          setCloudReady(true);
        }
      } catch {
        if (active && generation === authGeneration) {
          const local = loadData(user.id);
          setData({ ...local, shopPhone: local.shopPhone ?? '' });
          setProfileName(local.shopName === 'मेरी दुकान' ? '' : local.shopName);
          setProfilePhone(local.shopPhone ?? '');
          showToast(tr('क्लाउड डेटा लोड नहीं हुआ। अभी क्लाउड सेव रोक दी गई है; इंटरनेट जांचें।'));
        }
      }
 
      if (!active || generation !== authGeneration) return;

      try {
        const [{ data: trial, error: trialError }, { data: subscription, error: subscriptionError }] = await Promise.all([
          supabase.from('user_trials').select('started_at,ends_at').eq('user_id', user.id).maybeSingle(),
          supabase.from('user_subscriptions').select('plan,status,current_period_start,current_period_end').eq('user_id', user.id).maybeSingle(),
        ]);
        if (trialError || subscriptionError) throw new Error('प्लान की स्थिति लोड नहीं हो सकी।');
        if (!active || generation !== authGeneration) return;
        const now = Date.now();
        const verifiedAccess: AccessState = subscription?.status === 'active' && new Date(subscription.current_period_end).getTime() > now
          ? { kind: 'paid', startedAt: subscription.current_period_start, endsAt: subscription.current_period_end, plan: subscription.plan }
          : trial && new Date(trial.ends_at).getTime() > now
            ? { kind: 'trial', startedAt: trial.started_at, endsAt: trial.ends_at }
            : { kind: 'expired', startedAt: trial?.started_at, endsAt: trial?.ends_at };
        setAccess(verifiedAccess);
        writeCachedAccess(user.id, verifiedAccess);
        if (verifiedAccess.kind === 'expired') setShowPricing(true);
      } catch {
        if (!active || generation !== authGeneration) return;
        const cachedAccess = readCachedAccess(user.id);
        if (cachedAccess && cachedAccess.kind !== 'expired') {
          setAccess(cachedAccess);
          showToast(tr('इंटरनेट उपलब्ध नहीं है। पिछली सत्यापित प्लान अवधि तक आपका ऑफलाइन डेटा खुल सकता है।'));
        } else {
          setAccess({ kind: 'unavailable' });
          showToast(tr('प्लान की स्थिति ऑनलाइन सत्यापित नहीं हो सकी। इंटरनेट आने पर दोबारा जाँचें; अभी दोबारा भुगतान न करें।'));
        }
      }
      if (active && generation === authGeneration) setAuthReady(true);
    };

    const { data: authListener } = supabase.auth.onAuthStateChange((event, authSession) => {
      if (authSession?.user && (event === 'INITIAL_SESSION' || event === 'SIGNED_IN')) {
        void hydrateUser(authSession.user);
      } else if (event === 'SIGNED_OUT') {
        setShowSignIn(false);
        authGeneration += 1;
        hydratedUserId = null;
        setUserId(null);
        setAccess({ kind: 'checking' });
        setCloudReady(false);
        setSession(null);
        setData(loadData());
        setAuthReady(true);
      } else if (event === 'INITIAL_SESSION' && !authSession) {
        authGeneration += 1;
        setShowSignIn(false);
        setAuthReady(true);
      }
    });

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const refreshDay = () => setTodayKey(new Date().toLocaleDateString('en-CA'));
    const now = new Date();
    const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
    const timer = window.setTimeout(() => { refreshDay(); }, Math.max(1000, nextMidnight - now.getTime() + 100));
    const safety = window.setInterval(refreshDay, 60_000);
    return () => { window.clearTimeout(timer); window.clearInterval(safety); };
  }, [todayKey]);

  useEffect(() => {
    if (!authReady || (userId && access.kind !== 'trial' && access.kind !== 'paid')) return;
    if (!saveData(data, userId)) {
      showToast(tr('इस डिवाइस की स्टोरेज भर गई है। जगह खाली करके दोबारा सेव करें।'));
    }
    if (!userId || !cloudReady) return;

    const syncCloud = () => {
      void saveCloudData(userId, data).catch(() => {
        showToast(tr('क्लाउड सेव नहीं हुआ। डेटा इस डिवाइस पर सुरक्षित है; इंटरनेट जांचें।'));
      });
    };
    const timer = window.setTimeout(syncCloud, 450);
    window.addEventListener('online', syncCloud);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('online', syncCloud);
    };
  }, [data, userId, authReady, cloudReady, access.kind]);


  useEffect(() => {
    if (!userId || !cloudReady) return;

    const channel = supabase
      .channel(`udhar-setu-data-${userId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'user_app_data', filter: `user_id=eq.${userId}` },
        (payload) => {
          const remoteRaw = (payload.new as { data?: unknown }).data;
          if (remoteRaw) {
            const remote = normalizeAppData(remoteRaw);
            if (!remote) {
              showToast(tr('क्लाउड में अमान्य डेटा मिला; मौजूदा डेटा सुरक्षित रखा गया।'));
              return;
            }
            setData((current) => JSON.stringify(current) === JSON.stringify(remote) ? current : remote);
          }
        }
      )
      .subscribe();

    return () => { void supabase.removeChannel(channel); };
  }, [userId, cloudReady]);

  useEffect(() => {
    if ('serviceWorker' in navigator && window.location.protocol === 'https:') {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

  const syncSubscription = useCallback((subscription: { plan: 'monthly' | 'yearly' | 'lifetime'; status: string; current_period_start: string; current_period_end: string } | null) => {
    if (subscription?.status === 'active' && new Date(subscription.current_period_end).getTime() > Date.now()) {
      const verifiedAccess: AccessState = { kind: 'paid', plan: subscription.plan, startedAt: subscription.current_period_start, endsAt: subscription.current_period_end };
      setAccess(verifiedAccess);
      if (userId) writeCachedAccess(userId, verifiedAccess);
      setShowPricing(false);
    }
  }, [userId]);

  useEffect(() => {
    if (!userId || (access.kind !== 'trial' && access.kind !== 'paid') || access.plan === 'lifetime' || !access.endsAt) return;
    const end = new Date(access.endsAt).getTime();
    const checkExpiry = () => {
      if (Date.now() < end) return;
      setAccess((current) => ({ kind: 'expired', startedAt: current.startedAt, endsAt: current.endsAt }));
      setModal(null);
      setShowPricing(true);
    };
    const timer = window.setTimeout(checkExpiry, Math.max(0, Math.min(end - Date.now(), 2147483647)));
    const interval = window.setInterval(checkExpiry, 60000);
    return () => { window.clearTimeout(timer); window.clearInterval(interval); };
  }, [userId, access.kind, access.endsAt]);

  const commit = useCallback((next: AppData, message: string): boolean => {
    if (userId && access.kind !== 'trial' && access.kind !== 'paid') return false;
    if (!saveData(next, userId)) {
      showToast(tr('इस डिवाइस की स्टोरेज भर गई है। जगह खाली करके दोबारा सेव करें।'));
      return false;
    }
    setData({ ...next });
    showToast(message);
    return true;
  }, [showToast, userId, access.kind]);

  const handleWhatsApp = (entry: Entry) => {
    const phone = cleanPhone(entry.phone);
    if (!phone) {
      showToast(tr('फोन नंबर सही नहीं है — पहले नंबर जोड़ें (पेंसिल आइकन)'));
      return;
    }
    if (!openWhatsApp({ ...entry, phone }, data.shopName)) {
      showToast(tr('WhatsApp नहीं खुला। ब्राउज़र की पॉप-अप अनुमति जाँचें।'));
      return;
    }
    const today = todayLocal();
    setData((current) => ({
      ...current,
      entries: current.entries.map((item) => item.id === entry.id ? { ...item, reminderSentOn: today } : item),
    }));
    showToast(tr('WhatsApp खुल गया — संदेश भेजने के बाद ही उसे भेजा हुआ मानें।'));
  };

  const handleCall = (entry: Entry) => {
    const phone = cleanPhone(entry.phone);
    if (!phone) { showToast(tr('फोन नंबर सही नहीं है')); return; }
    window.location.href = `tel:+91${phone}`;
  };

  const handleReopen = (historyId: string) => {
    if (pendingReopen) return;
    setPendingReopen(historyId);
    const next = reopenEntry(data, historyId);
    setPendingReopen(null);
    if (next === data) {
      showToast(tr('यह हिस्ट्री एंट्री अब उपलब्ध नहीं है।'));
      return;
    }
    commit(next, 'एंट्री दोबारा चालू उधार में खोली गई');
  };

  const navItems: Array<{ id: View; label: string; icon: typeof Wallet }> = [
    { id: 'active', label: data.language === 'en' ? 'Active credit' : 'चलता उधार', icon: Wallet },
    { id: 'history', label: data.language === 'en' ? 'History' : 'कैंसिलेशन', icon: ClipboardList },
    { id: 'pricing', label: data.language === 'en' ? 'Pricing' : tr("प्राइसिंग"), icon: Tag },
    { id: 'settings', label: data.language === 'en' ? 'Settings' : 'सेटिंग्स', icon: Settings },
  ];

  const redCount = useMemo(() => data.entries.filter((e) => {
    const [y, m, d] = e.date.split('-').map(Number);
    const taken = new Date(y, m - 1, d);
    const now = new Date();
    return Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() - taken.getTime()) / 86400000) >= 4;
  }).length, [data.entries, todayKey]);

  return (
    <div className="min-h-screen bg-blue-50/60 text-slate-900" style={{ fontFamily: "'Inter', 'Noto Sans Devanagari', system-ui, sans-serif" }}>
      {userId && <header className="sticky top-0 z-40 bg-blue-700 text-white shadow-lg" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="max-w-lg mx-auto px-4 py-3 flex items-center justify-between gap-2">
          <button onClick={() => setView('active')} className="flex items-center gap-2">
            <img src="/android-chrome-192x192.png" alt="Udhar Setu" className="w-9 h-9 rounded-xl bg-white object-contain p-0.5" />
            <div className="text-left">
              <p className="font-extrabold leading-tight">Udhar Setu</p>
              <p className="text-[11px] text-blue-200 leading-tight">{data.shopName}</p>
            </div>
          </button>
          <div className="flex items-center gap-1">
            <button
              onClick={() => { setShowPricing(true); }}
              className="relative px-3 py-2 rounded-xl text-sm font-semibold hover:bg-white/10 flex items-center gap-1.5"
            >
              <Tag size={18} />
              <span className="hidden xs:inline">{tr("प्राइसिंग")}</span>
            </button>
            <button onClick={() => userId ? setView('account') : setShowSignIn(true)} className="p-2.5 rounded-xl hover:bg-white/10" aria-label={tr("प्रोफाइल")}>
              <UserCircle size={22} />
            </button>
          </div>
        </div>
        {redCount > 0 && (
          <button onClick={() => setView('active')} className="w-full bg-red-600 text-white text-xs font-bold py-1.5 text-center">
            🔴 {redCount} {tr('उधार 4+ दिन पुराने — रिमाइंडर भेजें')}
          </button>
        )}
      </header>}

      {userId && access.kind !== 'checking' && access.kind !== 'unavailable' && (
        <div className="max-w-lg mx-auto px-4 pt-2">
          <div className={"rounded-xl border px-3 py-2 text-xs flex items-center justify-between gap-2 " + (access.kind === 'paid' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : access.kind === 'trial' ? 'border-blue-200 bg-blue-50 text-blue-800' : 'border-red-200 bg-red-50 text-red-800')}>
            <div className="min-w-0">
              <p className="font-bold">{tr('प्लान')}: {access.kind === 'paid' ? (access.plan === 'lifetime' ? 'Paid · Lifetime' : access.plan === 'yearly' ? tr('Paid · सालाना') : tr('Paid · 30 दिन')) : access.kind === 'trial' ? 'Free · Trial' : 'Expired'}</p>
              <p className="opacity-80">{tr('शुरू')}: {access.startedAt ? new Date(access.startedAt).toLocaleDateString(data.language === 'en' ? 'en-IN' : 'hi-IN') : '—'} · {tr('समाप्त')}: {access.endsAt ? new Date(access.endsAt).toLocaleDateString(data.language === 'en' ? 'en-IN' : 'hi-IN') : '—'}</p>
            </div>
            <button onClick={() => setShowPricing(true)} className="shrink-0 rounded-lg bg-white/80 px-2.5 py-1.5 font-bold">{access.kind === 'paid' ? tr("प्लान") : tr("रिचार्ज")}</button>
          </div>
        </div>
      )}

      <main className={userId ? "max-w-lg mx-auto px-4 pt-4 pb-24" : "w-full"}>
        {!userId ? <LandingPage onGetStarted={() => setShowSignIn(true)} onViewPlans={() => setShowPricing(true)} /> : access.kind === 'expired' ? (
          <ReadOnlyLedger data={data} />
        ) : access.kind === 'checking' || access.kind === 'unavailable' ? (
          <div className="rounded-2xl border border-amber-200 bg-white p-6 text-center">
            <h2 className="text-lg font-extrabold text-slate-900">{!userId ? 'Google से साइन इन करें' : access.kind === 'checking' ? tr("आपका प्लान जाँचा जा रहा है…") : access.kind === 'unavailable' ? tr("प्लान की स्थिति नहीं मिल सकी") : tr("आपका Free Trial समाप्त हो गया")}</h2>
            <p className="mt-2 text-sm text-slate-600">{!userId ? tr("साइन इन करते ही आपको 3 दिन का Free Trial मिलेगा।") : access.kind === 'checking' ? tr("कृपया कुछ क्षण प्रतीक्षा करें।") : access.kind === 'unavailable' ? tr("इंटरनेट या सर्वर की समस्या के कारण प्लान जाँचा नहीं जा सका। दोबारा जाँचें; अभी भुगतान करने की जरूरत नहीं है।") : tr("Udhar Setu इस्तेमाल जारी रखने के लिए प्लान रिचार्ज करें।")}</p>
            {!userId ? <button onClick={() => setShowSignIn(true)} className="mt-4 rounded-xl bg-blue-700 px-5 py-3 font-bold text-white">{tr("Google से साइन इन")}</button> : access.kind === 'unavailable' ? <button onClick={() => window.location.reload()} className="mt-4 rounded-xl bg-blue-700 px-5 py-3 font-bold text-white">{tr("फिर से जाँचें")}</button> : null}
          </div>
        ) : !data.shopName.trim() || data.shopName === 'मेरी दुकान' || cleanPhone(data.shopPhone).length !== 10 ? (
          <div className="bg-white border border-blue-100 rounded-3xl p-6 space-y-4">
            <div className="text-center">
              <div className="mx-auto mb-3 w-14 h-14 rounded-2xl bg-blue-50 flex items-center justify-center text-blue-700"><Store size={28} /></div>
              <h2 className="text-xl font-extrabold text-slate-900">{tr("आपकी दुकान की जानकारी")}</h2>
              <p className="mt-1 text-sm text-slate-500">{tr("बस एक बार भरें। आपकी प्रोफाइल अपने आप सेव हो जाएगी।")}</p>
            </div>
            <label className="block text-sm font-semibold text-slate-700">{tr('दुकान का नाम')}
              <input value={profileName} onChange={(e) => setProfileName(e.target.value)} maxLength={60} placeholder={tr("जैसे शर्मा जनरल स्टोर")} className="mt-1 w-full border border-slate-300 rounded-2xl px-4 py-3 font-normal" />
            </label>
            <label className="block text-sm font-semibold text-slate-700">{tr('मोबाइल नंबर')}
              <div className="mt-1 flex items-center gap-2 border border-slate-300 rounded-2xl px-4"><Phone size={18} className="text-slate-400" /><span className="text-slate-500">+91</span><input value={profilePhone} onChange={(e) => setProfilePhone(e.target.value.replace(/\D/g, '').slice(0, 10))} inputMode="numeric" maxLength={10} placeholder={tr("10 अंकों का नंबर")} className="w-full py-3 outline-none font-normal" /></div>
            </label>
            <fieldset className="space-y-2">
              <legend className="text-sm font-semibold text-slate-700">{tr("भाषा / Language")}</legend>
              <div className="flex gap-2">
                {(['hi', 'en'] as const).map((lang) => (
                  <button key={lang} type="button" aria-pressed={profileLanguage === lang} onClick={() => setProfileLanguage(lang)}
                    className={`flex-1 rounded-xl border px-4 py-3 font-semibold ${profileLanguage === lang ? 'bg-blue-700 text-white border-blue-700' : 'bg-white text-slate-700 border-slate-300'}`}>
                    {lang === 'hi' ? 'हिंदी' : 'English'}
                  </button>
                ))}
              </div>
            </fieldset>
            {profileError && <p role="alert" className="text-sm text-red-600">{profileError}</p>}
            <button onClick={() => { const phone = cleanPhone(profilePhone); if (!profileName.trim()) { setProfileError(tr("दुकान का नाम लिखें।")); return; } if (phone.length !== 10) { setProfileError(tr("सही 10 अंकों का मोबाइल नंबर लिखें।")); return; } commit({ ...data, shopName: profileName.trim(), shopPhone: phone, language: profileLanguage }, profileLanguage === 'en' ? 'Shop profile saved' : 'दुकान की प्रोफाइल सेव हो गई'); setProfileError(''); }} className="w-full py-3.5 rounded-2xl bg-blue-700 text-white font-bold">{tr("सेव करें और आगे बढ़ें")}</button>
          </div>
        ) : (
          <>
        {view === 'active' && (
          <>
            <QuickEntry data={data} todayKey={todayKey} onCommit={commit} />
            <div className="mt-5">
              <ActiveView
                data={data}
                todayKey={todayKey}
                onWhatsApp={handleWhatsApp}
                onCall={handleCall}
                onCancel={(e) => setModal({ kind: 'cancel', entry: e })}
                onEdit={(e) => setModal({ kind: 'edit', entry: e })}
                onPartial={(e) => setModal({ kind: 'partial', entry: e })}
                onMerge={(e) => setModal({ kind: 'merge', entry: e })}
              />            </div>
          </>
        )}
        {view === 'history' && <HistoryView data={data} onReopen={handleReopen} />}
        {view === 'settings' && (
          <SettingsView
            data={data}
            onCommit={commit}
            shopName={data.shopName}
            onShopName={(name) => setData({ ...data, shopName: name })}
          />
        )}
        {view === 'pricing' && <PricingInline onStart={(plan) => { setPricingPlan(plan); setShowPricing(true); }} />}
        {view === 'account' && <AccountView session={session} data={data} onOpenSignIn={() => setShowSignIn(true)} onSignOut={() => { void supabase.auth.signOut().then(({ error }) => { if (error) showToast(tr('साइन आउट नहीं हुआ')); }); }} />}
          </>
        )}
      </main>

      {userId && access.kind !== 'expired' && <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <div className="max-w-lg mx-auto grid grid-cols-4">
          {navItems.map((n) => {
            const active = view === n.id;
            return (
              <button
                key={n.id}
                onClick={() => setView(n.id)}
                className={`flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold transition ${active ? 'text-blue-700' : 'text-slate-400'}`}
              >
                <n.icon size={20} />
                {n.label}
              </button>
            );
          })}
        </div>
      </nav>}

      {toast && (
        <div className="fixed bottom-20 left-0 right-0 z-50 px-4 pointer-events-none">
          <div className="max-w-lg mx-auto bg-slate-900 text-white rounded-2xl px-4 py-3 shadow-2xl flex items-center gap-3 text-sm font-semibold pointer-events-auto">
            <span className="flex-1">{toast.message}</span>
            {toast.undo && (
              <button onClick={() => { toast.undo!(); setToast(null); }} className="flex items-center gap-1 text-blue-300 font-bold">
                <Undo2 size={14} /> {tr('वापस लें')}
              </button>
            )}
            <button onClick={() => setToast(null)} aria-label={tr("बंद करें")}><X size={16} /></button>
          </div>
        </div>
      )}

      <SignInModal
        open={showSignIn}
        onGoogle={async () => {
          try {
            const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } });
            if (error) throw error;
            setShowSignIn(false);
          } catch (error) {
            throw error instanceof Error ? error : new Error('Google साइन-इन के लिए इंटरनेट कनेक्शन जांचें।');
          }
        }}
      />

      {paymentOrderId && (
        <PaymentResultPage
          orderId={paymentOrderId}
          userId={userId}
          onRequireSignIn={() => setShowSignIn(true)}
          onSubscriptionChange={syncSubscription}
          onOpenPlans={() => {
            setPaymentOrderId(null);
            setShowPricing(access.kind !== 'paid');
            window.history.replaceState({}, '', window.location.pathname + window.location.hash);
          }}
        />
      )}

      <PricingModal
        open={!paymentOrderId && showPricing}
        initialPlan={pricingPlan}
        onClose={() => setShowPricing(false)}
        data={data}
        userId={userId}
        onSubscriptionChange={syncSubscription}
        onRequireSignIn={() => setShowSignIn(true)}
      />

      {access.kind !== 'expired' && modal?.kind === 'cancel' && <CancelModal entry={modal.entry} data={data} onClose={() => setModal(null)} onCommit={commit} onCancelled={() => setView('history')} />}
      {access.kind !== 'expired' && modal?.kind === 'edit' && <EditModal entry={modal.entry} data={data} onClose={() => setModal(null)} onCommit={commit} />}
      {access.kind !== 'expired' && modal?.kind === 'partial' && <PartialModal entry={modal.entry} data={data} onClose={() => setModal(null)} onCommit={commit} />}
      {access.kind !== 'expired' && modal?.kind === 'merge' && <MergeModal entry={modal.entry} data={data} onClose={() => setModal(null)} onCommit={commit} />}
    </div>
  );
}

function PricingInline({ onStart }: { onStart: (plan: 'monthly' | 'yearly') => void }) {
  return (
    <div className="space-y-4">
      <div className="text-center">
        <Tag size={36} className="mx-auto text-blue-700 mb-2" />
        <h2 className="text-xl font-extrabold">Udhar Setu — दुकानदार प्लान</h2>
        <p className="text-sm text-slate-500 mt-1">{tr("अपनी जरूरत के अनुसार अवधि चुनें।")}</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-white rounded-2xl border-2 border-blue-200 p-4 text-center">
          <p className="text-sm font-bold text-slate-700">30 दिन</p>
          <p className="text-2xl font-extrabold text-blue-700 mt-2">₹300</p>
          <button onClick={() => onStart('monthly')} className="mt-4 w-full py-3 rounded-xl bg-blue-700 text-white text-sm font-bold">{tr("मासिक चुनें")}</button>
        </div>
        <div className="bg-white rounded-2xl border-2 border-emerald-200 p-4 text-center">
          <p className="text-sm font-bold text-slate-700">365 दिन</p>
          <p className="text-2xl font-extrabold text-emerald-700 mt-2">₹3,000</p>
          <button onClick={() => onStart('yearly')} className="mt-4 w-full py-3 rounded-xl bg-emerald-700 text-white text-sm font-bold">{tr("सालाना चुनें")}</button>
        </div>
      </div>
      <p className="text-xs text-center text-slate-500">{tr("Cashfree से सुरक्षित भुगतान · अवधि पूरी होने पर मैन्युअल नवीनीकरण")}</p>
    </div>
  );
}

function AccountView({ session, data, onOpenSignIn, onSignOut }: { session: { mode: 'google'; name?: string; email?: string } | null; data: AppData; onOpenSignIn: () => void; onSignOut: () => void }) {
  return (
    <div className="bg-white rounded-3xl border border-slate-200 p-6 text-center space-y-3">
      <UserCircle size={48} className="mx-auto text-slate-300" />
      {session?.mode === 'google' ? (
        <>
          <p className="font-bold text-lg">{session.name}</p>
          <p className="text-sm text-slate-500">{session.email}</p>
          <div className="w-full rounded-2xl bg-slate-50 p-3 text-left text-sm space-y-2">
            <p><span className="text-slate-500">दुकान का नाम:</span> <strong>{data.shopName || '—'}</strong></p>
            <p><span className="text-slate-500">मोबाइल नंबर:</span> <strong>{data.shopPhone ? `+91 ${data.shopPhone}` : '—'}</strong></p>
          </div>
          <button onClick={onSignOut} className="w-full py-3 rounded-2xl border border-slate-300 font-bold text-slate-700">{tr("साइन आउट")}</button>
        </>
      ) : (
        <>
          <p className="font-bold text-lg">{tr("साइन इन करें")}</p>
          <p className="text-sm text-slate-500">{tr("अपना हिसाब सुरक्षित रखने के लिए साइन इन करें।")}</p>
          <button onClick={onOpenSignIn} className="w-full py-3 rounded-2xl bg-blue-700 text-white font-bold">{tr("साइन इन / अकाउंट")}</button>
        </>
      )}
    </div>
  );
}
