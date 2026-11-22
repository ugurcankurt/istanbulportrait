import { ArrowRight } from "lucide-react";
import NextLink from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { BreadcrumbNav } from "@/components/breadcrumb-nav";
import { PackageDetails } from "@/components/package-details";
import { PackagesSection } from "@/components/packages-section";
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
  const isRooftopPackage = pkg.slug.toLowerCase().includes("rooftop");

  const serviceType = isRooftopPackage
    ? "Istanbul Rooftop & Portrait Photography"
    : pkg.slug.toLowerCase().includes("proposal")
      ? "Marriage Proposal & Engagement Photography"
      : pkg.slug.toLowerCase().includes("couple")
        ? "Couple & Honeymoon Portrait Photography"
        : pkg.slug.toLowerCase().includes("family")
          ? "Family Portrait Photography"
          : pkg.slug.toLowerCase().includes("fashion")
            ? "Fashion & Street Style Photography"
            : pkg.slug.toLowerCase().includes("event")
              ? "Event & Corporate Photography"
              : "Portrait Photography";

  const serviceSchema = buildServiceSchema({
    name: title,
    sku: pkg.slug,
    serviceType,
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

  const guideCopyByLocale: Record<
    string,
    {
      heading: string;
      suleymaniye: string;
      rooftopGuide: string;
      flyingDressGuide: string;
      pricesGuide: string;
      exploreLocations: string;
      rooftopPackages: string;
      planningGuide: string;
      meetPhotographer: string;
    }
  > = {
    en: {
      heading: "Plan Your Istanbul Photoshoot: Locations & Local Guides",
      suleymaniye: "Suleymaniye Private Rooftop Terrace Location",
      rooftopGuide: "Istanbul Rooftop Photoshoot Guide: Hours & Dress Tips",
      flyingDressGuide: "Istanbul Flying Dress Photoshoot: What to Expect",
      pricesGuide: "2026 Istanbul Photographer Prices & Cost Guide",
      exploreLocations: "Explore 15 Best Photoshoot Locations in Istanbul",
      rooftopPackages: "Istanbul Rooftop Photoshoot Packages",
      planningGuide: "Istanbul Photographer Prices & Planning Guide (2026)",
      meetPhotographer: "Meet Your Local Istanbul Photographer (Since 2011)",
    },
    tr: {
      heading: "Çekiminizi Planlamak İçin Faydalı Rehberler & Mekanlar",
      suleymaniye: "Süleymaniye Özel Rooftop Teras Konumu",
      rooftopGuide: "İstanbul Rooftop Çekim Rehberi & İpuçları",
      flyingDressGuide: "Uçan Elbise Çekimi Hazırlık Rehberi",
      pricesGuide: "İstanbul Fotoğraf Çekimi Paketleri & Seçenekler",
      exploreLocations: "İstanbul'un En İyi 15 Fotoğraf Çekim Mekanı",
      rooftopPackages: "İstanbul Rooftop Fotoğraf Çekimi Paketleri",
      planningGuide: "İstanbul Fotoğrafçılık Rehberi & İpuçları",
      meetPhotographer: "İstanbul Fotoğrafçınız Uğur Cankurt Hakkında",
    },
    de: {
      heading: "Planen Sie Ihr Istanbul-Fotoshooting: Locations & Guides",
      suleymaniye: "Süleymaniye Private Dachterrasse Location",
      rooftopGuide: "Istanbul Fotoshooting-Blog & Tipps",
      flyingDressGuide: "Flying-Dress-Tipps & Vorbereitung",
      pricesGuide: "Alle Istanbul Fotoshooting-Pakete entdecken",
      exploreLocations: "Die 15 besten Fotospots in Istanbul entdecken",
      rooftopPackages: "Istanbul Rooftop-Fotoshooting Pakete",
      planningGuide: "Istanbul Fotografie-Guide & Lokale Tipps",
      meetPhotographer: "Ihr lokaler Fotograf in Istanbul (seit 2011)",
    },
    fr: {
      heading: "Préparez Votre Séance Photo à Istanbul : Lieux & Guides",
      suleymaniye: "Terrasse Rooftop Privée de Süleymaniye",
      rooftopGuide: "Guide & Conseils Photo à Istanbul",
      flyingDressGuide: "Conseils pour Séance Photo Robe Volante",
      pricesGuide: "Voir Tous les Forfaits Photo à Istanbul",
      exploreLocations: "Découvrir les 15 Meilleurs Lieux Photo à Istanbul",
      rooftopPackages: "Forfaits Séance Photo Rooftop à Istanbul",
      planningGuide: "Guide Photographe & Conseils à Istanbul",
      meetPhotographer: "Votre Photographe Local à Istanbul (Depuis 2011)",
    },
    es: {
      heading: "Planifica Tu Sesión de Fotos en Estambul: Lugares y Guías",
      suleymaniye: "Terraza Privada de Süleymaniye en Estambul",
      rooftopGuide: "Guía y Consejos de Fotografía en Estambul",
      flyingDressGuide: "Consejos para Sesión de Vestido Volador",
      pricesGuide: "Explorar Todos los Paquetes de Fotos en Estambul",
      exploreLocations: "Explorar los 15 Mejores Lugares para Fotos",
      rooftopPackages: "Paquetes de Sesión de Fotos en Azotea",
      planningGuide: "Blog de Fotografía y Consejos en Estambul",
      meetPhotographer: "Conoce a Tu Fotógrafo Local en Estambul (Desde 2011)",
    },
    ru: {
      heading: "Спланируйте фотосессию в Стамбуле: локации и советы",
      suleymaniye: "Частная терраса Сулеймание с видом на Босфор",
      rooftopGuide: "Гид по фотосессиям в Стамбуле",
      flyingDressGuide: "Советы по съёмке в летящем платье",
      pricesGuide: "Все пакеты фотосессий в Стамбуле",
      exploreLocations: "15 лучших локаций для фотосессий в Стамбуле",
      rooftopPackages: "Фотосессии на крыше в Стамбуле",
      planningGuide: "Блог и советы фотографа в Стамбуле",
      meetPhotographer: "Ваш фотограф в Стамбуле (с 2011 года)",
    },
    ar: {
      heading: "خطط لجلسة التصوير في إسطنبول: الأماكن والأدلة المحلية",
      suleymaniye: "موقع التراس الخاص في السليمانية",
      rooftopGuide: "دليل جلسات التصوير والنصائح في إسطنبول",
      flyingDressGuide: "نصائح التحضير لجلسة الفستان الطائر",
      pricesGuide: "استكشف جميع باقات التصوير في إسطنبول",
      exploreLocations: "استكشف أفضل 15 موقعاً للتصوير في إسطنبول",
      rooftopPackages: "باقات جلسات التصوير على أسطح إسطنبول",
      planningGuide: "مدونة التصوير وأدلة السفر في إسطنبول",
      meetPhotographer: "تعرف على مصورك المحلي في إسطنبول (منذ 2011)",
    },
    zh: {
      heading: "规划您的伊斯坦布尔旅拍：精选机位与当地攻略",
      suleymaniye: "苏莱曼尼耶私人天台取景地",
      rooftopGuide: "伊斯坦布尔摄影攻略与拍摄贴士",
      flyingDressGuide: "飞天裙天台拍摄准备指南",
      pricesGuide: "浏览全部伊斯坦布尔摄影套餐",
      exploreLocations: "探索伊斯坦布尔 15 大绝美旅拍地标",
      rooftopPackages: "伊斯坦布尔私人天台摄影套餐",
      planningGuide: "伊斯坦布尔旅拍指南与穿搭建议",
      meetPhotographer: "认识自2011年起的伊斯坦布尔本地摄影师",
    },
    ro: {
      heading: "Planifică Ședința Foto în Istanbul: Locații & Ghiduri",
      suleymaniye: "Terasă Privată Süleymaniye din Istanbul",
      rooftopGuide: "Ghid & Sfaturi pentru Ședințe Foto în Istanbul",
      flyingDressGuide: "Sfaturi pentru Ședința Foto Flying Dress",
      pricesGuide: "Vezi Toate Pachetele Foto din Istanbul",
      exploreLocations: "Descoperă 15 Locații de Top pentru Foto în Istanbul",
      rooftopPackages: "Pachete Ședință Foto pe Acoperiș în Istanbul",
      planningGuide: "Blog de Fotografie și Ghid Local Istanbul",
      meetPhotographer: "Fotograful Tău Local din Istanbul (Din 2011)",
    },
  };
  const copy = guideCopyByLocale[locale] || guideCopyByLocale.en;

  const contextualLinks = isRooftopPackage
    ? [
        {
          href: `/${locale}/${locationsSegment}/${suleymaniyeSeg}`,
          label: copy.suleymaniye,
        },
        {
          href:
            locale === "en"
              ? `/${locale}/${blogSegment}/istanbul-rooftop-photoshoot-guide`
              : `/${locale}/${blogSegment}`,
          label: copy.rooftopGuide,
        },
        {
          href:
            locale === "en"
              ? `/${locale}/${blogSegment}/istanbul-flying-dress-photoshoot`
              : `/${locale}/${blogSegment}`,
          label: copy.flyingDressGuide,
        },
        {
          href:
            locale === "en"
              ? `/${locale}/${blogSegment}/istanbul-photographer-prices-guide`
              : `/${locale}/${parentSegment}`,
          label: copy.pricesGuide,
        },
      ]
    : [
        {
          href: `/${locale}/${locationsSegment}`,
          label: copy.exploreLocations,
        },
        {
          href: `/${locale}/${parentSegment}/${rooftopPkgSeg}`,
          label: copy.rooftopPackages,
        },
        {
          href:
            locale === "en"
              ? `/${locale}/${blogSegment}/istanbul-photographer-prices-guide`
              : `/${locale}/${blogSegment}`,
          label: copy.planningGuide,
        },
        {
          href: `/${locale}/${aboutSegment}`,
          label: copy.meetPhotographer,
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
      <section className="py-8 sm:py-10 border-t border-border/40 bg-background">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-xl sm:text-2xl font-serif font-normal text-foreground tracking-tight mb-4">
            {copy.heading}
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
