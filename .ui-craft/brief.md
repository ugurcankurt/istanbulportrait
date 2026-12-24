# Design Brief — istanbulportrait.com

## 1. Product purpose
Lets international travelers compare transparent EUR photography packages and reserve a private Istanbul photoshoot online with €0 upfront deposit and 48-hour gallery delivery.

## 2. Primary user
An international traveler (couple, solo, family, or proposer) planning or currently on a trip to Istanbul, browsing on a mobile phone (375–430px) during a 2–5 minute session in English, German, French, Spanish, Russian, or Romanian.

## 3. Principles
1. **The photographs carry the page, never the chrome.** Real Istanbul session photography and clean editorial typography (`Fraunces` + `Plus Jakarta Sans`) lead; borders, badges, and UI decoration stay quiet and neutral.
2. **Zero-deposit clarity beats urgency tricks.** Always state exact EUR totals, inclusions, and "€0 due today — pay in cash on shoot day" right next to every booking action; never use fake timers, artificial delays, or hidden fees.
3. **Phone-first trust before the scroll.** On a 375px viewport, the core promise, verified Google review proof, and primary action must be visible without scrolling and without overlapping fixed widgets.
4. **Local precision over generic travel clichés.** Speak in concrete Istanbul light hours, neighborhoods, and real session logistics (since 2011) rather than abstract phrases like "timeless memories."
5. **Touch accuracy and speed override decorative motion.** Every interactive target on touch screens meets 44×44px, `prefers-reduced-motion` is respected globally, and transitions never delay booking intent.

## 4. Success metric for the surface
A first-time mobile visitor understands what is included, sees the exact EUR total with €0 upfront deposit, and either selects a date/time to start checkout or opens a prefilled WhatsApp inquiry within 60 seconds of landing.

## 5. Out of scope
- Does not collect online credit card prepayments or upfront deposits for standard bookings
- Does not operate as a multi-vendor photographer marketplace or bidding directory
- Does not support locales outside the 6 active languages (`en`, `ru`, `es`, `fr`, `de`, `ro`)
- Does not use stock photography, unverified counts, or fabricated awards/press mentions
- Does not interrupt browsing with aggressive exit-intent or full-screen promotional popups

## 6. Learned constraints
- **2026-12-24** — Keep desktop navigation at `lg:` (1024px+) so 768px tablets use the drawer cleanly without logo/link collision.
- **2026-12-24** — Use shadcn/ui on `@base-ui/react` (`render={<Link />}` + `nativeButton={false}`, never `asChild`) and keep all touch controls at `>= 44px` (`h-11`).
- **2026-12-24** — Keep the warm OKLCH editorial palette (`app/globals.css`) and preserve single-H1 semantic HTML for both SEO and AI agent extractability.
