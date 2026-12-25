import { ArrowRight, Star } from "lucide-react";
import NextLink from "next/link";
import { getTranslations, setRequestLocale } from "next-intl/server";
export const revalidate = 60;

import dynamic from "next/dynamic";
import { BlogCard } from "@/components/blog-card";
import { HeroSection } from "@/components/hero-section";
import { HomeGalleryWrapper } from "@/components/home-gallery-wrapper";
import { LocationCard } from "@/components/location-card";

// Below-the-fold components loaded dynamically to improve performance
const PackagesSection = dynamic(() =>
  import("@/components/packages-section").then((mod) => mod.PackagesSection),
);
const InstagramFeed = dynamic(() =>
  import("@/components/instagram-feed").then((mod) => mod.InstagramFeed),
);
const FAQSection = dynamic(() =>
  import("@/components/faq-section").then((mod) => mod.FAQSection),
);
const ReviewsSection = dynamic(() =>
  import("@/components/reviews").then((mod) => mod.ReviewsSection),
);
const NewsletterSection = dynamic(() =>
  import("@/components/newsletter-section").then(
    (mod) => mod.NewsletterSection,
  ),
);

import type { Metadata } from "next";
import { SchemaInjector } from "@/components/schema-injector";
import { getPublishedBlogPosts } from "@/lib/blog/blog-service";
import { getLocationsData } from "@/lib/locations-service";
import { pagesContentService } from "@/lib/pages-content-service";
import { calculateDiscountedPrice } from "@/lib/pricing";
import {
  getCachedActiveDiscounts,
  getCachedActivePackages,
} from "@/lib/public-cache";
import { reviewsService } from "@/lib/reviews-service";
import {
  buildImageGallerySchema,
  buildLocalBusinessSchema,
  constructOpenGraph,
  enrichSeoDescription,
  formatPageTitle,
  generateSeoDescription,
  getBaseUrl,
  optimizeSeoImage,
  resolveSchemaImage,
  toHreflangCode,
} from "@/lib/seo-utils";
import { settingsService } from "@/lib/settings-service";
import type { Locale } from "@/types/blog";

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

  const [allPages, settings] = await Promise.all([
    pagesContentService.getAllPages(),
    settingsService.getSettings(),
  ]);

  const homePage = allPages.find((p) => p.slug === "home");
  const heroPage = allPages.find((p) => p.slug === "home-hero");

  // Decouple SEO Title from H1 string. The user can configure the 'home' page slug in the Pages Core panel to manage SEO metadata perfectly.
  const seoSource =
    homePage?.title?.[locale] || homePage?.title?.en ? homePage : heroPage;

  const siteName = settings.site_name || "Istanbul Portrait";
  const rawTitle = seoSource?.title?.[locale] || seoSource?.title?.en;
  const title = formatPageTitle(rawTitle, siteName);
  const rawDesc =
    seoSource?.subtitle?.[locale] ||
    seoSource?.subtitle?.en ||
    settingsService.resolveTranslatable(settings.site_description, locale) ||
    "";
  const desc = enrichSeoDescription(rawDesc, "home", locale, siteName);
  const ogImage =
    seoSource?.cover_image ||
    heroPage?.cover_image ||
    homePage?.cover_image ||
    settings.default_og_image_url ||
    "";

  const baseUrl = getBaseUrl(settings.app_base_url);
  const languages: Record<string, string> = {};
  routing.locales.forEach((loc) => {
    languages[toHreflangCode(loc)] = `${baseUrl}/${loc}`;
  });
  languages["x-default"] = `${baseUrl}/en`;

  return {
    title: { absolute: title },
    description: desc,
    robots: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
    alternates: {
      canonical: `${baseUrl}/${locale}`,
      languages,
    },
    openGraph: constructOpenGraph(title, desc, ogImage, siteName, locale, {
      url: `${baseUrl}/${locale}`,
    }),
    twitter: {
      card: "summary_large_image",
      title,
      description: desc,
      images: ogImage ? [optimizeSeoImage(ogImage, 1200)] : [],
    },
  };
}

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  // Fetch data in parallel to avoid Request Waterfall and reduce TTFB
  const [
    tReviews,
    tUi,
    tGallery,
    tPackages,
    tFaq,
    tHomeSeo,
    aggregateRating,
    reviews,
    activePackages,
    activeLocations,
    recentBlogResult,
    settings,
    activeDiscounts,
    allPages,
  ] = await Promise.all([
    getTranslations({ locale, namespace: "reviews" }),
    getTranslations({ locale, namespace: "ui" }),
    getTranslations({ locale, namespace: "gallery" }),
    getTranslations({ locale, namespace: "packages" }),
    getTranslations({ locale, namespace: "faq" }),
    getTranslations({ locale, namespace: "home_seo" }),
    reviewsService.getAggregateRating(),
    reviewsService.fetchGoogleReviews(locale),
    getCachedActivePackages(),
    getLocationsData(),
    getPublishedBlogPosts({
      page: 1,
      limit: 3,
      locale: locale as Locale,
      sort_by: "published_at",
      sort_order: "desc",
    }).catch(() => ({ posts: [] })),
    settingsService.getSettings(),
    getCachedActiveDiscounts(),
    pagesContentService.getAllPages(),
  ]);

  const recentBlogPosts = recentBlogResult?.posts || [];

  const pageMap = new Map(allPages.map((p) => [p.slug, p]));

  const packagesParent = pageMap.get("packages");
  const packagesParentSlug =
    pagesContentService.getCorePageSegment(
      packagesParent || "packages",
      locale,
    ) || "packages";

  const locationsParent = pageMap.get("locations");
  const locationsParentSlug =
    pagesContentService.getCorePageSegment(
      locationsParent || "locations",
      locale,
    ) || "locations";

  const blogParent = pageMap.get("blog");
  const blogParentSlug =
    pagesContentService.getCorePageSegment(blogParent || "blog", locale) ||
    "blog";

  const aboutParent = pageMap.get("about");
  const aboutParentSlug =
    pagesContentService.getCorePageSegment(aboutParent || "about", locale) ||
    "about";

  const homeEyebrowsByLocale: Record<
    string,
    {
      packages: string;
      process: string;
      locations: string;
      portfolio: string;
      instagram: string;
      faq: string;
      faqContact: string;
      reviews: string;
      blog: string;
    }
  > = {
    en: {
      packages: "Curated Sessions",
      process: "The Process",
      locations: "Photo Spots",
      portfolio: "Selected Work",
      instagram: "Latest Stories",
      faq: "FAQ",
      faqContact: "Ask a question",
      reviews: "Verified Reviews",
      blog: "Journal & Guides",
    },
    de: {
      packages: "Ausgewählte Pakete",
      process: "Ablauf",
      locations: "Foto-Spots",
      portfolio: "Ausgewählte Arbeiten",
      instagram: "Aktuelle Einblicke",
      faq: "FAQ",
      faqContact: "Frage stellen",
      reviews: "Verifizierte Bewertungen",
      blog: "Journal & Guides",
    },
    fr: {
      packages: "Séances Sélectionnées",
      process: "Comment ça marche",
      locations: "Lieux Photo",
      portfolio: "Sélection",
      instagram: "Dernières Histoires",
      faq: "FAQ",
      faqContact: "Poser une question",
      reviews: "Avis Vérifiés",
      blog: "Journal & Guides",
    },
    es: {
      packages: "Sesiones Seleccionadas",
      process: "El Proceso",
      locations: "Lugares de Fotos",
      portfolio: "Trabajo Destacado",
      instagram: "Últimas Historias",
      faq: "FAQ",
      faqContact: "Hacer una consulta",
      reviews: "Reseñas Verificadas",
      blog: "Diario y Guías",
    },
    ru: {
      packages: "Популярные пакеты",
      process: "Как проходит съёмка",
      locations: "Локации",
      portfolio: "Избранные работы",
      instagram: "Последние кадры",
      faq: "Частые вопросы",
      faqContact: "Задать вопрос",
      reviews: "Отзывы клиентов",
      blog: "Журнал и гиды",
    },
    ro: {
      packages: "Ședințe Selectate",
      process: "Cum funcționează",
      locations: "Locații Foto",
      portfolio: "Portofoliu Selectat",
      instagram: "Ultimele Povești",
      faq: "Întrebări frecvente",
      faqContact: "Pune o întrebare",
      reviews: "Recenzii Verificate",
      blog: "Jurnal & Ghiduri",
    },
  };
  const homeEyebrows = homeEyebrowsByLocale[locale] || homeEyebrowsByLocale.en;
  const contactParent = pageMap.get("contact");
  const contactParentSlug =
    pagesContentService.getCorePageSegment(
      contactParent || "contact",
      locale,
    ) || "contact";

  const getDynamicTitle = (slug: string, fallback: string) => {
    const page = pageMap.get(slug);
    if (!page?.is_active) return fallback;
    const val = page.title?.[locale] || page.title?.en;
    return val ? val : fallback;
  };

  const getDynamicSubtitle = (slug: string, fallback: string) => {
    const page = pageMap.get(slug);
    if (!page?.is_active) return fallback;
    const val = page.subtitle?.[locale] || page.subtitle?.en;
    return val ? val : fallback;
  };

  const getDynamicImage = (slug: string, fallback?: string) => {
    const page = pageMap.get(slug);
    if (!page?.is_active || !page.cover_image) return fallback;
    return page.cover_image;
  };

  const getDynamicFaqs = () => {
    const page = pageMap.get("home-faq");
    if (!page?.is_active || !page.content?.faqs) return null;

    // Transform faqs array focusing on current locale
    return (
      page.content.faqs
        // biome-ignore lint/suspicious/noExplicitAny: Dynamic data
        .map((faq: any, index: number) => ({
          id: `dynamic-faq-${index}`,
          question: faq.question?.[locale] || faq.question?.en || "",
          answer: faq.answer?.[locale] || faq.answer?.en || "",
          keywords: [],
        }))
        // biome-ignore lint/suspicious/noExplicitAny: Dynamic data
        .filter((f: any) => f.question && f.answer)
    );
  };

  const dynamicFaqs = getDynamicFaqs();

  // Compute active discount percentage once for consistent LocalBusiness priceRange & OfferCatalog pricing
  let activeDiscountPct = 0;
  let priceRangeStr: string | undefined;
  if (activePackages && activePackages.length > 0) {
    const discountedResults = activePackages.map((p) =>
      calculateDiscountedPrice(p.price, activeDiscounts),
    );
    activeDiscountPct = discountedResults.reduce(
      (max, r) => Math.max(max, r?.discountPercentage || 0),
      0,
    );
    const prices = discountedResults
      .map((r, idx) => r?.price || activePackages[idx].price)
      .filter((p) => !Number.isNaN(p) && p > 0);
    if (prices.length > 0) {
      const minPrice = Math.min(...prices);
      const maxPrice = Math.max(...prices);
      priceRangeStr = `€${minPrice} - €${maxPrice}`;
    }
  }

  // Keep homepage packages 100% semantically focused on Istanbul (non-Istanbul destinations like Cappadocia remain on /packages)
  const istanbulPackages = (activePackages || []).filter(
    (pkg) => !pkg.slug.toLowerCase().includes("cappadocia"),
  );

  // Slim package props passed to Client Component (keep only current locale + en fallback, drop heavy gallery_images/description/metadata)
  const slimPackages = istanbulPackages.map((pkg) => ({
    ...pkg,
    title: {
      en: pkg.title?.en || pkg.slug,
      ...(pkg.title?.[locale] ? { [locale]: pkg.title[locale] } : {}),
    },
    description: { en: "" },
    meta_description: { en: "" },
    duration: {
      en: pkg.duration?.en || "",
      ...(pkg.duration?.[locale] ? { [locale]: pkg.duration[locale] } : {}),
    },
    features: {
      en: pkg.features?.en || [],
      ...(pkg.features?.[locale] ? { [locale]: pkg.features[locale] } : {}),
    },
    meta_keywords: { en: [] as string[] },
    gallery_images: [] as string[],
    video_url: null,
    addon_ids: undefined,
    created_at: undefined,
    updated_at: undefined,
  }));

  // Slim location props passed to Client LocationCard (keep only concise excerpt for current locale + en fallback)
  const slimLocations = (activeLocations || []).slice(0, 8).map((loc) => ({
    ...loc,
    title: {
      en: loc.title?.en || loc.slug,
      ...(loc.title?.[locale] ? { [locale]: loc.title[locale] } : {}),
    },
    description: {
      en: generateSeoDescription(loc.description?.en, 150, "en") || "",
      ...(loc.description?.[locale]
        ? {
            [locale]:
              generateSeoDescription(loc.description[locale], 150, locale) ||
              "",
          }
        : {}),
    },
    best_time: {
      en: loc.best_time?.en || "",
      ...(loc.best_time?.[locale] ? { [locale]: loc.best_time[locale] } : {}),
    },
    gallery_images: [] as string[],
    photography_tips: {},
    nearby_locations: [] as string[],
  }));

  const baseUrl = getBaseUrl(settings.app_base_url);
  const seenGalleryUrls = new Set<string>();
  const uniqueGalleryImages = (istanbulPackages || [])
    .flatMap((pkg) => {
      const pkgTitle = pkg.title[locale] || pkg.title.en || pkg.slug;
      const list: Array<{ url: string; caption: string }> = [];
      if (pkg.cover_image) {
        list.push({ url: pkg.cover_image, caption: pkgTitle });
      }
      if (pkg.gallery_images && Array.isArray(pkg.gallery_images)) {
        pkg.gallery_images.slice(0, 2).forEach((src) => {
          list.push({ url: src, caption: pkgTitle });
        });
      }
      return list;
    })
    .filter((img) => {
      const normalized = resolveSchemaImage(img.url);
      if (!normalized || seenGalleryUrls.has(normalized)) return false;
      seenGalleryUrls.add(normalized);
      return true;
    })
    .slice(0, 12);

  const homePage = pageMap.get("home");
  const latestModifiedIso =
    homePage?.updated_at || homePage?.created_at || "2026-01-01T00:00:00.000Z";

  const comparisonTableByLocale: Record<
    string,
    {
      heading: string;
      introLead: string;
      keyphrase: string;
      introTail: string;
      colPackage: string;
      colDuration: string;
      colPhotos: string;
      colLocations: string;
      colPrice: string;
      depositNote: string;
    }
  > = {
    en: {
      heading: "Istanbul Photoshoot Packages & Transparent EUR Pricing",
      introLead: "Compare every session with our local ",
      keyphrase: "Istanbul photographer",
      introTail:
        " — €0 upfront deposit, cash on the day, and high-resolution edited photos delivered within 48 hours.",
      colPackage: "Package",
      colDuration: "Duration",
      colPhotos: "Photos",
      colLocations: "Locations",
      colPrice: "Price (EUR)",
      depositNote: "€0 deposit · 48h delivery",
    },
    ru: {
      heading: "Сравнение пакетов фотосессий в Стамбуле и цены в EUR",
      introLead: "Сравните все форматы, которые проводит наш ",
      keyphrase: "фотограф в Стамбуле",
      introTail:
        " — €0 предоплаты, оплата в день съёмки и готовые обработанные фото за 48 часов.",
      colPackage: "Пакет",
      colDuration: "Длительность",
      colPhotos: "Фото",
      colLocations: "Локации",
      colPrice: "Цена (EUR)",
      depositNote: "€0 предоплаты · готово за 48ч",
    },
    de: {
      heading: "Istanbul Fotoshooting-Pakete & EUR-Preise im Vergleich",
      introLead: "Vergleichen Sie alle Shootings mit unserem lokalen ",
      keyphrase: "Fotograf in Istanbul",
      introTail:
        " — €0 Anzahlung, Zahlung am Tag des Shootings und bearbeitete Fotos in 48 Stunden.",
      colPackage: "Paket",
      colDuration: "Dauer",
      colPhotos: "Fotos",
      colLocations: "Locations",
      colPrice: "Preis (EUR)",
      depositNote: "€0 Anzahlung · Lieferung in 48h",
    },
    fr: {
      heading: "Comparatif des forfaits séance photo à Istanbul (EUR)",
      introLead: "Comparez nos formules avec votre ",
      keyphrase: "photographe à Istanbul",
      introTail:
        " — €0 d'acompte, paiement le jour de la séance et photos retouchées sous 48h.",
      colPackage: "Forfait",
      colDuration: "Durée",
      colPhotos: "Photos",
      colLocations: "Lieux",
      colPrice: "Tarif (EUR)",
      depositNote: "€0 d'acompte · livraison 48h",
    },
    es: {
      heading: "Comparativa de paquetes de fotos en Estambul (EUR)",
      introLead: "Compara cada sesión con nuestro ",
      keyphrase: "fotógrafo en Estambul",
      introTail:
        " — €0 de depósito, pago el día de la sesión y fotos editadas en 48 horas.",
      colPackage: "Paquete",
      colDuration: "Duración",
      colPhotos: "Fotos",
      colLocations: "Lugares",
      colPrice: "Precio (EUR)",
      depositNote: "€0 depósito · entrega 48h",
    },
    ro: {
      heading: "Comparație pachete ședințe foto în Istanbul și prețuri EUR",
      introLead: "Compară toate ședințele cu un ",
      keyphrase: "fotograf în Istanbul",
      introTail:
        " — €0 avans, plată în ziua ședinței și fotografii editate livrate în 48 de ore.",
      colPackage: "Pachet",
      colDuration: "Durată",
      colPhotos: "Fotografii",
      colLocations: "Locații",
      colPrice: "Preț (EUR)",
      depositNote: "€0 avans · livrare 48h",
    },
  };
  const comparisonCopy =
    comparisonTableByLocale[locale] || comparisonTableByLocale.en;

  return (
    <>
      <SchemaInjector
        schema={{
          "@context": "https://schema.org",
          "@type": "WebSite",
          "@id": `${baseUrl}/#website`,
          name: settings.site_name || "Istanbul Portrait",
          alternateName: [
            "istanbulportrait",
            "Istanbul Portrait Photography",
            "istanbulportrait.com",
          ],
          url: `${baseUrl}/${locale}`,
          inLanguage: locale,
          datePublished: "2024-01-15T00:00:00.000Z",
          dateModified: latestModifiedIso,
          publisher: {
            "@type": "Organization",
            "@id": `${baseUrl}/#organization`,
          },
        }}
      />
      <SchemaInjector
        schema={buildLocalBusinessSchema(
          settings,
          priceRangeStr,
          reviews?.reviews,
          aggregateRating?.average,
          aggregateRating?.count,
          getDynamicImage("home-hero", undefined) ||
            getDynamicImage("home", undefined),
          locale,
          istanbulPackages,
          packagesParentSlug,
          activeDiscountPct,
        )}
      />
      {uniqueGalleryImages.length > 0 && (
        <SchemaInjector
          schema={buildImageGallerySchema({
            name: `${settings.site_name || "Istanbul Portrait"} — ${getDynamicTitle("home-portfolio", tGallery("title"))}`,
            description: getDynamicSubtitle(
              "home-portfolio",
              tGallery("subtitle"),
            ),
            url: `${baseUrl}/${locale}`,
            creatorName: settings.founder_name || "Uğur Cankurt",
            images: uniqueGalleryImages,
          })}
        />
      )}

      <div className="overflow-hidden">
        <HeroSection
          title={getDynamicTitle(
            "home-hero",
            tUi("professional_photographer_in_istanbul"),
          )}
          subtitle={getDynamicSubtitle(
            "home-hero",
            tUi("portrait_photography"),
          )}
          backgroundImage={getDynamicImage("home-hero", undefined)}
          activeDiscounts={activeDiscounts}
          packagesHref={`/${packagesParentSlug}`}
          locationsHref={`/${locationsParentSlug}`}
          isChristmas={settings.theme_color === "christmas"}
          aggregateRating={aggregateRating}
          locale={locale}
        />

        <div>
          <PackagesSection
            aggregateRating={aggregateRating}
            dbPackages={slimPackages}
            activeDiscounts={activeDiscounts}
            parentSlug={packagesParentSlug}
            header={
              <div
                key="packages-header"
                className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 mb-8 sm:mb-10 border-b border-border/60"
              >
                <div className="space-y-2 max-w-3xl">
                  <p className="text-[11px] font-medium uppercase tracking-widest text-primary">
                    {homeEyebrows.packages}
                  </p>
                  <h2 className="text-fluid-h2 font-serif font-normal text-foreground text-balance">
                    {getDynamicTitle("home-packages", tPackages("title"))}
                  </h2>
                  <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-[60ch]">
                    {getDynamicSubtitle("home-packages", tPackages("subtitle"))}
                  </p>
                </div>

                <NextLink
                  href={`/${locale}/${packagesParentSlug}`}
                  className="group inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline underline-offset-4 shrink-0 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <span>{tHomeSeo("packages_cta")}</span>
                  <ArrowRight
                    aria-hidden="true"
                    className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none rtl:rotate-180"
                  />
                </NextLink>
              </div>
            }
          />
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 -mt-4 sm:-mt-8 pb-12 sm:pb-16">
            <div className="border-t border-border/60 pt-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <div className="space-y-1.5 max-w-3xl">
                  <h3 className="text-lg sm:text-xl font-serif font-normal text-foreground tracking-tight">
                    {comparisonCopy.heading}
                  </h3>
                  <p className="text-sm text-muted-foreground leading-relaxed max-w-[65ch]">
                    {comparisonCopy.introLead}
                    <strong className="font-semibold text-foreground">
                      {comparisonCopy.keyphrase}
                    </strong>
                    {comparisonCopy.introTail}
                  </p>
                </div>
                <span className="text-xs font-medium text-muted-foreground shrink-0 tabular-nums">
                  {comparisonCopy.depositNote}
                </span>
              </div>

              {istanbulPackages.length > 0 && (
                <div className="overflow-x-auto rounded-2xl border border-border/75 bg-card shadow-[var(--shadow-sm)]">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-border/60 bg-muted/30 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                        <th scope="col" className="px-4 sm:px-5 py-3">
                          {comparisonCopy.colPackage}
                        </th>
                        <th scope="col" className="px-3 sm:px-5 py-3">
                          {comparisonCopy.colDuration}
                        </th>
                        <th
                          scope="col"
                          className="hidden sm:table-cell px-5 py-3"
                        >
                          {comparisonCopy.colPhotos}
                        </th>
                        <th
                          scope="col"
                          className="hidden md:table-cell px-5 py-3"
                        >
                          {comparisonCopy.colLocations}
                        </th>
                        <th scope="col" className="px-4 sm:px-5 py-3 text-end">
                          {comparisonCopy.colPrice}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60 tabular-nums">
                      {istanbulPackages.map((pkg) => {
                        const pkgTitle =
                          pkg.title?.[locale] || pkg.title?.en || pkg.slug;
                        const pkgDur =
                          pkg.duration?.[locale] || pkg.duration?.en || "—";
                        const pkgFeatures =
                          pkg.features?.[locale] || pkg.features?.en || [];
                        const photosMatch = pkgFeatures
                          .join(" ")
                          .match(
                            /(\d+)\s*(?:edited|high|retouched|photo|фото|foto)/i,
                          );
                        const pkgPrice =
                          calculateDiscountedPrice(pkg.price, activeDiscounts)
                            ?.price || pkg.price;

                        return (
                          <tr
                            key={pkg.id}
                            className="transition-colors hover:bg-muted/20"
                          >
                            <td className="px-4 sm:px-5 py-3.5 font-medium text-foreground">
                              {pkgTitle}
                            </td>
                            <td className="px-3 sm:px-5 py-3.5 text-muted-foreground whitespace-nowrap">
                              {pkgDur}
                            </td>
                            <td className="hidden sm:table-cell px-5 py-3.5 text-muted-foreground">
                              {photosMatch ? `${photosMatch[1]}+` : "20+"}
                            </td>
                            <td className="hidden md:table-cell px-5 py-3.5 text-muted-foreground">
                              {pkg.locations || 1}
                            </td>
                            <td className="px-4 sm:px-5 py-3.5 text-end font-serif font-medium text-foreground whitespace-nowrap">
                              €{Math.round(Number(pkgPrice))}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed max-w-[65ch]">
                {tHomeSeo("packages_note")}
              </p>
            </div>
          </div>
        </div>

        {/* High-E-E-A-T Editorial Process & Query Fan-Out Section (SSR Visible) */}
        <section
          id="how-istanbul-photoshoot-works"
          className="py-14 sm:py-20 border-y border-border/60 bg-muted/15"
        >
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 mb-8 sm:mb-10 border-b border-border/60">
              <div className="space-y-2 max-w-3xl">
                <p className="text-[11px] font-medium uppercase tracking-widest text-primary">
                  {homeEyebrows.process}
                </p>
                <h2 className="text-fluid-h2 font-serif font-normal text-foreground text-balance">
                  {tHomeSeo("editorial_title")}
                </h2>
                <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-[60ch]">
                  {tHomeSeo("editorial_subtitle")}
                </p>
              </div>
              <NextLink
                href={`/${locale}/${aboutParentSlug}`}
                className="group inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline underline-offset-4 shrink-0 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <span>{tHomeSeo("editorial_about_cta")}</span>
                <ArrowRight
                  aria-hidden="true"
                  className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none rtl:rotate-180"
                />
              </NextLink>
            </div>

            <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-10">
              {[
                {
                  num: "01",
                  title: tHomeSeo("step1_title"),
                  desc: tHomeSeo("step1_desc"),
                },
                {
                  num: "02",
                  title: tHomeSeo("step2_title"),
                  desc: tHomeSeo("step2_desc"),
                },
                {
                  num: "03",
                  title: tHomeSeo("step3_title"),
                  desc: tHomeSeo("step3_desc"),
                },
                {
                  num: "04",
                  title: tHomeSeo("step4_title"),
                  desc: tHomeSeo("step4_desc"),
                },
              ].map((step) => (
                <li
                  key={step.title}
                  className="border-t border-border/75 pt-5 flex flex-col"
                >
                  <span className="text-xs font-medium tracking-widest text-primary/75 tabular-nums mb-3">
                    {step.num}
                  </span>
                  <h3 className="text-lg sm:text-xl font-serif font-normal text-foreground tracking-tight mb-2">
                    {step.title.replace(/^\d+\.\s*/, "")}
                  </h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {step.desc}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {slimLocations.length > 0 && (
          <section
            id="istanbul-locations"
            className="py-14 sm:py-20 section-contain-auto"
          >
            <div className="container mx-auto px-4 sm:px-6 lg:px-8">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 mb-8 sm:mb-10 border-b border-border/60">
                <div className="space-y-2 max-w-3xl">
                  <p className="text-[11px] font-medium uppercase tracking-widest text-primary">
                    {homeEyebrows.locations}
                  </p>
                  <h2 className="text-fluid-h2 font-serif font-normal text-foreground text-balance">
                    {tHomeSeo("locations_title")}
                  </h2>
                  <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-[60ch]">
                    {tHomeSeo("locations_subtitle")}
                  </p>
                </div>
                <NextLink
                  href={`/${locale}/${locationsParentSlug}`}
                  className="group inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline underline-offset-4 shrink-0 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <span>{tHomeSeo("locations_cta")}</span>
                  <ArrowRight
                    aria-hidden="true"
                    className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none rtl:rotate-180"
                  />
                </NextLink>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5 lg:gap-6">
                {slimLocations.map((location, index) => (
                  <LocationCard
                    key={location.slug}
                    location={location}
                    index={index}
                    parentSlug={locationsParentSlug}
                    priority={false}
                  />
                ))}
              </div>

              <div className="mt-8 border-t border-border/60 pt-5">
                <p className="text-sm text-muted-foreground leading-relaxed max-w-[65ch]">
                  {tHomeSeo("locations_editorial")}
                </p>
              </div>
            </div>
          </section>
        )}

        <div className="section-contain-auto">
          <HomeGalleryWrapper
            locale={locale}
            packages={istanbulPackages}
            header={
              <div
                key="gallery-header"
                className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 mb-8 sm:mb-10 border-b border-border/60"
              >
                <div className="space-y-2 max-w-3xl">
                  <p className="text-[11px] font-medium uppercase tracking-widest text-primary">
                    {homeEyebrows.portfolio}
                  </p>
                  <h2 className="text-fluid-h2 font-serif font-normal text-foreground text-balance">
                    {getDynamicTitle("home-portfolio", tGallery("title"))}
                  </h2>
                  <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-[60ch]">
                    {getDynamicSubtitle("home-portfolio", tGallery("subtitle"))}
                  </p>
                </div>
              </div>
            }
          />
        </div>

        <div className="section-contain-auto">
          <InstagramFeed
            instagramUrl={settings.instagram_url}
            header={
              <div
                key="instagram-header"
                className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 mb-8 sm:mb-10 border-b border-border/60"
              >
                <div className="space-y-2 max-w-3xl">
                  <p className="text-[11px] font-medium uppercase tracking-widest text-primary">
                    {homeEyebrows.instagram}
                  </p>
                  <h2 className="text-fluid-h2 font-serif font-normal text-foreground text-balance">
                    {getDynamicTitle(
                      "home-instagram",
                      tUi("instagram_feed.title"),
                    )}
                  </h2>
                </div>
                {(() => {
                  const igHandle = settings.instagram_url
                    ?.trim()
                    .split("?")[0]
                    .replace(/\/+$/, "")
                    .split("/")
                    .pop()
                    ?.replace(/^@/, "")
                    .trim();
                  const igText = getDynamicSubtitle(
                    "home-instagram",
                    igHandle ? `@${igHandle}` : "",
                  );
                  if (!igHandle) {
                    return igText ? (
                      <p className="text-sm text-muted-foreground">{igText}</p>
                    ) : null;
                  }
                  return (
                    <a
                      href={`https://www.instagram.com/${encodeURIComponent(igHandle)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline underline-offset-4 shrink-0 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    >
                      <span>{igText}</span>
                      <ArrowRight
                        aria-hidden="true"
                        className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none rtl:rotate-180"
                      />
                    </a>
                  );
                })()}
              </div>
            }
          />
        </div>

        <div className="section-contain-auto">
          <FAQSection
            dynamicFaqs={dynamicFaqs}
            header={
              <div
                key="faq-header"
                className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 mb-8 sm:mb-10 border-b border-border/60"
              >
                <div className="space-y-2 max-w-3xl">
                  <p className="text-[11px] font-medium uppercase tracking-widest text-primary">
                    {homeEyebrows.faq}
                  </p>
                  <h2 className="text-fluid-h2 font-serif font-normal text-foreground text-balance">
                    {getDynamicTitle("home-faq", tFaq("title"))}
                  </h2>
                  <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-[60ch]">
                    {getDynamicSubtitle("home-faq", tFaq("subtitle"))}
                  </p>
                </div>
                <NextLink
                  href={`/${locale}/${contactParentSlug}`}
                  className="group inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline underline-offset-4 shrink-0 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <span>{homeEyebrows.faqContact}</span>
                  <ArrowRight
                    aria-hidden="true"
                    className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none rtl:rotate-180"
                  />
                </NextLink>
              </div>
            }
          />
        </div>

        <div className="section-contain-auto">
          <ReviewsSection
            locale={locale}
            header={
              <div
                key="reviews-header"
                className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 mb-8 sm:mb-10 border-b border-border/60"
              >
                <div className="space-y-2 max-w-3xl">
                  <p className="text-[11px] font-medium uppercase tracking-widest text-primary">
                    {homeEyebrows.reviews}
                  </p>
                  <h2 className="text-fluid-h2 font-serif font-normal text-foreground text-balance">
                    {getDynamicTitle("home-reviews", tReviews("title"))}
                  </h2>
                  <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-[60ch]">
                    {getDynamicSubtitle("home-reviews", tReviews("subtitle"))}
                  </p>
                </div>
                {aggregateRating && aggregateRating.count > 0 && (
                  <div className="inline-flex items-center gap-2 text-sm text-muted-foreground tabular-nums shrink-0">
                    <Star
                      aria-hidden="true"
                      className="w-4 h-4 fill-primary text-primary"
                    />
                    <span className="font-semibold text-foreground">
                      {aggregateRating.average.toFixed(1)}
                    </span>
                    <span aria-hidden="true" className="text-border">
                      ·
                    </span>
                    <span>({aggregateRating.count})</span>
                  </div>
                )}
              </div>
            }
          />
        </div>

        {recentBlogPosts.length > 0 && (
          <section
            id="istanbul-guides"
            className="py-14 sm:py-20 border-t border-border/60 section-contain-auto"
          >
            <div className="container mx-auto px-4 sm:px-6 lg:px-8">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 mb-8 sm:mb-10 border-b border-border/60">
                <div className="space-y-2 max-w-3xl">
                  <p className="text-[11px] font-medium uppercase tracking-widest text-primary">
                    {homeEyebrows.blog}
                  </p>
                  <h2 className="text-fluid-h2 font-serif font-normal text-foreground text-balance">
                    {tHomeSeo("blog_title")}
                  </h2>
                  <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-[60ch]">
                    {tHomeSeo("blog_subtitle")}
                  </p>
                </div>
                <NextLink
                  href={`/${locale}/${blogParentSlug}`}
                  className="group inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline underline-offset-4 shrink-0 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <span>{tHomeSeo("blog_cta")}</span>
                  <ArrowRight
                    aria-hidden="true"
                    className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none rtl:rotate-180"
                  />
                </NextLink>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {recentBlogPosts.map((post) => (
                  <BlogCard
                    key={post.id}
                    post={post}
                    locale={locale}
                    parentSegment={blogParentSlug}
                    headingLevel="h3"
                  />
                ))}
              </div>
            </div>
          </section>
        )}

        <NewsletterSection />
      </div>
    </>
  );
}
