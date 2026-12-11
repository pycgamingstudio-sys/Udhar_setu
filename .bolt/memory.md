# Project memory

## Product intent & audience

- **Udhar Setu**: mobile-first PWA for Indian local shopkeepers to manage customer credit (udhar); built on Vite + React.
- Primary users: Hindi/Hinglish-speaking shopkeepers using the app at a busy shop counter, often one-thumb and offline.
- Monetization: single shopkeeper plan — ₹300/month (₹3,000/year optional saver), with a demo-friendly CTA.
- App structure: quick "कन्वर्ट" entry flow, active-udhar list, cancellation history, pricing, settings/account views, all reachable from top bar/menu.

## Brand personality & voice

- Friendly, simple, "प्यारा सा" — warm and approachable, not accounting-software.
- Hindi/Hinglish labels throughout (e.g., "चलता उधार", "कन्वर्ट", "कैंसिलेशन", "सब क्लियर!").
- No ERP jargon; plain conversational reminders and prompts (WhatsApp message includes shop name, customer name, amount, days old).

## Visual design & UX direction

- Light mode, high contrast, clutter-free; soft light backgrounds with Royal Blue accent (#1D4ED8 / #2563EB).
- Crisp rounded cards, large one-thumb-tappable targets; ₹ currency formatting (no `.00` for whole rupees).
- Red styling reserved for `days > 4` overdue items (pinned to top of list, oldest first); orange warnings for customers with existing active udhar.
- Devanagari font loaded for crisp Hindi rendering.
- Patterns to prefer: zero-state screens with warmth ("सब क्लियर!"), subtle status badges (e.g., "रिमाइंडर भेजा" sent-today indicator), undo toasts, instant inline suggestions while typing.
- Avoid: heavy data tables, dense dashboards, complex modals without guardrails.

## Decisions, constraints & rationale

- **localStorage as sole persistence** (explicit spec request) — offline-first, weak-network tolerant; JSON export/import for backup.
- **Google sign-in is a demo stub**; "Skip / सीधे ऐप में जाएं" testing button for instant entry — structured for later Firebase/Supabase/OAuth wiring.
- Day aging computed with local timezone midnight/date logic; red alert threshold strictly `days > 4`.
- Phone numbers auto-cleaned (strip spaces/dashes/leading 0/+91); WhatsApp links use `wa.me/91<number>`.
- Safe destructive actions: cancel requires typing YES; delete distinct from cancel; double-confirm on clear-all; undo toast after actions.
- Partial payments create a reduced balance; entries tracked independently so each udhar's age stays accurate; merge option available.
- Duplicate-tap guard, Enter/next keyboard flow, backdated entry support.
- Full PWA: manifest (standalone, 192/512 icons, theme color) + service worker; per spec, icon packages come from lucide-react only (see `.bolt/prompt` global instructions).

## Open questions & assumptions

- Real auth provider (Firebase/Supabase/OAuth) not yet chosen — sign-in is non-functional until wired.
- Shop name for WhatsApp reminders is user-configurable in Settings; default placeholder assumed.
- Reminder sent-today indicator is localStorage-based; syncing across devices is out of scope until cloud backend exists.
- Assume single-device/single-shopkeeper usage until accounts/sync are added.