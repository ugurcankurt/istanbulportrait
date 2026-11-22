import { ArrowRight } from "lucide-react";
import NextLink from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { BreadcrumbNav } from "@/components/breadcrumb-nav";
import { PackageDetails } from "@/components/package-details";
import { PackagesSection } from "@/components/packages-section";
import { RooftopComparisonTable } from "@/components/rooftop-comparison-table";
import { SchemaInjector } from "@/components/schema-injector";
import { addonsService } from "@/lib/addons-service";
import { getLocationsData } from "@/lib/locations-service";
import { packagesService } from "@/lib/packages-service";
import {
  getCachedActiveDiscounts,
  getCachedActivePackages,
  getCachedTimeSurcharges,
} from "@/lib/public-cache";
import { reviewsService } from "@/lib/reviews-service";
import {
  buildServiceSchema,
  generateSeoDescription,
  getBaseUrl,
  resolveSchemaImage,
} from "@/lib/seo-utils";

// Package Detail Modular Component
export async function PackageDetailPageContent({
  locale,
  slug,
  parentSlug,
}: {
  locale: string;
  slug: string;
  parentSlug: string;
}) {
  const pkg = await packagesService.getPackageBySlug(slug);

  if (!pkg?.is_active) {
    notFound();
  }

  const [
    activeDiscounts,
    timeSurcharges,
    availableAddons,
    aggregateRating,
    reviewsResult,
    { settingsService },
    { pagesContentService },
    { generateNativeSlug },
    allPackages,
    allLocations,
    t,
  ] = await Promise.all([
    getCachedActiveDiscounts(),
    getCachedTimeSurcharges(),
    addonsService.getActiveAddonsForPackage(pkg.id),
    reviewsService.getAggregateRating(),
    reviewsService.fetchGoogleReviews(locale),
    import("@/lib/settings-service"),
    import("@/lib/pages-content-service"),
    import("@/lib/slug-generator"),
    getCachedActivePackages(),
    getLocationsData(),
    getTranslations({ locale, namespace: "packages" }),
  ]);

  const { reviews } = reviewsResult;
  const [settings, packagesPage, dynamicNavData] = await Promise.all([
    settingsService.getSettings(),
    pagesContentService.getPageBySlug("packages"),
    pagesContentService.getDynamicCoreNavData(locale),
  ]);

  const title = pkg.title?.[locale] || pkg.title?.en || pkg.slug;
  const desc = pkg.description?.[locale] || pkg.description?.en || "";
  const _feat = pkg.features?.[locale] || pkg.features?.en || [];
  const _dur = pkg.duration?.[locale] || pkg.duration?.en || "1 hour";
  const parentSegment =
    pagesContentService.getCorePageSegment(
      packagesPage || "packages",
      locale,
    ) || parentSlug;
  const localPkgTitle = pkg.title?.[locale];
  const canonicalPackageSegment = localPkgTitle
    ? generateNativeSlug(localPkgTitle) || pkg.slug
    : pkg.slug;

  const now = new Date();
  now.setHours(12, 0, 0, 0);
  const validDiscounts = (activeDiscounts || [])
    .filter((d) => {
      if (!d.is_active) return false;
      if (d.start_date) {
        const s = new Date(d.start_date);
        s.setHours(0, 0, 0, 0);
        if (now.getTime() < s.getTime()) return false;
      }
      if (d.end_date) {
        const e = new Date(d.end_date);
        e.setHours(23, 59, 59, 999);
        if (now.getTime() > e.getTime()) return false;
      }
      return true;
    })
    .sort(
      (a, b) => Number(b.discount_percentage) - Number(a.discount_percentage),
    );
  const currentDiscount = validDiscounts.length > 0 ? validDiscounts[0] : null;

  const packageSchemaImages = Array.from(
    new Set(
      [
        pkg.cover_image,
        ...(Array.isArray(pkg.gallery_images) ? pkg.gallery_images : []),
      ].filter((img): img is string => Boolean(img)),
    ),
  ).slice(0, 5);

  const baseUrl = getBaseUrl(settings.app_base_url);

  const serviceSchema = buildServiceSchema({
    name: title,
    sku: pkg.slug,
    description: generateSeoDescription(desc, 155, locale),
    image:
      packageSchemaImages.length > 0
        ? packageSchemaImages
        : settings.default_og_image_url || "",
    price: pkg.price,
    currency: "EUR",
    aggregateRating: aggregateRating?.average,
    reviewCount: aggregateRating?.count,
    reviews,
    locale,
    providerName: settings.organization_name || settings.site_name,
    providerUrl: baseUrl,
    discount: currentDiscount,
    url: encodeURI(
      `${baseUrl}/${locale}/${parentSegment}/${canonicalPackageSegment}`,
    ),
  });

  const videoSchema = (() => {
    if (!pkg.video_url) return null;
    const thumbnailUrl = resolveSchemaImage(
      pkg.gallery_images?.[0] ||
        pkg.cover_image ||
        settings.default_og_image_url ||
        "",
    );
    if (!thumbnailUrl) return null;

    const ytMatch = pkg.video_url.match(
      /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/))([\w-]{11})/,
    );
    const embedUrl = ytMatch?.[1]
      ? `https://www.youtube.com/embed/${ytMatch[1]}`
      : undefined;
    const contentUrl = !embedUrl
      ? resolveSchemaImage(pkg.video_url)
      : undefined;

    return {
      "@context": "https://schema.org",
      "@type": "VideoObject",
      name: `${title} - Video`,
      description: generateSeoDescription(desc, 155, locale) || title,
      thumbnailUrl,
      uploadDate: new Date(
        pkg.created_at || pkg.updated_at || "2025-01-01T00:00:00.000Z",
      ).toISOString(),
      width: 1080,
      height: 1920,
      ...(embedUrl ? { embedUrl } : {}),
      ...(contentUrl ? { contentUrl } : {}),
    };
  })();

  // Slim RSC payloads to active locale + en fallback so 8 unused languages are not serialized into HTML
  const slimPackage = {
    ...pkg,
    title: {
      en: pkg.title?.en || pkg.slug,
      ...(pkg.title?.[locale] ? { [locale]: pkg.title[locale] } : {}),
    },
    description: {
      en: pkg.description?.en || "",
      ...(pkg.description?.[locale]
        ? { [locale]: pkg.description[locale] }
        : {}),
    },
    meta_description: {
      en: pkg.meta_description?.en || "",
      ...(pkg.meta_description?.[locale]
        ? { [locale]: pkg.meta_description[locale] }
        : {}),
    },
    duration: {
      en: pkg.duration?.en || "",
      ...(pkg.duration?.[locale] ? { [locale]: pkg.duration[locale] } : {}),
    },
    features: {
      en: pkg.features?.en || [],
      ...(pkg.features?.[locale] ? { [locale]: pkg.features[locale] } : {}),
    },
    meta_keywords: { en: [] as string[] },
  };

  const slimAddons = (availableAddons || []).map((addon) => ({
    ...addon,
    title: {
      en: addon.title?.en || addon.slug,
      ...(addon.title?.[locale] ? { [locale]: addon.title[locale] } : {}),
    },
    description: {
      en: addon.description?.en || "",
      ...(addon.description?.[locale]
        ? { [locale]: addon.description[locale] }
        : {}),
    },
  }));

  const relatedPackages = allPackages
    .filter((p) => p.id !== pkg.id)
    .map((p) => ({
      ...p,
      title: {
        en: p.title?.en || p.slug,
        ...(p.title?.[locale] ? { [locale]: p.title[locale] } : {}),
      },
      description: { en: "" },
      meta_description: { en: "" },
      duration: {
        en: p.duration?.en || "",
        ...(p.duration?.[locale] ? { [locale]: p.duration[locale] } : {}),
      },
      features: {
        en: p.features?.en || [],
        ...(p.features?.[locale] ? { [locale]: p.features[locale] } : {}),
      },
      meta_keywords: { en: [] as string[] },
      gallery_images: [] as string[],
      video_url: null,
    }));

  const isRooftopPackage = pkg.slug.toLowerCase().includes("rooftop");
  const locationsSegment = dynamicNavData.locations?.path || "locations";
  const blogSegment = dynamicNavData.blog?.path || "blog";
  const aboutSegment = dynamicNavData.about?.path || "about";

  // Resolve exact localized slugs for internal cross-links (0 internal 308 redirect hops across all 9 locales)
  const suleymaniyeLoc = allLocations.find(
    (l) => l.slug === "suleymaniye-rooftop",
  );
  const suleymaniyeSeg = suleymaniyeLoc?.title?.[locale]
    ? generateNativeSlug(suleymaniyeLoc.title[locale]) || suleymaniyeLoc.slug
    : "suleymaniye-rooftop-terraces";

  const rooftopPkg = allPackages.find(
    (p) => p.slug === "private-rooftop-photoshoot-with-bosphorus-views",
  );
  const rooftopPkgSeg = rooftopPkg?.title?.[locale]
    ? generateNativeSlug(rooftopPkg.title[locale]) || rooftopPkg.slug
    : "istanbul-rooftop-photoshoot";

  const contextualLinks = isRooftopPackage
    ? [
        {
          href: `/${locale}/${locationsSegment}/${suleymaniyeSeg}`,
          label:
            locale === "tr"
              ? "Süleymaniye Özel Rooftop Teras Konumu"
              : "Suleymaniye Private Rooftop Terrace Location",
        },
        {
          href:
            locale === "en"
              ? `/${locale}/${blogSegment}/istanbul-rooftop-photoshoot-guide`
              : `/${locale}/${blogSegment}`,
          label:
            locale === "tr"
              ? "İstanbul Rooftop Çekim Rehberi & İpuçları"
              : "Istanbul Rooftop Photoshoot Guide: Hours & Dress Tips",
        },
        {
          href:
            locale === "en"
              ? `/${locale}/${blogSegment}/istanbul-flying-dress-photoshoot`
              : `/${locale}/${blogSegment}`,
          label:
            locale === "tr"
              ? "Uçan Elbise Çekimi Hazırlık Rehberi"
              : "Istanbul Flying Dress Photoshoot: What to Expect",
        },
        {
          href:
            locale === "en"
              ? `/${locale}/${blogSegment}/istanbul-photographer-prices-guide`
              : `/${locale}/${parentSegment}`,
          label:
            locale === "tr"
              ? "2026 İstanbul Fotoğraf Çekimi Fiyatları"
              : "2026 Istanbul Photographer Prices & Cost Guide",
        },
      ]
    : [
        {
          href: `/${locale}/${locationsSegment}`,
          label:
            locale === "tr"
              ? "İstanbul'un En İyi 15 Fotoğraf Çekim Mekanı"
              : "Explore 15 Best Photoshoot Locations in Istanbul",
        },
        {
          href: `/${locale}/${parentSegment}/${rooftopPkgSeg}`,
          label:
            locale === "tr"
              ? "İstanbul Rooftop Fotoğraf Çekimi Paketleri"
              : "Istanbul Rooftop Photoshoot Packages (From €80)",
        },
        {
          href:
            locale === "en"
              ? `/${locale}/${blogSegment}/istanbul-photographer-prices-guide`
              : `/${locale}/${blogSegment}`,
          label:
            locale === "tr"
              ? "İstanbul Fotoğrafçılık Rehberi & İpuçları"
              : "Istanbul Photographer Prices & Planning Guide (2026)",
        },
        {
          href: `/${locale}/${aboutSegment}`,
          label:
            locale === "tr"
              ? "İstanbul Fotoğrafçınız Uğur Cankurt Hakkında"
              : "Meet Your Local Istanbul Photographer (Since 2011)",
        },
      ];

  return (
    <div>
      <SchemaInjector schema={serviceSchema} />
      {videoSchema && <SchemaInjector schema={videoSchema} />}
      <BreadcrumbNav
        customLastLabel={title}
        customParentLabel={
          packagesPage?.content?.nav_title?.[locale] ||
          packagesPage?.title?.[locale] ||
          packagesPage?.title?.en ||
          undefined
        }
        customParentHref={`/${locale}/${parentSegment}`}
        baseUrl={baseUrl}
      />
      <PackageDetails
        packageData={slimPackage}
        aggregateRating={aggregateRating}
        reviews={reviews}
        activeDiscounts={activeDiscounts}
        timeSurcharges={timeSurcharges}
        availableAddons={slimAddons}
        whatsappNumber={settings.whatsapp_number}
      />
      {isRooftopPackage && (
        <RooftopComparisonTable
          packages={allPackages}
          activeDiscounts={activeDiscounts}
          locale={locale}
          parentSegment={parentSegment}
          currentPackageSlug={pkg.slug}
        />
      )}
      <section className="py-8 sm:py-10 border-t border-border/40 bg-background">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-xl sm:text-2xl font-serif font-normal text-foreground tracking-tight mb-4">
            {locale === "tr"
              ? "Çekiminizi Planlamak İçin Faydalı Rehberler & Mekanlar"
              : "Plan Your Istanbul Photoshoot: Locations & Local Guides"}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {contextualLinks.map((item) => (
              <NextLink
                key={item.href + item.label}
                href={item.href}
                className="flex items-center justify-between gap-2 rounded-xl border border-border/60 bg-muted/20 hover:bg-primary/5 hover:border-primary/30 px-4 py-3 text-sm font-medium text-foreground transition-colors"
              >
                <span>{item.label}</span>
                <ArrowRight className="h-4 w-4 text-primary shrink-0 rtl:rotate-180" />
              </NextLink>
            ))}
          </div>
        </div>
      </section>
      {relatedPackages.length > 0 && (
        <div className="mt-0 sm:mt-8 border-t border-border/30 bg-muted/10">
          <PackagesSection
            dbPackages={relatedPackages}
            activeDiscounts={activeDiscounts}
            aggregateRating={aggregateRating}
            parentSlug={parentSegment}
            header={
              <div
                key="related-packages-header"
                className="text-center max-w-2xl mx-auto mb-6 sm:mb-10 pt-6 sm:pt-10"
              >
                <h2 className="text-3xl sm:text-4xl md:text-5xl font-serif mb-4 font-normal text-foreground leading-tight">
                  {t("related_packages")}
                </h2>
              </div>
            }
          />
        </div>
      )}
    </div>
  );
}
