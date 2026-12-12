import { ArrowRight, BookOpen, CheckCircle2, ClipboardList, Clock3, CreditCard, HeartHandshake, IndianRupee, LockKeyhole, Mail, Phone, ShieldCheck, Store, Wallet } from 'lucide-react';

interface Props {
  onGetStarted: () => void;
  onViewPlans: () => void;
}

const owner = {
  name: 'Virendra Sharma',
  email: 'virendra.sharma99978@gmail.com',
  phone: '9997869582',
};

export default function LandingPage({ onGetStarted, onViewPlans }: Props) {
  return (
    <div className="min-h-screen bg-[#f7faff] text-slate-800">
      <header className="sticky top-0 z-30 border-b border-blue-100/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <a href="#home" className="flex items-center gap-3">
            <img src="/android-chrome-192x192.png" alt="Udhar Setu" className="h-10 w-10 rounded-xl object-contain" />
            <span className="text-lg font-extrabold tracking-tight text-slate-900">Udhar Setu</span>
          </a>
          <nav className="hidden items-center gap-6 text-sm font-semibold text-slate-600 md:flex">
            <a href="#features" className="hover:text-blue-700">Features</a>
            <a href="#pricing" className="hover:text-blue-700">Pricing</a>
            <a href="#about" className="hover:text-blue-700">About</a>
            <a href="#contact" className="hover:text-blue-700">Contact</a>
          </nav>
          <button onClick={onGetStarted} className="rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-800">Sign in</button>
        </div>
      </header>

      <main id="home">
        <section className="relative overflow-hidden px-4 py-16 sm:px-6 sm:py-24">
          <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-sky-200/50 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-28 -left-20 h-72 w-72 rounded-full bg-indigo-100/70 blur-3xl" />
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 md:grid-cols-[1.1fr_.9fr]">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-white px-3 py-1.5 text-xs font-bold text-blue-700 shadow-sm"><Store size={14} /> A simpler way to manage shop credit</span>
              <h1 className="mt-6 max-w-2xl text-4xl font-black leading-tight tracking-tight text-slate-950 sm:text-6xl">Every credit entry, <span className="text-blue-700">clearly connected.</span></h1>
              <p className="mt-5 max-w-xl text-base leading-8 text-slate-600 sm:text-lg">Udhar Setu helps shopkeepers keep customer credit records organised, follow up with confidence and stay on top of outstanding balances.</p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <button onClick={onGetStarted} className="inline-flex items-center justify-center gap-2 rounded-2xl bg-blue-700 px-6 py-4 font-bold text-white shadow-lg shadow-blue-700/20 transition hover:-translate-y-0.5 hover:bg-blue-800">Get started <ArrowRight size={18} /></button>
                <a href="#features" className="rounded-2xl border border-slate-200 bg-white px-6 py-4 text-center font-bold text-slate-700 transition hover:border-blue-200 hover:text-blue-700">Explore features</a>
              </div>
              <p className="mt-4 text-xs text-slate-500">Free 3-day trial · Secure Google sign-in · Designed for everyday shop use</p>
            </div>
            <div className="rounded-[2rem] border border-white bg-white p-4 shadow-2xl shadow-blue-900/10 sm:p-6">
              <div className="rounded-3xl bg-gradient-to-br from-blue-700 to-indigo-800 p-5 text-white">
                <div className="flex items-center justify-between"><span className="text-sm font-semibold text-blue-100">Your shop overview</span><span className="rounded-full bg-white/15 px-3 py-1 text-xs">Sample layout</span></div>
                <p className="mt-6 text-sm text-blue-100">Keep your records in one place</p>
                <p className="mt-1 text-3xl font-extrabold">Udhar Setu</p>
                <div className="mt-6 grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-white/10 p-4"><Wallet size={20}/><p className="mt-3 text-xs text-blue-100">Credit records</p><p className="mt-1 font-bold">Organised</p></div>
                  <div className="rounded-2xl bg-white/10 p-4"><Clock3 size={20}/><p className="mt-3 text-xs text-blue-100">Follow-ups</p><p className="mt-1 font-bold">On time</p></div>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 p-2 pt-4 text-center text-xs font-semibold text-slate-600 sm:gap-3">
                <div className="rounded-2xl bg-blue-50 p-3"><ClipboardList className="mx-auto mb-2 text-blue-700"/>Simple entries</div>
                <div className="rounded-2xl bg-emerald-50 p-3"><CheckCircle2 className="mx-auto mb-2 text-emerald-700"/>Clear history</div>
                <div className="rounded-2xl bg-violet-50 p-3"><HeartHandshake className="mx-auto mb-2 text-violet-700"/>Easy reminders</div>
              </div>
            </div>
          </div>
        </section>

        <section id="features" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="mx-auto max-w-2xl text-center"><p className="text-sm font-bold uppercase tracking-widest text-blue-700">Made for daily business</p><h2 className="mt-3 text-3xl font-extrabold text-slate-950">The essentials, thoughtfully organised</h2><p className="mt-3 leading-7 text-slate-600">Spend less time searching through notebooks and more time looking after your customers.</p></div>
          <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { icon: ClipboardList, title: 'Quick credit entries', text: 'Record customer names, amounts, dates and notes in a straightforward workflow.', color: 'bg-blue-50 text-blue-700' },
              { icon: Store, title: 'Customer history', text: 'Keep past and current credit activity together for easier reference.', color: 'bg-violet-50 text-violet-700' },
              { icon: Clock3, title: 'Overdue reminders', text: 'Spot older outstanding entries and open WhatsApp to follow up with customers.', color: 'bg-amber-50 text-amber-700' },
              { icon: Wallet, title: 'Payment tracking', text: 'Record partial payments and keep the remaining balance visible.', color: 'bg-emerald-50 text-emerald-700' },
              { icon: LockKeyhole, title: 'Your account', text: 'Sign in with Google to connect your account and access supported cloud sync.', color: 'bg-sky-50 text-sky-700' },
              { icon: BookOpen, title: 'History & records', text: 'Review settled or cancelled entries when you need to look back.', color: 'bg-rose-50 text-rose-700' },
            ].map(({ icon: Icon, title, text, color }) => <article key={title} className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-lg"><div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${color}`}><Icon size={23}/></div><h3 className="mt-5 text-lg font-extrabold text-slate-900">{title}</h3><p className="mt-2 text-sm leading-6 text-slate-600">{text}</p></article>)}
          </div>
        </section>

        <section id="pricing" className="bg-white px-4 py-16 sm:px-6">
          <div className="mx-auto max-w-6xl">
            <div className="text-center"><p className="text-sm font-bold uppercase tracking-widest text-blue-700">Simple pricing</p><h2 className="mt-3 text-3xl font-extrabold text-slate-950">Choose the time that works for you</h2><p className="mt-3 text-slate-600">Start with a 3-day free trial. Choose a plan when you are ready.</p></div>
            <div className="mx-auto mt-9 grid max-w-3xl gap-5 md:grid-cols-2">
              <article className="rounded-3xl border border-blue-100 bg-blue-50/60 p-7"><div className="flex items-center gap-2 text-sm font-bold text-blue-800"><CreditCard size={18}/> Monthly plan</div><p className="mt-5 text-4xl font-black text-slate-950">₹300 <span className="text-base font-semibold text-slate-500">/ 30 days</span></p><p className="mt-2 text-sm text-slate-600">A flexible month-to-month option.</p><button onClick={onViewPlans} className="mt-6 w-full rounded-xl bg-blue-700 px-5 py-3 font-bold text-white hover:bg-blue-800">Continue</button></article>
              <article className="rounded-3xl border-2 border-blue-700 bg-white p-7 shadow-xl shadow-blue-900/10"><div className="flex items-center gap-2 text-sm font-bold text-blue-800"><IndianRupee size={18}/> Yearly plan <span className="rounded-full bg-emerald-100 px-2 py-1 text-[10px] text-emerald-800">Annual</span></div><p className="mt-5 text-4xl font-black text-slate-950">₹3,000 <span className="text-base font-semibold text-slate-500">/ 365 days</span></p><p className="mt-2 text-sm text-slate-600">One payment for a full year of access.</p><button onClick={onViewPlans} className="mt-6 w-full rounded-xl bg-blue-700 px-5 py-3 font-bold text-white hover:bg-blue-800">Continue</button></article>
            </div>
            <p className="mt-5 text-center text-xs text-slate-500">Payments are processed through Cashfree. Plans are time-limited and require manual renewal.</p>
          </div>
        </section>

        <section id="about" className="mx-auto grid max-w-6xl gap-8 px-4 py-16 sm:px-6 md:grid-cols-[1.1fr_.9fr]">
          <div><p className="text-sm font-bold uppercase tracking-widest text-blue-700">About Udhar Setu</p><h2 className="mt-3 text-3xl font-extrabold text-slate-950">Helping local businesses keep a clearer account</h2><p className="mt-4 leading-8 text-slate-600">Udhar Setu is a simple digital credit-record and customer follow-up tool created with everyday shopkeepers in mind. Our aim is to make routine record-keeping easier to understand and manage, without making the experience feel complicated.</p><p className="mt-3 leading-8 text-slate-600">We focus on practical tools: quick entries, customer history, payment tracking and convenient reminders. We believe useful business software should feel approachable, dependable and straightforward.</p></div>
          <div className="rounded-3xl border border-blue-100 bg-white p-7 shadow-sm"><div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-700"><Store size={24}/></div><h3 className="mt-4 text-xl font-extrabold text-slate-900">The person behind the service</h3><p className="mt-2 text-sm leading-6 text-slate-600">Udhar Setu is operated by its owner, who is responsible for the service and customer communication.</p><div className="mt-5 border-t border-slate-100 pt-5"><p className="font-bold text-slate-900">{owner.name}</p><p className="mt-2 flex items-center gap-2 text-sm text-slate-600"><Mail size={16}/>{owner.email}</p><p className="mt-2 flex items-center gap-2 text-sm text-slate-600"><Phone size={16}/>{owner.phone}</p></div></div>
        </section>

        <section id="policies" className="bg-white px-4 py-16 sm:px-6">
          <div className="mx-auto max-w-6xl"><div className="text-center"><p className="text-sm font-bold uppercase tracking-widest text-blue-700">Transparency matters</p><h2 className="mt-3 text-3xl font-extrabold text-slate-950">Policies & important information</h2><p className="mt-3 text-slate-600">Please read these terms before creating an account or purchasing a plan.</p></div>
            <div className="mt-9 grid gap-4 md:grid-cols-2">
              <article id="privacy" className="scroll-mt-24 rounded-3xl border border-slate-100 bg-[#f8faff] p-6"><div className="flex items-center gap-3"><ShieldCheck className="text-blue-700"/><h3 className="text-lg font-extrabold">Privacy Policy</h3></div><p className="mt-3 text-sm leading-6 text-slate-600">We collect information needed to provide the service, such as Google account identity, shop profile details and the customer credit records you choose to enter. App records may be stored on your device and, when you are signed in and cloud sync is available, in our Supabase-hosted service.</p><p className="mt-2 text-sm leading-6 text-slate-600">We use this information to operate your account, save and synchronise records, provide support and manage subscriptions. Payments are handled by Cashfree; we do not ask you to share payment passwords or UPI PINs with us. We do not sell personal information. Keep your device and Google account secure, and enter only customer information you are authorised to maintain.</p><p className="mt-2 text-sm leading-6 text-slate-600">For privacy questions or requests about your information, contact the owner using the details below. We will review requests and respond subject to applicable law and records we are required to retain.</p></article>
              <article id="terms" className="scroll-mt-24 rounded-3xl border border-slate-100 bg-[#f8faff] p-6"><div className="flex items-center gap-3"><BookOpen className="text-violet-700"/><h3 className="text-lg font-extrabold">Terms & Conditions</h3></div><p className="mt-3 text-sm leading-6 text-slate-600">By using Udhar Setu, you agree to use it lawfully and provide accurate account and shop information. You are responsible for the customer records you enter, checking balances for accuracy, obtaining any permissions required to store customer information and keeping your sign-in account secure.</p><p className="mt-2 text-sm leading-6 text-slate-600">Udhar Setu is a record-keeping and reminder tool; it does not collect debts, guarantee customer payments or replace your own accounting, legal or tax advice. Do not misuse the service, attempt unauthorised access or enter information you are not entitled to use.</p><p className="mt-2 text-sm leading-6 text-slate-600">Access to paid features is available for the purchased plan period after payment verification. The monthly plan lasts 30 days and the yearly plan lasts 365 days. Plans do not automatically renew; a new payment is required to continue after expiry. We may update the service or these terms, subject to applicable law.</p></article>
              <article id="refund" className="scroll-mt-24 rounded-3xl border border-slate-100 bg-[#f8faff] p-6"><div className="flex items-center gap-3"><CreditCard className="text-emerald-700"/><h3 className="text-lg font-extrabold">Refund & Cancellation Policy</h3></div><p className="mt-3 text-sm leading-6 text-slate-600">Udhar Setu plans are purchased for a fixed access period: 30 days for ₹300 or 365 days for ₹3,000. Plans do not auto-renew, so there is no recurring renewal to cancel. You may stop using the service at any time.</p><p className="mt-2 text-sm leading-6 text-slate-600">If you were charged more than once for the same order, paid but did not receive access after successful verification, or believe a payment was made in error, contact us with the Cashfree order reference and payment date. We will investigate and, where a refund is due under applicable law or payment rules, arrange it through the appropriate payment process.</p><p className="mt-2 text-sm leading-6 text-slate-600">Approved refunds are returned to the original payment method where supported by the payment provider. Processing time depends on the provider and bank. Contact us before sharing sensitive payment information; never send a UPI PIN, OTP or card security code.</p></article>
              <article id="contact" className="scroll-mt-24 rounded-3xl border border-slate-100 bg-[#f8faff] p-6"><div className="flex items-center gap-3"><Mail className="text-rose-700"/><h3 className="text-lg font-extrabold">Contact & Support</h3></div><p className="mt-3 text-sm leading-6 text-slate-600">For account help, payment issues, privacy questions, refund requests or general support, contact the owner:</p><p className="mt-4 font-bold text-slate-900">{owner.name}</p><a className="mt-2 block break-all text-sm font-semibold text-blue-700 underline" href={`mailto:${owner.email}`}>{owner.email}</a><a className="mt-2 block text-sm font-semibold text-blue-700 underline" href={`tel:+91${owner.phone}`}>+91 {owner.phone}</a></article>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-slate-950 px-4 py-10 text-slate-300 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            <div><div className="flex items-center gap-3"><img src="/android-chrome-192x192.png" alt="" className="h-9 w-9 rounded-lg"/><span className="text-lg font-extrabold text-white">Udhar Setu</span></div><p className="mt-3 max-w-sm text-sm leading-6 text-slate-400">A clearer, simpler way for shopkeepers to manage customer credit records and follow-ups.</p></div>
            <div><h3 className="font-bold text-white">Explore</h3><div className="mt-3 grid gap-2 text-sm"><a href="#about" className="hover:text-white">About Us</a><a href="#pricing" className="hover:text-white">Pricing</a><a href="#contact" className="hover:text-white">Contact Us</a></div></div>
            <div><h3 className="font-bold text-white">Legal</h3><div className="mt-3 grid gap-2 text-sm"><a href="#privacy" className="hover:text-white">Privacy Policy</a><a href="#terms" className="hover:text-white">Terms & Conditions</a><a href="#refund" className="hover:text-white">Refund & Cancellation Policy</a></div></div>
          </div>
          <div className="mt-8 border-t border-white/10 pt-5 text-xs text-slate-500">© {new Date().getFullYear()} Udhar Setu. All rights reserved. <span className="block mt-1">Owned and operated by {owner.name}.</span></div>
        </div>
      </footer>
    </div>
  );
}
