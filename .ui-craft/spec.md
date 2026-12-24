# Composition Spec — Istanbul Portrait

## Surface: Homepage Hero

### Composition

**Recipe:** `recipe-landing.md` → `full-bleed-overlay` (Bottom-Anchored Editorial Framing)
**Why:** Brief Principle 1 ("Photography is the surface; chrome retreats") requires keeping the upper 45–55% of the full-bleed Istanbul portrait photograph unobstructed so subjects' faces and the skyline breathe, while anchoring H1, subtitle, dual CTAs, and the hairline proof rail cleanly in the lower atmospheric scrim.

### Layout skeleton

Desktop (1280px+)
┌────────────────────────────────────────────────────────────┐
│ [TopDiscountBanner]                                        │
│ [Logo]         [Home Packages Locations Blog About]  [⚙]   │
├────────────────────────────────────────────────────────────┤
│                                                            │
│          (Unobstructed Istanbul portrait window)           │
│                                                            │
│  ┌──────────────────────────────┐  ┌────────────────────┐  │
│  │ H1 Display (40–72px Serif)   │  │ [ResumeViewingCard]│  │
│  │ Subtitle (≤20 words, 54ch)   │  │ (returning only)   │  │
│  │ [Primary CTA →] [Secondary]  │  └────────────────────┘  │
│  └──────────────────────────────┘                          │
│  ────────────────────────────────────────────────────────  │
│  ★ 4.6 (80 Google Reviews) · Since 2011 · €0 Deposit · 48h │
└────────────────────────────────────────────────────────────┘

Mobile (320px–639px)
┌──────────────────────┐
│ [Logo]         [⚙][☰]│
├──────────────────────┤
│                      │
│  (Clear photo area)  │
│                      │
│  H1 Display (Serif)  │
│  Subtitle (≤3 lines) │
│  [ Primary CTA →   ] │
│  [ Secondary CTA   ] │
│  ──────────────────  │
│  ★ 4.6 (80) · €0 Dep │
└──────────────────────┘

### Component inventory

| Region | Component | Contract ref |
|--------|-----------|--------------|
| background | Full-bleed LCP `<Image preload>` + bottom-weighted atmospheric scrim | `recipe-landing.md` → Hero discipline |
| festive | Optional `FestiveHeroBokeh` (`theme-christmas` only) | Brief Principle 4 |
| main-left | `<h1>` (`.text-fluid-display`) + `<p>` subtitle + dual CTAs (`HeroClientWrapper`) | `components.md` → Buttons |
| main-right | Conditional `ResumeViewingCard` (desktop `lg+`, returning visitors only) | `state-design.md` → Partial |
| footer-rail | Full-width hairline proof strip (`border-t border-white/15`, `tabular-nums`) | `recipe-landing.md` → Micro-trust line |

### State lattice

| State | Required / Optional / N-A | Notes |
|-------|--------------------------|-------|
| idle | Required | Full-bleed portrait, H1, subtitle, dual CTAs, hairline proof rail |
| loading | Required | `placeholder="blur"` on LCP hero image; `ResumeViewingCard` reserved `lg:col-span-5` prevents CLS |
| empty | Optional | If `backgroundImage` is absent, dark obsidian fallback scrim preserves AA contrast |
| error | N/A | Static SSR/ISR content with `next-intl` fallbacks |
| partial | Required | If `aggregateRating` is null/0, rating segment omits cleanly without orphaned `·` separator |
| conflict | N/A | Read-only marketing fold |
| offline | N/A | Read-only SSR/ISR surface |
| success | Required | Primary CTA navigates to localized `/packages` and fires `gtag("event", "cta_clicked")` |

### Acceptance bar

- [x] Squint test passes: unobstructed portrait top → H1 → primary CTA → hairline proof rail
- [x] Max 4 text elements in hero fold (H1, subtitle, dual CTAs, single hairline proof rail; zero eyebrow clutter)
- [x] Upper portrait focal area kept clear of text and heavy scrims
- [x] Primary CTA solid fill (`rounded-full`, `h-12`), secondary CTA translucent outline; full-width on `<640px`, inline on `sm+`
- [x] Zero CLS when returning visitors hydrate `ResumeViewingCard` on desktop
- [x] All numerals (`4.6`, `80`, `2011`, `€0`, `48h`) use `tabular-nums`; zero decorative scroll cues
- [x] `min-h-[72dvh] sm:min-h-[84dvh]`, `prefers-reduced-motion` honored, AA contrast on white text over bottom scrim


---

## Surface: Content & Commerce Cards (Package, Blog, Location)

### Composition

**Recipe:** Editorial Studio Card System — **Unobstructed Frame & Bottom Hairline Editorial Rail**
**Why:** Brief Principle 1 (*"Photography is the surface; chrome retreats"*) and Principle 2 (*"Transparent price and zero-deposit trust beat urgency tricks"*) require removing pill-clutter from photographs and unifying Package, Blog, and Location cards under the same bottom hairline metadata rail established in the Homepage Hero.

### Layout skeleton

Package Card (3:4 mobile / 4:5 sm+ full-bleed portrait)
┌─────────────────────────┐
│ [Popular]    [Discount] │  ← max 1 left + 1 right (only when active)
│                         │
│   (Unobstructed         │
│    Istanbul portrait)   │
│                         │
│ Serif Package Title     │
│ 1 hour · 50 photos      │  ← duration + photos (tabular-nums)
│ ─────────────────────── │  ← border-t border-white/20
│ ★ 4.6 (80)    from €200 │  ← rating + live currency price
└─────────────────────────┘

Location Card (16:10 mobile / 4:3 sm+ clean photo + editorial body)
┌─────────────────────────┐
│                         │
│   (100% Clean Photo —   │  ← zero overlaid pills or dark scrim
│    no overlaid chrome)  │
│                         │
├─────────────────────────┤
│ Historic · Rooftop      │  ← quiet editorial tag text
│ Serif Location Title    │
│ Two-line atmospheric    │
│ description...          │
│ ─────────────────────── │  ← border-t border-border/60
│ ◷ Sunrise – 09:00     → │  ← best time + directional arrow
└─────────────────────────┘

Blog Card (4:3 clean photo + editorial body)
┌─────────────────────────┐
│ [Featured]              │  ← subtle single label only if is_featured
│   (Clean Editorial      │
│    Photograph)          │
├─────────────────────────┤
│ Guide                   │  ← quiet editorial category text (no pill farm)
│ Serif Article Title     │
│ Two-to-three line       │
│ excerpt...              │
│ ─────────────────────── │  ← border-t border-border/60
│ May 12 · 4 min read   → │  ← date + reading time (tabular-nums) + arrow
└─────────────────────────┘

### Component inventory

| Surface | Component | File |
|---------|-----------|------|
| Package Card | `PackagesSection` (`renderPackageCard`) | `components/packages-section.tsx` |
| Location Card | `LocationCard` | `components/location-card.tsx` |
| Blog Card | `BlogCard` | `components/blog-card.tsx` |

### State lattice

| State | Required / Optional / N-A | Notes |
|-------|--------------------------|-------|
| idle | Required | Clean photo frame, serif title, concise metadata, bottom hairline rail |
| hover / focus | Required | Subtle `scale-[1.03]` photo zoom (`duration-300 ease-out`), hairline border & arrow glide (`translate-x-0.5`), visible keyboard `focus-visible:ring-2` |
| loading | Required | Lazy image decoding + `bg-muted` frame prevents layout shift |
| empty / missing image | Required | Graceful `bg-muted` fallback frame (`ImageIcon` / clean neutral surface) without broken layout |
| partial | Required | Missing `duration`/`photos`, `best_time`, `categories`, or `excerpt` collapses cleanly without orphaned separators or empty gaps |
| discount / popular | Required | Package card supports live discount strikethrough + max 1 left / 1 right badge; Christmas theme gold ring preserved |

### Acceptance bar

- [x] Zero overlaid badges/pills on Location Card photographs; raw GPS coordinates replaced with human-readable `best_time` in the bottom hairline rail
- [x] Package Card surfaces `duration` and `photos` count (when available) directly below the serif title alongside transparent live price and rating
- [x] Blog Card replaces rounded pill-farm category badges with quiet editorial category text and adds the unified bottom hairline metadata rail (`date · reading time` + `→`)
- [x] All 3 card families share `rounded-2xl`, `duration-300 ease-out`, `tabular-nums`, `motion-reduce` compliance, and visible `focus-visible` rings
- [x] Zero TypeScript `any` in modified card code; zero Biome errors/warnings; 6-locale & 14-theme (including `theme-christmas`) parity preserved
- [x] Live browser verification PASS on Desktop (1280×800) and Mobile (375×812) with zero horizontal overflow or clipping


---

## Surface: Public Hub Pages (Packages, Locations, Blog, About, Contact)

### Composition

**Recipe:** Editorial Studio Hub Shell — **Single-Band Breadcrumb + Editorial Page Masthead with Hairline Fact Rail + Numbered Editorial Guide**
**Why:** Every inner hub page (`packages`, `locations`, `blog`, `blog-category`, `about`, `contact`, `privacy`) previously stacked a gray breadcrumb strip directly onto a plain flat gray header box (`PageHeroSection`), creating visual disconnection from the new Homepage Hero and Editorial Card System. Unifying all inner pages under one Editorial Masthead with a bottom hairline fact rail and numbered (`01 / 02 / 03`) `SeoEditorialSection` turns the entire site into one cohesive editorial system.

### Layout skeleton

Desktop & Mobile Hub Shell
┌────────────────────────────────────────────────────────────┐
│ [Navigation]                                               │
├────────────────────────────────────────────────────────────┤
│ Home › Packages                     (crisp bg-background)  │
├────────────────────────────────────────────────────────────┤
│                                                            │
│  H1 Display (text-fluid-h1, Editorial Serif, max-w-3xl)    │
│  Subtitle (16–18px muted, max-w-[62ch])                    │
│  ────────────────────────────────────────────────────────  │
│  ★ 4.6 (80)  ·  €120 – €350  ·  €0 Deposit  ·  48h        │ ← optional live meta rail
├────────────────────────────────────────────────────────────┤
│  [Primary Hub Content: Package / Location / Blog Grid]     │
├────────────────────────────────────────────────────────────┤
│  [SeoEditorialSection — 01 / 02 / 03 Hairline Columns]     │
│  Link 1 →   Link 2 →   Link 3 →                            │
└────────────────────────────────────────────────────────────┘

### Component inventory

| Region | Component | File |
|--------|-----------|------|
| breadcrumb | `BreadcrumbNav` (lightened `bg-background/95`) | `components/breadcrumb-nav.tsx` |
| masthead | `PageHeroSection` (warm gradient + optional `meta` hairline rail) | `components/page-hero-section.tsx` |
| editorial-guide | `SeoEditorialSection` (`01/02/03` hairline-ruled 3-col guide) | `components/seo-editorial-section.tsx` |
| hub-pages | `PackagesPageContent`, `LocationsPageContent`, `BlogPageContent`, `BlogCategoryContent`, `AboutPageContent`, `ContactPageContent` | `app/[locale]/[...slug]/*-content.tsx` |

### State lattice

| State | Required / Optional / N-A | Notes |
|-------|--------------------------|-------|
| idle | Required | Crisp breadcrumb, serif masthead, live hairline fact rail (when `meta` passed), primary content grid |
| partial | Required | If `meta` is omitted (e.g. `privacy-content.tsx`) or empty, hairline rail is not rendered — zero empty spacing |
| empty | Required | Empty blog/category states retain centered localized empty message |
| keyboard / focus | Required | All breadcrumb links, category filter chips, cards, and editorial cross-links have visible `focus-visible:ring-2` |

### Acceptance bar

- [x] Eliminated stacked double-gray header band (`BreadcrumbNav` uses `bg-background/95`; `PageHeroSection` uses soft `from-muted/35 via-muted/15 to-background`)
- [x] `PageHeroSection` renders only clean `title` + `subtitle` (meta rail removed per brief §6 learned constraint 2026-12-24)
- [x] `BlogCategoryContent` uses the shared `<BlogCard />` component (zero duplicated card markup)
- [x] `SeoEditorialSection` features numbered `01 / 02 / 03` editorial markers and accessible focus states on cross-links
- [x] Zero TypeScript errors, zero Biome errors/warnings, 14-theme & 6-locale parity preserved
- [x] Live browser verification PASS across `/en/packages`, `/en/locations`, `/en/blog`, and `/en/about` on Desktop (1280×800) and Mobile (375×812)


---

## Surface: Shared Editorial & Conversion Components

### Composition

**Recipe:** Editorial Studio Component Spine — **Zero-Slop Surface Parity (`rounded-2xl`, `border-border/70`, `tabular-nums`, Hairline Rules, No Glass/Glow Orbs)**
**Why:** Auditing all remaining public components surfaced 3 legacy radius/glassmorphism outliers (`blog-summary.tsx`, `blog-author.tsx`, `table-of-contents.tsx`), a missing border utility + `any` type in `faq-section.tsx`, missing keyboard focus rings on `instagram-feed.tsx` tiles, and hardcoded `text-blue-500` / bold blockquote weight in `package-reviews.tsx`. Bringing every component onto the single 3-layer token spine completes end-to-end visual consistency across the entire application.

### Component inventory

| Component | File | Unification Change |
|-----------|------|--------------------|
| `BlogSummary` | `components/blog-summary.tsx` | Remove `rounded-4xl`, `backdrop-blur-md`, decorative blur orb, and `Sparkles`; replace with crisp editorial callout (`rounded-2xl border-border/70 border-s-2 border-s-primary bg-card`) |
| `BlogAuthor` | `components/blog-author.tsx` | Align to `rounded-2xl bg-card border-border/70`, serif author display name, and hairline social links rail (`border-t border-border/60`) |
| `TableOfContents` | `components/table-of-contents.tsx` | Replace `rounded-[2rem]` & `border-[0.5px]` with `rounded-2xl border border-border/70 bg-card`, add `tabular-nums` indices and `focus-visible` rings |
| `FAQSection` | `components/faq-section.tsx` | Add explicit `border` utility, typed `FAQItem`, and subtle `tabular-nums` question index (`01`, `02`...) |
| `InstagramFeed` | `components/instagram-feed.tsx` | Unify tile radius to `rounded-2xl`, add `focus-visible:ring-2` on links, eliminate `err: any` |
| `PackageReviews` | `components/package-reviews.tsx` | Add `tabular-nums` on aggregate score, replace hardcoded `text-blue-500` with semantic `text-primary`, refine review blockquote to editorial `font-normal` |

### Acceptance bar

- [x] Zero `rounded-4xl`, `rounded-[2rem]`, or decorative blur-orb glassmorphism across `components/*.tsx`
- [x] All shared editorial containers use `rounded-2xl border border-border/70 bg-card shadow-[var(--shadow-sm)]`
- [x] All numeric counters, ratings, and indices use `tabular-nums`
- [x] Keyboard `focus-visible` rings present on all interactive links/buttons in `InstagramFeed`, `TableOfContents`, and `PackageReviews`
- [x] Zero TypeScript errors, zero Biome errors, and live browser verification PASS on Desktop & Mobile


---

## Surface: Marketing & Editorial Sections

### Composition

**Recipe:** Editorial Studio Section Cadence — **Unified Vertical Rhythm (`py-14 sm:py-20`), Unobstructed Portraits, Hairline Dividers, Fluid Typography (`.text-fluid-h2`)**
**Why:** Brings the 5 remaining standalone page sections (`AboutSection`, `GallerySection`, `NewsletterSection`, `GygActivitiesSection`, `ContactSection`) into 100% parity with the Hero, Card System, Hub Pages, and Shared Components so every scroll stop on the site speaks one calm, authoritative editorial language.

### Section inventory

| Section | File | Unification Change |
|---------|------|--------------------|
| `AboutSection` | `components/about-section.tsx` | Remove decorative floating corner camera badge over founder portrait; replace 4 specialty pill badges with quiet hairline specialty rail; add `01 / 02 / 03` editorial indices on highlights; remove `as any` on `<Link>` |
| `GallerySection` | `components/gallery-section.tsx` | Unify frame radius to `rounded-2xl`, `scale-[1.03]` with `motion-reduce:transform-none`, and add `tabular-nums` counter in lightbox |
| `NewsletterSection` | `components/newsletter-section.tsx` | Align section padding to `py-14 sm:py-20`, `rounded-2xl` card & success panel, quiet uppercase eyebrow instead of pill badge, eliminate `error: any` |
| `GygActivitiesSection` | `components/gyg-activities-section.tsx` | Align section padding to `py-14 sm:py-20`, `.text-fluid-h2` + `text-balance`, remove `font-light` |
| `ContactSection` | `components/contact-section.tsx` | Add `focus-visible:ring-2` across interactive links and replace `settings?: any` with typed interface |

### Acceptance bar

- [x] Founder portrait in `AboutSection` has zero floating decorative corner overlays; specialty tags use quiet hairline editorial rail
- [x] All 5 sections share `py-14 sm:py-20`, `rounded-2xl`, `.text-fluid-h2`, `border-border/70`, and `tabular-nums`
- [x] Zero TypeScript errors, zero Biome errors, and live browser verification PASS across Home, About, and Contact


---

## Surface: Package Detail Page

### Composition

**Recipe:** Editorial Conversion Detail — **Unified Masthead + Hairline Spec Rail + 8/4 Sticky Gallery & Booking Split**
**Why:** Brief §4 Success Metric (*"compares packages, picks a date and time on a package detail page, and completes either a confirmed zero-deposit booking or a prefilled WhatsApp inquiry within 90 seconds"*) requires surfacing rating, duration, photo count, and location count immediately beneath the H1 on both desktop and mobile without badge-pile clutter, while keeping the sticky `BookingCard` (desktop) and safe-area sticky bar (mobile) effortlessly reachable.

### Layout skeleton

Desktop (1024px+)
┌────────────────────────────────────────────────────────────┐
│ [BreadcrumbNav: Home › Packages › Package Name]            │
├────────────────────────────────────────────────────────────┤
│ H1 Serif Display (max-w-3xl)              [Share] [Save]   │
│ ★ 4.6 (80 Reviews) · 1 Hour · 50 Photos · 1 Location       │ ← Hairline spec rail
├──────────────────────────────────────┬─────────────────────┤
│                                      │ ┌─────────────────┐ │
│  [PackageGallery — 8 cols]           │ │ [BookingCard]   │ │
│  (Hero photo/video + 4-up grid)      │ │ Sticky 4 cols   │ │
│                                      │ │ Live Price      │ │
│  Lead editorial summary (border-s-2) │ │ Date / Time     │ │
│  Body copy (max-w-[65ch])            │ │ People / Addons │ │
│  ──────────────────────────────────  │ │ [Reserve Now]   │ │
│  What to Expect (2-col check list)   │ │ [WhatsApp]      │ │
│                                      │ └─────────────────┘ │
├──────────────────────────────────────┴─────────────────────┤
│  [PackageReviews — 1/3 Sticky Score + Verified Reviews]    │
└────────────────────────────────────────────────────────────┘

Mobile (<1024px)
┌──────────────────────┐
│ [PackageGallery]     │ ← Swipeable portrait carousel
│ Quiet Eyebrow        │
│ H1 Serif Title       │
│ ★ 4.6 (80) · €193    │
│ ──────────────────── │
│ 1h  │  50  │  1 Spot │ ← Unified 3-col hairline spec strip
│ ──────────────────── │
│ Description & Expect │
├──────────────────────┤
│ [€193]  [Book Now →] │ ← Sticky safe-area bottom bar
└──────────────────────┘

### Component inventory

| Region | Component | File |
|--------|-----------|------|
| detail-shell | `PackageDetails` (header, hairline spec rail, description, features, mobile sticky bar) | `components/package-details.tsx` |
| gallery | `PackageGallery` (grid + mobile swipe carousel + lightbox) | `components/package-gallery.tsx` |
| booking | `BookingCard` + `BookingModal` | `components/booking-card.tsx`, `components/booking-modal.tsx` |
| reviews | `PackageReviews` | `components/package-reviews.tsx` |

### Acceptance bar

- [x] Desktop & mobile header surface rating, duration, photo count, and location count in a unified hairline spec rail (`tabular-nums`) with zero 3-pill mobile clutter
- [x] Removed mechanical `/` slash from price labels on both mobile header and mobile sticky booking bar; mobile sticky CTA is `rounded-full h-12`
- [x] Lead editorial block uses delicate `border-s-2 border-primary/45`; `What to Expect` removes decorative `Telescope` icon and uses `.text-fluid-h2`
- [x] Zero TypeScript errors, zero Biome errors, and live browser verification PASS on Desktop (1280×800) and Mobile (375×812)


---

## Surface: Package Detail — Quick Facts & Package FAQ

### Composition

**Recipe:** Asymmetric 4/8 Editorial Split — **Bespoke Specification Sheet (`<table>` with `sr-only` thead) + Hairline Numbered Q&A Ledger**
**Why:** The previous `max-w-5xl` gray-header HTML table and 2-column `font-light` FAQ boxes broke visual continuity with the rest of the Package Detail page. A 4/8 editorial split aligns full-width with the page container, preserves 100% SSR HTML table & `FAQPage` JSON-LD crawlability, and brings both sections onto the exact `rounded-2xl / border-border/75 / tabular-nums / 01-02-03` editorial spine.

### Layout skeleton

Desktop (1024px+)
┌────────────────────────────────────────────────────────────┐
│  QUICK FACTS (4 cols)       │ ┌──────────────────────────┐ │
│  {Title} — Quick Facts      │ │ Duration      │ 30 Min   │ │
│                             │ │ ──────────────────────── │ │
│                             │ │ Locations     │ 1 Spot   │ │
│                             │ │ ──────────────────────── │ │
│                             │ │ Delivery      │ 48 Hours │ │
│                             │ │ ──────────────────────── │ │
│                             │ │ Price         │ €98      │ │
│                             │ │ ──────────────────────── │ │
│                             │ │ Deposit       │ €0       │ │
│                             │ └──────────────────────────┘ │
├────────────────────────────────────────────────────────────┤
│  FAQ (4 cols)               │ ┌──────────────────────────┐ │
│  Frequently Asked           │ │ 01  Question H3 (Serif)  │ │
│  Questions About {Title}    │ │     Answer copy (65ch)   │ │
│                             │ │ ──────────────────────── │ │
│                             │ │ 02  Question H3 (Serif)  │ │
│                             │ │     Answer copy (65ch)   │ │
│                             │ └──────────────────────────┘ │
└────────────────────────────────────────────────────────────┘

### Acceptance bar

- [x] Quick Facts preserves semantic SSR `<table>` (with `sr-only` `<thead>`) styled as a clean `rounded-2xl bg-card border-border/75` specification sheet with `tabular-nums` values and subtle icon anchors
- [x] Package FAQ replaces generic 2-col `font-light` boxes with a single hairline-divided editorial Q&A ledger (`01 / 02 / 03 / 04`, serif `<h3>`, `max-w-[65ch]` answers, 100% SSR-visible for `FAQPage` JSON-LD)
- [x] Full container width alignment matches `PackageDetails`, `PackageReviews`, and `PackagesSection`
- [x] Zero TypeScript errors, zero Biome errors, and live browser verification PASS on Desktop (1280×800) and Mobile (375×812)


---

## Surface: Package Detail — Plan Your Istanbul Photoshoot

### Composition

**Recipe:** Asymmetric 4/8 Editorial Companion — **Sticky Left Heading + 2×2 Numbered Editorial Resource Cards with Hairline Rails**
**Why:** Directly below the 4/8 `Quick Facts` and `FAQ` sections, the previous 4-column flat link bar felt like a generic SEO footer strip. Upgrading it to the matching 4/8 asymmetric split with a 2×2 grid of `rounded-2xl` editorial resource cards (`01–04`, semantic category eyebrow, serif title, bottom hairline action rail with `→`) elevates internal navigation into a purposeful travel-planning companion while preserving 100% of existing localized SEO links.

### Acceptance bar

- [x] Matches the 4/8 asymmetric editorial grid of `Quick Facts` and `FAQ` directly above it
- [x] Each of the 4 contextual links displays `01–04` (`tabular-nums`), a localized category label (`Location` / `Guide` / `Packages` / `Studio`), serif title, and bottom hairline action rail (`border-t border-border/60`, `→`)
- [x] All 6 locales supported; 100% of existing localized `href` paths preserved
- [x] Zero TypeScript errors, zero Biome errors, and live browser verification PASS on Desktop (1280×800) and Mobile (375×812)


---

## Surface: Package Detail — Related Packages

### Composition

**Recipe:** Left-Aligned Editorial Section Header with Right Escape Hatch (`View All Packages →`) + Hairline Rule + Full-Bleed Package Cards
**Why:** Directly beneath the 3 left-aligned 4/8 sections (`Quick Facts`, `FAQ`, `Plan Your Photoshoot`), the previous centered `Related Packages` header with duplicate `sm:mt-8` + `pt-10` padding broke vertical rhythm and offered no link back to the full packages catalog. Switching to a left-aligned editorial header with a quiet eyebrow, hairline divider, and localized `View All Packages →` action completes the Package Detail page's end-to-end visual continuity.

### Acceptance bar

- [x] Eliminates duplicate `sm:mt-8` gap and `pt-6 sm:pt-10` double top padding
- [x] Left-aligned eyebrow + `.text-fluid-h2` serif title paired with a localized `View All Packages →` link (`focus-visible:ring-2`) over a crisp `border-b border-border/60` hairline rule
- [x] All 6 locales supported; renders seamlessly above the Footer on Desktop (1280×800) and Mobile (375×812) with zero horizontal overflow


---

## Surface: Homepage — Featured Istanbul Photoshoot Packages

### Composition

**Recipe:** Editorial Section Header Bar (`Eyebrow + Serif H2 + Subtitle` left, `View All Packages →` right over `border-b border-border/60`) + Full-Bleed Package Cards + Tight Hairline Footer Note
**Why:** Directly beneath the redesigned Homepage Hero, the previous Featured Packages header lacked an eyebrow, hairline divider, and top-right catalog link, while leaving an 80px vertical void before the bottom `packages_note`. Aligning it with the Editorial Studio header bar eliminates the double gap and surfaces the full-catalog CTA immediately above the cards.

### Acceptance bar

- [x] Left-aligned localized eyebrow + `.text-fluid-h2` serif heading + `max-w-[60ch]` subtitle paired with `{tHomeSeo("packages_cta")} →` on the right over a crisp `border-b border-border/60` hairline divider
- [x] Eliminates the awkward 80px vertical void between the Package cards and the bottom `packages_note` hairline strip
- [x] All 6 locales supported; zero TypeScript errors, zero Biome errors, and live browser verification PASS on Desktop (1280×800) and Mobile (375×812)


---

## Surface: Homepage — Editorial Sections Spine (7 Sections)

### Composition

**Recipe:** Unified Editorial Section Header Bar across the entire Homepage scroll (`Why Book`, `Locations`, `Portfolio`, `Instagram`, `FAQ`, `Reviews`, `Blog Guides`)
**Why:** Elevates every homepage section below `Featured Packages` onto the exact same left-aligned `Eyebrow + Serif H2 + Subtitle` + top-right action/metric + `border-b border-border/60` hairline rule, eliminating repetitive trailing link bars and unifying vertical rhythm (`py-14 sm:py-20`).

### Acceptance bar

- [x] All 7 sections (`#how-istanbul-photoshoot-works`, `#istanbul-locations`, `Portfolio`, `Instagram`, `FAQ`, `Reviews`, `#istanbul-guides`) share localized uppercase eyebrows, `.text-fluid-h2` serif headings, `max-w-[60ch]` subtitles, and `border-b border-border/60` hairline header bars
- [x] Primary section CTAs (`About`, `Locations`, `Blog`, `Contact`) sit cleanly on the right of each header bar (zero duplicate bottom CTAs)
- [x] Reviews header displays live `tabular-nums` aggregate rating (`★ {average} ({count})`)
- [x] All 6 locales supported; zero TypeScript errors, zero Biome errors, and live browser verification PASS on Desktop (1280×800) and Mobile (375×812)


---

## Surface: Packages Hub — Guide, Comparison & FAQ

### Composition

**Recipe:** Unified Full-Width Editorial Spine — **Header-Bar `SeoEditorialSection` + Full-Width Editorial Comparison Ledger + 4/8 Asymmetric Numbered FAQ Ledger**
**Why:** On `/packages`, `#packages-comparison` and `#packages-faq` were narrower (`max-w-5xl`), used `font-light` body copy, and rendered a boxy 2-column FAQ grid. Aligning all three sections to the full container width with the Editorial Header Bar and 4/8 Hairline FAQ Ledger brings `/packages` into 100% visual continuity with the Homepage and Package Detail pages while preserving 100% of SSR comparison table and `FAQPage` JSON-LD crawlability.

### Acceptance bar

- [x] `SeoEditorialSection` supports optional `eyebrow` and `border-b border-border/60` header bar
- [x] `#packages-comparison` uses full container width, `.text-fluid-h2`, uppercase `text-[11px]` table headers, generous `px-5 sm:px-6 py-4` rows, and `tabular-nums` serif prices
- [x] `#packages-faq` uses the 4/8 asymmetric editorial split (`01–06` hairline-divided Q&A ledger + sticky left heading & verified partner links), zero `font-light`
- [x] Zero TypeScript errors, zero Biome errors, and live browser verification PASS on Desktop (1280×800) and Mobile (375×812)


---

## Surface: Locations Hub — Best Times & FAQ

### Composition

**Recipe:** Full-Width Editorial Timing Ledger + 4/8 Asymmetric Numbered FAQ Ledger
**Why:** Brings `/locations` into 100% visual parity with `/packages` and Package Detail — upgrading `#locations-timing-table` to full container width with clickable serif location links and clean `·`-separated tags, and transforming `#locations-faq` from `font-light` 2-col boxes into the unified 4/8 sticky-left + `01–06` hairline Q&A ledger.

### Acceptance bar

- [x] `#locations-timing-table` uses full container width, `TIMING GUIDE` eyebrow, `.text-fluid-h2`, clickable serif location links, `Clock` + `tabular-nums` best times, and clean formatted style tags
- [x] `#locations-faq` uses the 4/8 asymmetric editorial split (`01–06` hairline-divided Q&A ledger + sticky left heading & official Istanbul visitor guide links), zero `font-light`
- [x] Zero TypeScript errors, zero Biome errors, and live browser verification PASS on Desktop (1280×800) and Mobile (375×812)


---

## Surface: About Page — Editorial Sections

### Composition

**Recipe:** Unified Left-Aligned Editorial Headers + 4/8 Asymmetric Press & Credits Ledger + Eyebrow-Led `SeoEditorialSection`
**Why:** Brings every section on `/about` (`Why Choose Us`, CTA block, `Featured In & Credits`, `#photographer-credentials`) onto the exact same Editorial Studio spine — eliminating `font-light`, ad-hoc display sizes, and the narrow `max-w-4xl` press strip.

### Acceptance bar

- [x] `Why Choose Us` uses left-aligned eyebrow + `.text-fluid-h2` over `border-b border-border/60`; CTA block uses eyebrow + `.text-fluid-h2` + `font-normal` description
- [x] `Featured In & Credits` uses the full-width 4/8 asymmetric editorial ledger (`01 / 02...`, serif headline, publisher + role, `ExternalLink`, `focus-visible:ring-2`)
- [x] `#photographer-credentials` (`SeoEditorialSection`) displays localized `eyebrow` over hairline divider
- [x] Zero TypeScript errors, zero Biome errors, and live browser verification PASS on Desktop (1280×800) and Mobile (375×812)


---

## Surface: Blog Detail Page — Editorial Reading & Discovery Spine

### Composition

**Recipe:** Long-Form Magazine Reading Column (`max-w-3xl` prose/summary/TOC/author) + `max-w-5xl` 16:9 Cover Image + Full-Width Discovery Sections (`Recommended Packages` & `Related Posts`)
**Why:** Previously, the blog body stretched full-width (`max-w-none`, ~130ch per line), featured `rounded-[2rem]` images, kept dot+emoji category pills, and nested `<PackagesSection>` inside an outer `.container` (causing double horizontal padding). Separating the `max-w-3xl` reading column from full-width discovery sections gives effortless magazine readability and eliminates double padding.

### Acceptance bar

- [x] Featured cover image & inline prose images use `rounded-2xl border border-border/75` (zero `rounded-[2rem]` or `border-[0.5px]`)
- [x] Reading body (`BlogSummary`, `TableOfContents`, `ReactMarkdown` prose, `BlogAuthor`, Categories/Tags) uses an optimal `max-w-3xl mx-auto` reading column
- [x] Categories & Tags strip removes colored dots and emojis in favor of clean `rounded-full border-border/75 bg-card` chips with `focus-visible:ring-2`
- [x] `Recommended Packages` and `Related Posts` sit outside the article container (eliminating double horizontal padding) with left-aligned editorial header bars (`eyebrow + .text-fluid-h2 + View all →` over `border-b border-border/60`)
- [x] Zero TypeScript errors, zero Biome errors, and live browser verification PASS on `/en/blog/surprise-proposal-istanbul-guide` (Desktop 1280×800 & Mobile 375×812)
