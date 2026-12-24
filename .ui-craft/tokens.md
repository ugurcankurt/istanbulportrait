# Design Tokens — Istanbul Portrait

Canonical 3-layer token spine (`app/globals.css`). Supports Light (Warm Porcelain) and Dark (Obsidian Velvet) modes plus 14 CMS-selectable accent themes (`theme-bronze` default).

## 1. Color (OKLCH, 3-Layer)
- **Layer 1 (Primitives):**
  - Warm neutral ramp: `--stone-50` (`oklch(0.988 0.005 85)`) → `--stone-950` (`oklch(0.135 0.008 55)`)
  - Default brand accent ramp: `--bronze-100` → `--bronze-900` (`--bronze-700: oklch(0.46 0.125 55)` light, `--bronze-300: oklch(0.78 0.115 70)` dark)
- **Layer 2 (Semantic):**
  - Surfaces: `--background`, `--card`, `--popover`, `--muted`, `--secondary`, `--accent`
  - Ink: `--foreground`, `--heading-foreground`, `--muted-foreground`, `--primary-foreground`
  - Interactive & status: `--primary`, `--ring`, `--border`, `--input`, `--destructive`, `--success`, `--sale`, `--whatsapp`
  - Festive override tokens: `--festive-gold`, `--festive-crimson`, `--festive-pine`
- **Layer 3 (Component):**
  - Tailwind `@theme inline` mappings (`--color-card`, `--color-sidebar-*`, `--color-chart-1..5`, `--color-sale`, `--color-whatsapp`).
- **Intentional Dark Mode:** `.dark` uses tinted obsidian velvet (`oklch(0.135 0.008 55)`) rather than `#000`, stepped raised surfaces (`0.168` card, `0.215` muted), luminous champagne bronze (`0.78 0.115 70`), `color-scheme: dark`, and matching `theme-color` (`#161412`).

## 2. Typography
- **Display / Headings:** `Fraunces` (`--font-fraunces`, optical sizing `opsz`, `Lora` Cyrillic fallback `--font-lora-cyrillic`)
- **Body / UI:** `Plus Jakarta Sans` (`--font-jakarta`)
- **Mono / Numerals:** `Geist Mono` (`--font-geist-mono`)
- **Fluid Scale:** `.text-fluid-display`, `.text-fluid-h1`, `.text-fluid-h2`, `.text-fluid-h3`, `.text-fluid-lead`
- **Rules:** `font-synthesis: none`, `text-wrap: balance` on headings, `text-wrap: pretty` on body, `tabular-nums` on all prices/ratings/dates/counts.

## 3. Spacing
- Base 4px scale: `--space-1` (`4px`) through `--space-24` (`96px`).
- Section rhythm: `py-14 sm:py-20` (`56px–80px`) standard, `py-16 sm:py-24` (`64px–96px`) major editorial breaks.

## 4. Border Radii (Role-Varied)
- Base `--radius: 0.625rem` (`10px`) with `--radius-sm` through `--radius-4xl`.
- Role mapping: Inputs `rounded-lg` (`8px`), Cards/Modals `rounded-2xl` (`16px`), Primary CTAs & Badges `rounded-full`.

## 5. Shadows & Image Framing
- Dual-layer elevation tokens: `--shadow-sm`, `--shadow-md`, `--shadow-lg` (warm ambient + crisp hairline ring in light mode; subtle white rim in dark mode).
- Signature photo outline: `.img-frame` (`1px solid rgb(0 0 0 / 0.1)` light, `rgb(255 255 255 / 0.1)` dark, `outline-offset: -1px`).

## 6. Motion
- Durations: `--duration-fast: 150ms`, `--duration-base: 250ms`, `--duration-slow: 400ms`.
- Easing: `--ease-out: cubic-bezier(0.22, 1, 0.36, 1)`, `--ease-in-out: cubic-bezier(0.65, 0, 0.35, 1)`.
- Reduced motion: global `@media (prefers-reduced-motion: reduce)` collapses transitions/animations to `0.01ms`.

## 7. Z-Index
- `--z-sticky: 40`, `--z-overlay: 50`, `--z-modal: 60`, `--z-toast: 80`, `--z-skip: 100`.
