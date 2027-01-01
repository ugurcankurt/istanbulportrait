import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import {
  Fraunces,
  Geist_Mono,
  Lora,
  Manrope,
  Plus_Jakarta_Sans,
} from "next/font/google";
import Script from "next/script";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { CoreWebVitals } from "@/components/analytics/core-web-vitals";
import { FacebookPixel } from "@/components/analytics/facebook-pixel";
import { GclidTracker } from "@/components/analytics/gclid-tracker";
import { GoogleAnalytics } from "@/components/analytics/google-analytics";
import { InteractionLoader } from "@/components/analytics/interaction-loader";
import { WebMCPProvider } from "@/components/analytics/webmcp-provider";
import { YandexMetrica } from "@/components/analytics/yandex-metrica";
import { ConsentGate } from "@/components/consent-gate";
import { ConsentProvider } from "@/contexts/consent-context";
import { routing } from "@/i18n/routing";
import "../globals.css";
import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { ThemeProvider } from "next-themes";

import { SchemaInjector } from "@/components/schema-injector";
import { TopDiscountBanner } from "@/components/top-discount-banner";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { CurrencyProvider } from "@/contexts/currency-context";
import {
  getCachedActiveDiscounts,
  getCachedActivePackages,
} from "@/lib/public-cache";
import {
  buildOrganizationSchema,
  constructOpenGraph,
  getBaseUrl,
  optimizeSeoImage,
} from "@/lib/seo-utils";

const WhatsAppButton = dynamic(() =>
  import("@/components/whatsapp-button").then((mod) => mod.WhatsAppButton),
);

const Navigation = dynamic(() =>
  import("@/components/navigation").then((mod) => mod.Navigation),
);
const Footer = dynamic(() =>
  import("@/components/footer").then((mod) => mod.Footer),
);
const DeferredAnalytics = dynamic(() =>
  import("@/components/analytics/deferred-analytics").then(
    (mod) => mod.DeferredAnalytics,
  ),
);
const DeferredCookieConsent = dynamic(() =>
  import("@/components/analytics/deferred-analytics").then(
    (mod) => mod.DeferredCookieConsent,
  ),
);
const FestiveParticles = dynamic(() =>
  import("@/components/festive-particles").then((mod) => mod.FestiveParticles),
);

const fontHeading = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin", "latin-ext"],
  display: "swap",
  style: ["normal"],
  axes: ["opsz"],
});

const fontHeadingCyrillic = Lora({
  variable: "--font-lora-cyrillic",
  subsets: ["cyrillic"],
  display: "swap",
  style: ["normal"],
  preload: false,
});

const OMITTED_ROOT_CLIENT_NAMESPACES = new Set([
  "home_seo",
  "seo_hub",
  "faq",
  "gallery",
  "package_selection",
  "api_errors",
  "notfound",
  "payment_banner",
  "account",
  "privacy",
  "success",
  "success_messages",
]);

const fontSans = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

const fontSansCyrillic = Manrope({
  variable: "--font-manrope-cyrillic",
  subsets: ["cyrillic"],
  display: "swap",
  preload: false,
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
  preload: false,
});

export const revalidate = 3600;

const IS_INDEXABLE_ENV =
  !process.env.VERCEL_ENV || process.env.VERCEL_ENV === "production";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export const viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf8f5" },
    { media: "(prefers-color-scheme: dark)", color: "#161412" },
  ],
  width: "device-width",
  initialScale: 1,
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const { routing } = await import("@/i18n/routing");

  // biome-ignore lint/suspicious/noExplicitAny: Routing locale matching
  if (!routing.locales.includes(locale as any)) {
    return { title: "Not Found" };
  }

  const { settingsService } = await import("@/lib/settings-service");
  const settings = await settingsService.getSettings();

  const title = settings.site_name || "Website";
  const desc = settingsService.resolveTranslatable(
    settings.site_description,
    locale,
  );
  const ogImage = settings.default_og_image_url || "";

  const baseUrl = settings.app_base_url || getBaseUrl();

  return {
    metadataBase: new URL(baseUrl),
    title: {
      template: `%s | ${title}`,
      default: title,
    },
    description: desc,
    robots: IS_INDEXABLE_ENV
      ? {
          index: true,
          follow: true,
          "max-video-preview": -1,
          "max-image-preview": "large",
          "max-snippet": -1,
        }
      : {
          index: false,
          follow: false,
        },
    openGraph: constructOpenGraph(title, desc, ogImage, title, locale, {
      url: `${baseUrl}/${locale}`,
    }),
    twitter: {
      card: "summary_large_image",
      title,
      description: desc,
      ...(ogImage ? { images: [optimizeSeoImage(ogImage, 1200)] } : {}),
    },
    ...(settings.yandex_webmaster_key || settings.bing_webmaster_key
      ? {
          verification: {
            ...(settings.yandex_webmaster_key
              ? { yandex: settings.yandex_webmaster_key }
              : {}),
            ...(settings.bing_webmaster_key
              ? { other: { "msvalidate.01": settings.bing_webmaster_key } }
              : {}),
          },
        }
      : {}),
    manifest: "/manifest.webmanifest",
    icons: {
      icon: settings.favicon_url || "/favicon.ico",
      shortcut: settings.favicon_url || "/favicon.ico",
      apple: "/apple-touch-icon.png",
    },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const { routing } = await import("@/i18n/routing");
  const { notFound } = await import("next/navigation");

  // biome-ignore lint/suspicious/noExplicitAny: Routing locale matching
  if (!routing.locales.includes(locale as any)) {
    notFound();
  }

  // Enable static/ISR rendering for all public pages under app/[locale]
  setRequestLocale(locale);

  const [{ pagesContentService }, { settingsService }, { getRatesForBase }] =
    await Promise.all([
      import("@/lib/pages-content-service"),
      import("@/lib/settings-service"),
      import("@/lib/currency"),
    ]);

  // Execute all asynchronous data fetching in parallel (cookie-free for Vercel Edge ISR caching)
  const [
    messages,
    dynamicNavData,
    settings,
    rates,
    activeDiscounts,
    activePackages,
  ] = await Promise.all([
    getMessages({ locale }),
    pagesContentService.getDynamicCoreNavData(locale),
    settingsService.getSettings(),
    getRatesForBase("EUR"),
    getCachedActiveDiscounts(),
    getCachedActivePackages(),
  ]);

  const publicSettings = settingsService.toPublicSettings(settings, locale);
  const defaultCurrency = "EUR";

  // Keep site-wide footer topical equity Istanbul-focused and shrink RSC payload to current locale + en fallback
  const footerPackages = (activePackages || [])
    .filter((pkg) => !pkg.slug.toLowerCase().includes("cappadocia"))
    .map((pkg) => ({
      id: pkg.id,
      slug: pkg.slug,
      localized_slugs: pkg.localized_slugs?.[locale]
        ? { [locale]: pkg.localized_slugs[locale] }
        : undefined,
      title: {
        en: pkg.title?.en || pkg.slug,
        ...(pkg.title?.[locale] ? { [locale]: pkg.title[locale] } : {}),
      },
    }));

  // Strip server-only and route-isolated namespaces from root RSC payload
  const clientMessages = Object.fromEntries(
    Object.entries(messages).filter(
      ([ns]) => !OMITTED_ROOT_CLIENT_NAMESPACES.has(ns),
    ),
  );

  return (
    <html
      lang={locale}
      dir="ltr"
      data-scroll-behavior="smooth"
      className={`${fontSans.variable} ${fontSansCyrillic.variable} ${fontHeading.variable} ${fontHeadingCyrillic.variable} ${geistMono.variable} theme-${settings.theme_color || "bronze"}`}
      suppressHydrationWarning
    >
      <head>
        <link
          rel="ai-catalog"
          href="/.well-known/ai-catalog.json"
          type="application/ai-catalog+json"
        />
        <link
          rel="alternate"
          href="/pricing.md"
          type="text/markdown"
          title="Pricing (Markdown)"
        />
        <link
          rel="alternate"
          href="/llms.txt"
          type="text/plain"
          title="LLM Site Context"
        />
      </head>
      <body className="antialiased font-sans" suppressHydrationWarning>
        {settings.custom_head_scripts && (
          <div
            id="custom-head-scripts"
            className="hidden"
            // biome-ignore lint/security/noDangerouslySetInnerHtml: Dynamic script
            dangerouslySetInnerHTML={{ __html: settings.custom_head_scripts }}
          />
        )}
        {/* Google Consent Mode v2 Default State - MUST be first before any analytics */}
        <Script
          id="google-consent-default"
          strategy="beforeInteractive"
          // biome-ignore lint/security/noDangerouslySetInnerHtml: Consent script
          dangerouslySetInnerHTML={{
            __html: `
              window.dataLayer = window.dataLayer || [];
              window.gtag = window.gtag || function(){ (window.dataLayer = window.dataLayer || []).push(arguments); };
              window.gtag('consent', 'default', {
                'analytics_storage': 'denied',
                'ad_storage': 'denied',
                'ad_user_data': 'denied',
                'ad_personalization': 'denied',
                'functionality_storage': 'granted',
                'security_storage': 'granted',
                'wait_for_update': 500
              });
              window.gtag('set', 'url_passthrough', true);
              window.gtag('set', 'ads_data_redaction', true);
              window.gtag('set', 'allow_enhanced_conversions', true);
              window.__GA_ID = ${JSON.stringify(settings.google_analytics_id || null)};
              window.__FB_PIXEL_ID = ${JSON.stringify(settings.facebook_pixel_id || null)};
              window.__GOOGLE_ADS_CONFIG = ${JSON.stringify({
                conversionId: settings.google_ads_id || null,
                purchaseLabel: settings.google_ads_purchase_label || null,
                leadLabel: settings.google_ads_lead_label || null,
                beginCheckoutLabel:
                  settings.google_ads_begin_checkout_label || null,
              })};
              window.gtag('js', new Date());
              ${settings.google_analytics_id ? `window.gtag('config', ${JSON.stringify(settings.google_analytics_id)});` : ""}
              ${settings.google_ads_id && settings.google_ads_id !== settings.google_analytics_id ? `window.gtag('config', ${JSON.stringify(settings.google_ads_id)});` : ""}
              ${
                settings.facebook_pixel_id
                  ? `
              if(!window.fbq){
                var n=window.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};
                if(!window._fbq)window._fbq=n;
                n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];
              }
              window.fbq('consent', 'revoke');
              window.fbq('dataProcessingOptions', ['LDU'], 0, 0);
              window.fbq('set', 'autoConfig', false, ${JSON.stringify(settings.facebook_pixel_id)});
              window.fbq('init', ${JSON.stringify(settings.facebook_pixel_id)});
              window._fbqInitialized = true;
              `
                  : ""
              }
            `,
          }}
        />
        <SchemaInjector
          schema={buildOrganizationSchema(
            settings,
            locale,
            dynamicNavData.about?.path,
          )}
        />

        <ThemeProvider
          attribute="class"
          defaultTheme={settings.color_mode || "system"}
          enableSystem
          disableTransitionOnChange
        >
          <ConsentProvider>
            <NextIntlClientProvider
              locale={locale}
              messages={clientMessages}
              now={new Date()}
            >
              <CurrencyProvider rates={rates} currency={defaultCurrency}>
                <TooltipProvider>
                  <div className="flex min-h-[100dvh] flex-col">
                    <a
                      href="#main-content"
                      className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-primary-foreground focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-ring"
                    >
                      {(
                        {
                          en: "Skip to main content",
                          de: "Zum Hauptinhalt springen",
                          fr: "Aller au contenu principal",
                          es: "Saltar al contenido principal",
                          ru: "Перейти к основному содержанию",
                          ro: "Sari la conținutul principal",
                        } as Record<string, string>
                      )[locale] || "Skip to main content"}
                    </a>
                    {/* Critical Analytics — mounted before <main> so their useEffect hooks (cookies, PageView) execute before child page effects (ViewContent, Purchase) */}
                    <GclidTracker />
                    <WebMCPProvider />
                    <GoogleAnalytics
                      gaId={settings.google_analytics_id}
                      googleAdsId={settings.google_ads_id}
                    />
                    <FacebookPixel pixelId={settings.facebook_pixel_id} />

                    {settings.theme_color === "christmas" && (
                      <FestiveParticles />
                    )}
                    <TopDiscountBanner discounts={activeDiscounts} />
                    <Navigation
                      dynamicNavData={dynamicNavData}
                      settings={publicSettings}
                    />
                    <main id="main-content" className="flex-1">
                      {children}
                    </main>

                    {/* Non-critical Analytics — deferred until first interaction and gated by user consent */}
                    <InteractionLoader>
                      <ConsentGate consent="accepted_all">
                        <DeferredAnalytics
                          clarityId={settings.clarity_project_id}
                        />
                        <YandexMetrica
                          id={settings.yandex_metrica_id || undefined}
                        />
                        {/* GetYourGuide Partner Analytics — consent-gated */}
                        <Script
                          src="https://widget.getyourguide.com/dist/pa.umd.production.min.js"
                          strategy="afterInteractive"
                          data-gyg-partner-id="S6XXHTA"
                        />
                      </ConsentGate>
                    </InteractionLoader>

                    <CoreWebVitals />
                    <Footer
                      dynamicNavData={dynamicNavData}
                      settings={publicSettings}
                      packages={footerPackages}
                    />
                  </div>
                  <Toaster />
                  <DeferredCookieConsent
                    privacyPath={dynamicNavData.privacy?.path}
                  />
                  <WhatsAppButton phoneNumber={settings.whatsapp_number} />
                </TooltipProvider>
              </CurrencyProvider>
            </NextIntlClientProvider>
          </ConsentProvider>
        </ThemeProvider>
        <SpeedInsights />
        <Analytics />

        {/* Ad-hoc Custom Body Scripts Injected from Settings Dashboard */}
        {settings.custom_body_scripts && (
          <div
            // biome-ignore lint/security/noDangerouslySetInnerHtml: Dynamic script
            dangerouslySetInnerHTML={{ __html: settings.custom_body_scripts }}
          />
        )}
      </body>
    </html>
  );
}
