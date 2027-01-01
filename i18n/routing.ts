import { createNavigation } from "next-intl/navigation";
import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["en", "ru", "es", "fr", "de", "ro"],
  defaultLocale: "en",
  localeDetection: false,
  // Disable NEXT_LOCALE Set-Cookie header so Vercel Edge CDN can cache ISR responses
  localeCookie: false,
  // Disable automatic hreflang headers - we manage them in page metadata
  // This prevents conflict between header and HTML hreflang tags
  alternateLinks: false,
  pathnames: {
    "/": "/",

    // about, contact, privacy are dynamically managed via DB catch-all.
    "/blog": "/blog",
    "/blog/[slug]": "/blog/[slug]",
    "/packages": "/packages",
    "/packages/[slug]": "/packages/[slug]",
    "/locations": "/locations",
    "/locations/[slug]": "/locations/[slug]",
    "/about": "/about",
    "/privacy": "/privacy",
    "/contact": "/contact",
    "/istanbul-photo-guide": "/istanbul-photo-guide",
    "/review/[bookingId]": "/review/[bookingId]",
    "/account": "/account",
    "/account/login": "/account/login",
    "/account/dashboard": "/account/dashboard",
    "/account/update-password": "/account/update-password",
    "/account/gallery": "/account/gallery",
    "/account/gallery/[bookingId]": "/account/gallery/[bookingId]",
    "/account/payments": "/account/payments",
    "/checkout": {
      en: "/checkout",
      ru: "/оплата",
      es: "/pago",
      fr: "/paiement",
      de: "/kasse",
      ro: "/finalizare",
    },
  },
});

export const { Link, redirect, usePathname, useRouter } =
  createNavigation(routing);
