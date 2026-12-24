# Design Brief — Istanbul Portrait

## 1. Product purpose
Lets international travelers browse curated Istanbul portrait photoshoot packages and locations, check live slot availability, and reserve a session online with zero upfront deposit.

## 2. Primary user
An international leisure traveler (couple, solo visitor, or proposal planner) researching and booking an Istanbul photoshoot on a mobile phone or laptop 1–14 days before their trip, browsing in one of six supported languages (EN, DE, FR, ES, RU, RO) and their preferred currency.

## 3. Principles
1. **Photography is the surface; chrome retreats.** Never let badges, glassmorphism, decorative glows, or heavy boxes compete with real Istanbul portraits.
2. **Transparent price and zero-deposit trust beat urgency tricks.** Show exact live pricing, session duration, and cash-on-shoot-day terms upfront rather than fake scarcity or FOMO banners.
3. **One clear booking path per viewport.** Discovery flows directly into live availability and booking; WhatsApp supports questions without overlapping or competing with primary booking controls.
4. **Preserve SEO, CMS themes, and 6-locale parity over one-off visual novelty.** Every UI decision must honor semantic heading order, structured data, all 14 CMS-selectable theme palettes, and intentional light/dark contrast.

## 4. Success metric
A first-time visitor compares packages, picks a date and time on a package detail page, and completes either a confirmed zero-deposit booking or a prefilled WhatsApp inquiry within 90 seconds without encountering broken media, overlapping controls, or hidden pricing.

## 5. Out of scope
- Does not collect online card prepayments or upfront deposits for standard bookings (payment is cash on shoot day).
- Does not operate as a multi-photographer marketplace or third-party agency directory.
- Does not allow public visitors to upload, edit, or curate portfolio galleries (managed via Admin and Google Drive).
- Does not hardcode a single static color palette over the CMS-driven 14-theme system or alter localized SEO URL slugs.

## 6. Learned constraints
*(Append-only — records standing design corrections as they occur.)*
- **2026-12-24:** Inner page heroes (`PageHeroSection`) display only `title` and `subtitle` — never add a bottom metadata/stats rail (`4.6 (80) · 12 Packages · €56 – €350 · €0 Deposit · 48h`) to inner page headers.
- **2026-12-24:** Blog detail pages must match the full `container` width of the rest of the site (left-aligned header, full-width cover, 8/4 desktop grid with sticky TOC sidebar) rather than a narrow centered single column.

## 7. Fold classes used
- **2026-12-24** — `full-bleed-overlay` — home (`/en`). Full-bleed Istanbul portrait hero with trust bar, dual CTAs, and returning-visitor card.
