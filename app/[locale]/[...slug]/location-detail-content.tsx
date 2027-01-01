import {
  ArrowRight,
  Camera,
  Clock,
  ExternalLink,
  MapPin,
  Sparkles,
} from "lucide-react";
import Image from "next/image";
import NextLink from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { BreadcrumbNav } from "@/components/breadcrumb-nav";
import { LocationCard } from "@/components/location-card";
import { PackagesSection } from "@/components/packages-section";
import { SchemaInjector } from "@/components/schema-injector";
import { TravelGuideLeadMagnet } from "@/components/travel-guide-lead-magnet";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Link } from "@/i18n/routing";
import { getLocationsData, locationsService } from "@/lib/locations-service";
import { getCachedPackageReviewStatsMap } from "@/lib/package-reviews-service";
import {
  getCachedActiveDiscounts,
  getCachedActivePackages,
} from "@/lib/public-cache";
import {
  buildFAQSchema,
  buildTouristAttractionSchema,
  generateSeoDescription,
  normalizeSchemaUrl,
} from "@/lib/seo-utils";
import { cn } from "@/lib/utils";

export async function LocationDetailPageContent({
  slug,
  parentSlug,
  locale,
}: {
  slug: string;
  parentSlug: string;
  locale: string;
}) {
  const [location, allLocations] = await Promise.all([
    locationsService.getLocationBySlug(slug),
    getLocationsData(),
  ]);

  if (!location) {
    notFound();
  }

  const t = await getTranslations({ locale, namespace: "locations" });
  const { getBaseUrl } = await import("@/lib/seo-utils");
  const baseUrl = getBaseUrl();

  const dynamicTitle = location.title?.[locale] || location.title?.en || slug;
  const dynamicDesc =
    location.description?.[locale] || location.description?.en || "";
  const dynamicBestTime =
    location.best_time?.[locale] || location.best_time?.en || "";
  const photographyTips =
    location.photography_tips?.[locale] || location.photography_tips?.en || [];

  const heroImage = location.cover_image
    ? location.cover_image.startsWith("http")
      ? location.cover_image
      : `${baseUrl}${location.cover_image}`
    : `${baseUrl}/images/locations/${slug}-hero.webp`;
  const galleryImages = location.gallery_images || [];

  const { pagesContentService } = await import("@/lib/pages-content-service");
  const { resolveEntityLocalizedSlug } = await import("@/lib/slug-generator");
  const [
    locationsPage,
    packagesPage,
    activePackages,
    activeDiscounts,
    packageReviewStatsMap,
  ] = await Promise.all([
    pagesContentService.getPageBySlug("locations"),
    pagesContentService.getPageBySlug("packages"),
    getCachedActivePackages(),
    getCachedActiveDiscounts(),
    getCachedPackageReviewStatsMap(),
  ]);
  const parentSegment =
    pagesContentService.getCorePageSegment(
      locationsPage || "locations",
      locale,
    ) || parentSlug;
  const packagesSegment =
    pagesContentService.getCorePageSegment(
      packagesPage || "packages",
      locale,
    ) || "packages";
  const canonicalLocationSegment = resolveEntityLocalizedSlug(location, locale);

  // Smart GetYourGuide-style Location -> Package relevance matching (Istanbul packages only)
  const locSignals = [
    location.slug,
    ...(location.tags || []),
    location.title?.en || "",
  ]
    .join(" ")
    .toLowerCase();

  const istanbulPackages = (activePackages || []).filter(
    (pkg) => !pkg.slug.toLowerCase().includes("cappadocia"),
  );

  const scoredPackages = istanbulPackages
    .map((pkg) => {
      const hay =
        `${pkg.slug} ${pkg.title?.en || ""} ${pkg.description?.en || ""}`.toLowerCase();
      let score = pkg.is_popular ? 1 : 0;

      if (
        locSignals.includes("rooftop") ||
        locSignals.includes("suleymaniye")
      ) {
        if (
          hay.includes("rooftop") ||
          hay.includes("flying-dress") ||
          hay.includes("flying dress")
        )
          score += 10;
      }
      if (
        locSignals.includes("ortakoy") ||
        locSignals.includes("bosphorus") ||
        locSignals.includes("arnavutkoy")
      ) {
        if (
          hay.includes("ortakoy") ||
          hay.includes("bosphorus") ||
          hay.includes("couple") ||
          hay.includes("family")
        )
          score += 8;
      }
      if (
        locSignals.includes("hagia") ||
        locSignals.includes("blue-mosque") ||
        locSignals.includes("sultanahmet") ||
        locSignals.includes("grand-bazaar") ||
        locSignals.includes("basilica")
      ) {
        if (
          hay.includes("hagia") ||
          hay.includes("sultanahmet") ||
          hay.includes("old-town") ||
          hay.includes("solo")
        )
          score += 8;
      }
      if (
        locSignals.includes("karakoy") ||
        locSignals.includes("istiklal") ||
        locSignals.includes("galata") ||
        locSignals.includes("balat")
      ) {
        if (
          hay.includes("fashion") ||
          hay.includes("street") ||
          hay.includes("couple") ||
          hay.includes("solo")
        )
          score += 8;
      }
      if (locSignals.includes("family") || locSignals.includes("kuzguncuk")) {
        if (hay.includes("family")) score += 10;
      }
      if (
        locSignals.includes("proposal") ||
        locSignals.includes("engagement") ||
        locSignals.includes("dolmabahce")
      ) {
        if (hay.includes("proposal") || hay.includes("couple")) score += 8;
      }

      return { pkg, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map(({ pkg }) => ({
      ...pkg,
      title: {
        en: pkg.title?.en || pkg.slug,
        ...(pkg.title?.[locale] ? { [locale]: pkg.title[locale] } : {}),
      },
      description: { en: "" },
      duration: {
        en: pkg.duration?.en || "",
        ...(pkg.duration?.[locale] ? { [locale]: pkg.duration[locale] } : {}),
      },
      features: {
        en: pkg.features?.en || [],
        ...(pkg.features?.[locale] ? { [locale]: pkg.features[locale] } : {}),
      },
      gallery_images: [] as string[],
    }));

  const galleryPhotoSuffixByLocale: Record<string, string> = {
    en: "Istanbul photoshoot portfolio — photo",
    de: "Istanbul Fotoshooting-Portfolio — Foto",
    fr: "Portfolio séance photo à Istanbul — photo",
    es: "Portafolio sesión de fotos en Estambul — foto",
    ru: "Портфолио фотосессии в Стамбуле — фото",
    ro: "Portofoliu ședință foto Istanbul — foto",
  };
  const galleryPhotoSuffix =
    galleryPhotoSuffixByLocale[locale] || galleryPhotoSuffixByLocale.en;

  const heroAltSuffixByLocale: Record<string, string> = {
    en: "Istanbul photoshoot location",
    de: "Fotoshooting-Ort in Istanbul",
    fr: "Lieu de séance photo à Istanbul",
    es: "Lugar de sesión de fotos en Estambul",
    ru: "Локация для фотосессии в Стамбуле",
    ro: "Locație ședință foto în Istanbul",
  };
  const heroAltSuffix =
    heroAltSuffixByLocale[locale] || heroAltSuffixByLocale.en;

  const touristAttractionSchema = buildTouristAttractionSchema({
    name: dynamicTitle,
    slug: location.slug,
    description: generateSeoDescription(dynamicDesc, 155, locale),
    image: heroImage,
    lat: location.coordinates?.lat,
    lng: location.coordinates?.lng,
    inLanguage: locale,
    url: normalizeSchemaUrl(
      `${baseUrl}/${locale}/${parentSegment}/${canonicalLocationSegment}`,
    ),
  });

  const heroLead =
    generateSeoDescription(dynamicDesc, 160, locale) || dynamicDesc;

  const isRooftopLocation =
    locSignals.includes("rooftop") || locSignals.includes("suleymaniye");
  const isMosqueOrOldTown =
    locSignals.includes("hagia") ||
    locSignals.includes("blue-mosque") ||
    locSignals.includes("sultanahmet");
  const isCistern = locSignals.includes("cistern");
  const isPalace = locSignals.includes("dolmabahce");
  const isBosphorusWaterfront =
    locSignals.includes("ortakoy") ||
    locSignals.includes("bosphorus") ||
    locSignals.includes("arnavutkoy");
  const isAsianSide = locSignals.includes("kuzguncuk");
  const isBazaar = locSignals.includes("bazaar");
  const isGalataOrStreet =
    locSignals.includes("galata") ||
    locSignals.includes("karakoy") ||
    locSignals.includes("istiklal");

  const locationSpecificFaqsEn: Array<{ question: string; answer: string }> =
    isRooftopLocation
      ? [
          {
            question: `Do we need to pay an extra terrace entrance fee at ${dynamicTitle}?`,
            answer:
              "No. When you book our Süleymaniye rooftop or flying dress packages, private terrace entry and changing room access are already built into your transparent EUR rate—no cash door fees or cafe queues.",
          },
          {
            question: `Are flying dresses and skyline props available at ${dynamicTitle}?`,
            answer:
              "Yes. Our private Süleymaniye rooftop setup includes optional convertible flying dresses, Turkish carpets, lanterns, and seagull feeding moments overlooking the Golden Horn and Bosphorus.",
          },
        ]
      : isMosqueOrOldTown
        ? [
            {
              question: `Do we need entrance tickets or headscarves for a ${dynamicTitle} photoshoot?`,
              answer: `Our ${dynamicTitle} sessions capture the monumental exterior gardens, fountains, and arched stone walkways, which are open public spaces with no ticket required. Bring a light scarf only if you wish to enter a mosque interior afterward.`,
            },
            {
              question: `How do you avoid tour bus crowds at ${dynamicTitle}?`,
              answer: `Tour groups arrive in Sultanahmet around 09:30. Starting at ${dynamicBestTime || "sunrise (06:30–08:30)"} gives clean symmetrical perspectives and warm golden light with virtually empty pathways.`,
            },
          ]
        : isCistern
          ? [
              {
                question: `Is flash photography allowed inside ${dynamicTitle}?`,
                answer:
                  "No—flash and tripods are prohibited inside the Basilica Cistern to preserve its 6th-century stonework. We shoot exclusively with fast full-frame prime lenses (f/1.4–f/1.8) right at the 09:00 opening for crisp, moody reflections.",
              },
              {
                question: `Are museum entry tickets included for ${dynamicTitle}?`,
                answer:
                  "Basilica Cistern admission tickets are purchased separately at the museum gate or online. It is one of Istanbul's strongest rainy-day and midday indoor backdrops.",
              },
            ]
          : isPalace
            ? [
                {
                  question: `Can we shoot at ${dynamicTitle} on Mondays?`,
                  answer:
                    "Dolmabahçe Palace grounds are closed on Mondays, so Tuesday through Sunday before 09:00 is ideal for clean, unobstructed white marble baroque framing at the Imperial Gate and Clock Tower.",
                },
                {
                  question: `What attire suits the baroque gates at ${dynamicTitle}?`,
                  answer:
                    "Tailored formalwear, black, emerald, or champagne evening gowns contrast strikingly with Dolmabahçe's carved white marble—making it a favorite for engagement and pre-wedding portraits.",
                },
              ]
            : isAsianSide
              ? [
                  {
                    question: `How do we reach ${dynamicTitle} from the European side?`,
                    answer:
                      "Take a scenic 15-minute public ferry from Karaköy or Beşiktaş to Üsküdar, followed by a 5-minute coastal taxi or walk. The flat, leafy streets around İcadiye Caddesi are ideal for families with strollers.",
                  },
                  {
                    question: `Why choose ${dynamicTitle} over Balat for colorful wooden houses?`,
                    answer:
                      "Kuzguncuk is flat, significantly quieter, and lined with shade trees and neighborhood bakeries, whereas Balat features steeper cobblestone hills and heavier midday foot traffic.",
                  },
                ]
              : isBazaar
                ? [
                    {
                      question: `Is ${dynamicTitle} open on Sundays and suitable for rainy days?`,
                      answer:
                        "The covered Grand Bazaar alleys are closed on Sundays and religious holidays, so Monday–Saturday morning (09:00–10:30) is best. Its vaulted stone ceilings make it a top sheltered option when it rains in Istanbul.",
                    },
                    {
                      question: `How do you shoot candidly inside ${dynamicTitle} without disturbing shops?`,
                      answer:
                        "We follow historic hans, lantern courtyards, and quiet stone arches before peak midday crowds, respecting shopkeepers while capturing authentic Ottoman textures.",
                    },
                  ]
                : isBosphorusWaterfront
                  ? [
                      {
                        question: `Which direction does the light hit at ${dynamicTitle}?`,
                        answer: `Morning sunrise illuminates the Bosphorus shoreline and mosque stonework directly with soft golden tones, while late afternoon creates dramatic backlit silhouettes across the water. We typically recommend ${dynamicBestTime || "early morning or golden hour"}.`,
                      },
                      {
                        question: `Can we combine ${dynamicTitle} with Old Town in one session?`,
                        answer: `Yes—our 1.5-hour 2-location Istanbul couple package pairs Sultanahmet sunrise architecture with ${dynamicTitle}'s iconic Bosphorus waterfront in one seamless route.`,
                      },
                    ]
                  : isGalataOrStreet
                    ? [
                        {
                          question: `How do we frame ${dynamicTitle} without heavy street crowds?`,
                          answer: `Arriving around ${dynamicBestTime || "07:30–09:30"} lets us use side cobblestone angles, European arcades, and vintage tram tracks before midday shoppers fill Beyoğlu and Karaköy.`,
                        },
                        {
                          question: `Can we walk between Galata Tower, Karaköy, and İstiklal in one shoot?`,
                          answer:
                            "Yes—all three neighborhoods sit within a 10-to-15-minute downhill walk, making them ideal for our 1.5-hour street-style fashion and couple photography routes.",
                        },
                      ]
                    : [
                        {
                          question: `When is the best light and lowest crowd window at ${dynamicTitle}?`,
                          answer: `We recommend ${dynamicBestTime || "early morning"} at ${dynamicTitle} for warm, even light across the colorful streets and uncluttered café corners before afternoon tour groups arrive.`,
                        },
                        {
                          question: `What should we wear for portraits at ${dynamicTitle}?`,
                          answer: `Solid neutral, denim, or earth-tone outfits balance ${dynamicTitle}'s vivid facades cleanly, and comfortable walking shoes help on the historic cobblestone hills.`,
                        },
                      ];

  const locDetailCopyByLocale: Record<
    string,
    {
      factsTitle: string;
      colDetail: string;
      colInfo: string;
      rowBestTime: string;
      rowSetting: string;
      rowCoords: string;
      rowAccess: string;
      accessVal: string;
      faqTitle: string;
      faqs: Array<{ question: string; answer: string }>;
    }
  > = {
    en: {
      factsTitle: `Quick Facts: ${dynamicTitle}`,
      colDetail: "Detail",
      colInfo: "Information",
      rowBestTime: "Best Time to Visit",
      rowSetting: "Photo Styles",
      rowCoords: "Map Coordinates",
      rowAccess: "Session Guidance",
      accessVal: "Private route & posing by local Istanbul photographer",
      faqTitle: `Frequently Asked Questions About ${dynamicTitle}`,
      faqs: [
        ...locationSpecificFaqsEn,
        {
          question: `How much time should we spend shooting at ${dynamicTitle}?`,
          answer: `Plan 30 to 45 minutes at ${dynamicTitle} for varied perspectives, or combine it with a neighboring district in a 1.5-hour route.${
            photographyTips.length > 0
              ? ` Key highlights we cover include ${photographyTips
                  .slice(0, 3)
                  .map((tip) =>
                    tip
                      .split(":")[0]
                      .replace(/[.!?]+$/, "")
                      .trim(),
                  )
                  .filter(Boolean)
                  .join(", ")}.`
              : ""
          }`,
        },
        {
          question: `How quickly do we get our edited photos from ${dynamicTitle}?`,
          answer: `Every booking at ${dynamicTitle} includes hand color-graded, full-resolution files delivered via a private online gallery within 48 hours—with €0 upfront deposit required to reserve.`,
        },
      ],
    },
    de: {
      factsTitle: `Kurzübersicht: ${dynamicTitle}`,
      colDetail: "Detail",
      colInfo: "Information",
      rowBestTime: "Beste Uhrzeit",
      rowSetting: "Fotostile",
      rowCoords: "Koordinaten",
      rowAccess: "Begleitung",
      accessVal: "Route & Posing durch lokalen Fotografen",
      faqTitle: `Häufige Fragen zu ${dynamicTitle}`,
      faqs: [
        {
          question: `Wann ist die beste Zeit für ein Shooting bei ${dynamicTitle}?`,
          answer: `${dynamicBestTime || "Sonnenaufgang oder Golden Hour"} bietet das weichste Licht und die wenigsten Besucher.`,
        },
        {
          question: `Wie schnell erhalte ich meine fertigen Fotos?`,
          answer: `Ihre hochauflösende Online-Galerie wird innerhalb von 48 Stunden geliefert.`,
        },
      ],
    },
    fr: {
      factsTitle: `Infos pratiques : ${dynamicTitle}`,
      colDetail: "Détail",
      colInfo: "Information",
      rowBestTime: "Meilleur horaire",
      rowSetting: "Styles photo",
      rowCoords: "Coordonnées",
      rowAccess: "Accompagnement",
      accessVal: "Itinéraire & poses par un photographe local",
      faqTitle: `Questions fréquentes sur ${dynamicTitle}`,
      faqs: [
        {
          question: `Quel est le meilleur moment pour ${dynamicTitle} ?`,
          answer: `${dynamicBestTime || "Le lever du soleil ou l'heure dorée"} offre la lumière la plus douce et le moins de foule.`,
        },
        {
          question: "Quel est le délai de livraison des photos ?",
          answer:
            "Votre galerie privée haute résolution est livrée sous 48 heures.",
        },
      ],
    },
    es: {
      factsTitle: `Datos rápidos: ${dynamicTitle}`,
      colDetail: "Detalle",
      colInfo: "Información",
      rowBestTime: "Mejor horario",
      rowSetting: "Estilos de foto",
      rowCoords: "Coordenadas",
      rowAccess: "Guía incluida",
      accessVal: "Ruta y poses con fotógrafo local",
      faqTitle: `Preguntas frecuentes sobre ${dynamicTitle}`,
      faqs: [
        {
          question: `¿Cuál es la mejor hora para fotos en ${dynamicTitle}?`,
          answer: `${dynamicBestTime || "El amanecer o la hora dorada"} ofrece la luz más suave y menos visitantes.`,
        },
        {
          question: "¿Cuándo recibimos las fotos editadas?",
          answer:
            "Tu galería privada en alta resolución se entrega en 48 horas.",
        },
      ],
    },
    ru: {
      factsTitle: `Коротко о локации: ${dynamicTitle}`,
      colDetail: "Параметр",
      colInfo: "Значение",
      rowBestTime: "Лучшее время",
      rowSetting: "Стиль съёмки",
      rowCoords: "Координаты",
      rowAccess: "Сопровождение",
      accessVal: "Маршрут и позирование с местным фотографом",
      faqTitle: `Частые вопросы о ${dynamicTitle}`,
      faqs: [
        {
          question: `Когда лучше снимать в ${dynamicTitle}?`,
          answer: `${dynamicBestTime || "Рассвет или золотой час"} дают самый мягкий свет и минимум туристов.`,
        },
        {
          question: "Как быстро будут готовы фото?",
          answer: "Обработанная галерея передаётся в течение 48 часов.",
        },
      ],
    },
    ro: {
      factsTitle: `Informații utile: ${dynamicTitle}`,
      colDetail: "Detaliu",
      colInfo: "Informație",
      rowBestTime: "Cel mai bun interval",
      rowSetting: "Stiluri foto",
      rowCoords: "Coordonate",
      rowAccess: "Asistență",
      accessVal: "Rută și pozare cu fotograf local",
      faqTitle: `Întrebări frecvente despre ${dynamicTitle}`,
      faqs: [
        {
          question: `Când este cel mai bun moment pentru ${dynamicTitle}?`,
          answer: `${dynamicBestTime || "Răsăritul sau ora de aur"} oferă cea mai plăcută lumină și puțini vizitatori.`,
        },
        {
          question: "În cât timp primim fotografiile editate?",
          answer:
            "Galeria privată de înaltă rezoluție este livrată în 48 de ore.",
        },
      ],
    },
  };

  const locDetailCopy =
    locDetailCopyByLocale[locale] || locDetailCopyByLocale.en;
  const faqSchema = buildFAQSchema(locDetailCopy.faqs);

  return (
    <div className="min-h-[100dvh]">
      <SchemaInjector schema={touristAttractionSchema} />
      {faqSchema && <SchemaInjector schema={faqSchema} />}

      <BreadcrumbNav
        customLastLabel={dynamicTitle}
        customParentLabel={
          locationsPage?.content?.nav_title?.[locale] || undefined
        }
        customParentHref={`/${locale}/${parentSegment}`}
        baseUrl={baseUrl}
      />

      {/* Hero Section - Enhanced */}
      <section className="relative">
        <div className="relative h-[50vh] sm:h-[55vh] lg:h-[65vh] overflow-hidden">
          <Image
            src={heroImage}
            alt={`${dynamicTitle} — ${heroAltSuffix}`}
            fill
            preload
            fetchPriority="high"
            className="object-cover object-center"
            sizes="100vw"
          />
          {/* Gradient Overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-black/10" />

          {/* Hero Content - Bottom */}
          <div className="absolute bottom-0 left-0 right-0 pb-6 sm:pb-8 lg:pb-12">
            <div className="container mx-auto px-4 sm:px-6 lg:px-8">
              <h1 className="text-3xl sm:text-4xl lg:text-5xl xl:text-6xl font-serif font-normal text-white mb-3 sm:mb-4 drop-shadow-lg tracking-tight leading-[1.12] text-balance">
                {dynamicTitle}
              </h1>
              <p className="text-base sm:text-lg lg:text-xl text-white/90 font-light leading-relaxed max-w-3xl drop-shadow-md">
                {heroLead}
              </p>

              {/* Quick Info Bar */}
              <div className="flex flex-wrap items-center gap-3 sm:gap-6 mt-4 sm:mt-6">
                <div className="flex items-center gap-2 text-white/80 text-sm sm:text-base">
                  <MapPin className="w-4 h-4" />
                  <span>
                    {location.coordinates
                      ? `${location.coordinates.lat.toFixed(4)}, ${location.coordinates.lng.toFixed(4)}`
                      : t("locationInfo")}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-white/80 text-sm sm:text-base">
                  <Camera className="w-4 h-4" />
                  <span>
                    {photographyTips.length} {t("photographyTips")}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Content Section */}
      <section className="py-8 sm:py-12 lg:py-16">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-3 gap-6 lg:gap-10">
            {/* Main Content - Left/Center */}
            <div className="lg:col-span-2 space-y-8 sm:space-y-10">
              {/* About Section */}
              <div className="space-y-4">
                <h2 className="text-2xl sm:text-3xl font-serif font-normal text-foreground tracking-tight flex items-center gap-2">
                  <span className="w-1 h-6 sm:h-7 bg-primary rounded-full" />
                  {t("aboutLocation")}
                </h2>
                <p className="text-muted-foreground font-light text-base sm:text-lg leading-relaxed whitespace-pre-line">
                  {dynamicDesc}
                </p>
              </div>

              {/* Photography Tips Section */}
              <div className="space-y-4">
                <h2 className="text-2xl sm:text-3xl font-serif font-normal text-foreground tracking-tight flex items-center gap-2">
                  <span className="w-1 h-6 sm:h-7 bg-primary rounded-full" />
                  {t("photographyTips")}
                </h2>
                <div className="grid sm:grid-cols-2 gap-3 sm:gap-4">
                  {photographyTips.map((tip, _index) => (
                    <Card
                      key={tip}
                      className="group hover:shadow-lg hover:border-primary/20 transition-[box-shadow,border-color] duration-200 py-0 gap-0"
                    >
                      <CardContent className="p-4 sm:p-5 flex items-start gap-3 sm:gap-4">
                        <div className="flex-shrink-0 w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                          <Camera className="w-4 h-4 sm:w-5 sm:h-5 text-primary" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed pt-1 sm:pt-2">
                            {tip}
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>

              {/* Gallery Section */}
              {galleryImages.length > 0 && (
                <div className="space-y-4">
                  <h2 className="text-2xl sm:text-3xl font-serif font-normal text-foreground tracking-tight flex items-center gap-2">
                    <span className="w-1 h-6 sm:h-7 bg-primary rounded-full" />
                    {t("gallery")}
                  </h2>
                  <div className="grid grid-cols-2 gap-3 sm:gap-4">
                    {galleryImages.map((img, index) => (
                      <div
                        key={img}
                        className="relative aspect-[4/3] rounded-xl overflow-hidden group cursor-pointer shadow-md hover:shadow-xl transition-shadow"
                      >
                        <Image
                          src={img}
                          alt={`${dynamicTitle} ${galleryPhotoSuffix} ${index + 1}`}
                          fill
                          className="object-cover motion-safe:group-hover:scale-[1.04] transition-transform duration-300 ease-out"
                          sizes="(max-width: 768px) 50vw, 33vw"
                        />
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors duration-300" />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Nearby Locations via tag match */}
              {location.nearby_locations &&
                location.nearby_locations.length > 0 && (
                  <div className="space-y-6 pt-4 border-t">
                    <h2 className="text-xl sm:text-2xl lg:text-3xl font-bold flex items-center gap-2">
                      <span className="w-1 h-6 sm:h-8 bg-primary rounded-full" />
                      {t("nearbyLocations", { default: "Nearby Locations" })}
                    </h2>
                    <div className="grid sm:grid-cols-2 gap-4">
                      {allLocations
                        .filter(
                          (l) =>
                            location.nearby_locations.includes(l.slug) &&
                            l.id !== location.id,
                        )
                        .slice(0, 4)
                        .map((nearbyLoc, idx) => (
                          <div
                            key={nearbyLoc.slug}
                            className="pointer-events-auto h-[250px] sm:h-[300px]"
                          >
                            <LocationCard
                              location={{
                                ...nearbyLoc,
                                title: {
                                  en: nearbyLoc.title?.en || nearbyLoc.slug,
                                  ...(nearbyLoc.title?.[locale]
                                    ? { [locale]: nearbyLoc.title[locale] }
                                    : {}),
                                },
                                description: {
                                  en:
                                    generateSeoDescription(
                                      nearbyLoc.description?.en,
                                      150,
                                      "en",
                                    ) || "",
                                  ...(nearbyLoc.description?.[locale]
                                    ? {
                                        [locale]:
                                          generateSeoDescription(
                                            nearbyLoc.description[locale],
                                            150,
                                            locale,
                                          ) || "",
                                      }
                                    : {}),
                                },
                                best_time: {
                                  en: nearbyLoc.best_time?.en || "",
                                  ...(nearbyLoc.best_time?.[locale]
                                    ? { [locale]: nearbyLoc.best_time[locale] }
                                    : {}),
                                },
                                gallery_images: [],
                                photography_tips: {},
                                nearby_locations: [],
                              }}
                              index={idx}
                              parentSlug={parentSegment}
                              priority={false}
                            />
                          </div>
                        ))}
                    </div>
                  </div>
                )}
            </div>

            {/* Sidebar - Right */}
            <div className="space-y-4 sm:space-y-5 lg:sticky lg:top-24 lg:self-start">
              {/* Best Time Card */}
              <Card className="overflow-hidden py-0 gap-0 border-primary/20">
                <CardContent className="p-4 sm:p-5">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                      <Clock className="w-5 h-5 text-primary" />
                    </div>
                    <h3 className="font-bold text-base sm:text-lg">
                      {t("bestTimeToVisit")}
                    </h3>
                  </div>
                  <div className="space-y-2">
                    <Badge className="bg-primary/10 text-primary hover:bg-primary/20 text-sm">
                      {dynamicBestTime}
                    </Badge>
                  </div>
                </CardContent>
              </Card>

              {/* Location Info Card */}
              <Card className="overflow-hidden py-0 gap-0">
                <CardContent className="p-4 sm:p-5">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                      <MapPin className="w-5 h-5 text-primary" />
                    </div>
                    <h3 className="font-bold text-base sm:text-lg">
                      {t("locationInfo")}
                    </h3>
                  </div>
                  <p className="text-sm text-muted-foreground mb-4 leading-relaxed">
                    {dynamicTitle}
                  </p>
                  <a
                    href={`https://www.google.com/maps?q=${location.coordinates?.lat || 41.0082},${location.coordinates?.lng || 28.9784}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-primary hover:text-primary/80 text-sm font-medium transition-colors"
                  >
                    {t("viewOnMap")}
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </CardContent>
              </Card>

              {/* CTA Card - Book Photoshoot */}
              <Card className="overflow-hidden bg-primary text-primary-foreground border-0 shadow-xl py-0 gap-0">
                <CardContent className="p-5 sm:p-6 text-center">
                  <div className="w-12 h-12 rounded-full bg-primary-foreground/20 flex items-center justify-center mx-auto mb-4">
                    <Sparkles className="w-6 h-6 text-primary-foreground" />
                  </div>
                  <h3 className="font-bold text-lg sm:text-xl mb-2 text-primary-foreground">
                    {t("bookPhotoshoot")}
                  </h3>
                  <p className="text-primary-foreground/80 text-sm mb-5 leading-relaxed">
                    {t("bookPhotoshootDescription")}
                  </p>
                  <Link
                    // biome-ignore lint/suspicious/noExplicitAny: Type mismatch
                    href={`/${packagesSegment}` as any}
                    className={cn(
                      buttonVariants({ variant: "secondary" }),
                      "w-full font-semibold shadow-lg hover:shadow-xl transition-[background-color,box-shadow]",
                    )}
                  >
                    {t("viewPackages")}
                  </Link>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* Structured Quick Facts + SSR FAQ Section (matches FAQPage JSON-LD) */}
      <section className="py-14 sm:py-16 border-t border-border/50 bg-muted/15">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-5xl space-y-10">
          <div>
            <h2 className="text-xl sm:text-2xl font-serif font-normal tracking-tight mb-4">
              {locDetailCopy.factsTitle}
            </h2>
            <div className="overflow-x-auto rounded-2xl border border-border/50 bg-background/70 shadow-sm">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border/50 bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium">
                      {locDetailCopy.colDetail}
                    </th>
                    <th className="px-4 py-3 font-medium">
                      {locDetailCopy.colInfo}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40">
                  <tr>
                    <td className="px-4 py-3 font-medium text-foreground">
                      {locDetailCopy.rowBestTime}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {dynamicBestTime || "Sunrise / Golden Hour"}
                    </td>
                  </tr>
                  {location.tags && location.tags.length > 0 && (
                    <tr>
                      <td className="px-4 py-3 font-medium text-foreground">
                        {locDetailCopy.rowSetting}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {location.tags.join(", ")}
                      </td>
                    </tr>
                  )}
                  <tr>
                    <td className="px-4 py-3 font-medium text-foreground">
                      {locDetailCopy.rowAccess}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {locDetailCopy.accessVal}
                    </td>
                  </tr>
                  {location.coordinates?.lat && location.coordinates?.lng && (
                    <tr>
                      <td className="px-4 py-3 font-medium text-foreground">
                        {locDetailCopy.rowCoords}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                        {location.coordinates.lat}, {location.coordinates.lng}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <h2 className="text-xl sm:text-2xl font-serif font-normal tracking-tight mb-5">
              {locDetailCopy.faqTitle}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
              {locDetailCopy.faqs.map((faq) => (
                <div
                  key={faq.question}
                  className="rounded-2xl border border-border/50 bg-background/70 p-5 shadow-sm"
                >
                  <h3 className="text-base sm:text-lg font-serif font-normal text-foreground leading-snug mb-2">
                    {faq.question}
                  </h3>
                  <p className="text-sm text-muted-foreground font-light leading-relaxed">
                    {faq.answer}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Recommended Packages at This Location (GetYourGuide-style Horizontal Cross-Linking) */}
      {scoredPackages.length > 0 && (
        <div className="border-t border-border/30 bg-muted/10 section-contain-auto">
          <PackagesSection
            dbPackages={scoredPackages}
            activeDiscounts={activeDiscounts}
            packageRatings={packageReviewStatsMap}
            parentSlug={packagesSegment}
            header={
              <div className="text-left mb-6 sm:mb-8 space-y-2">
                <h2 className="text-2xl sm:text-3xl md:text-4xl font-serif font-normal tracking-tight leading-tight">
                  {t("packagesAtLocation", { location: dynamicTitle })}
                </h2>
                <p className="text-sm sm:text-base lg:text-lg text-muted-foreground font-light leading-relaxed max-w-3xl">
                  {t("packagesAtLocationSubtitle", { location: dynamicTitle })}
                </p>
                <NextLink
                  href={`/${locale}`}
                  className="group inline-flex items-center gap-1.5 pt-1 text-sm font-medium text-primary hover:underline underline-offset-4 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <span>
                    {(
                      {
                        en: "Book your Istanbul photoshoot with a local Istanbul photographer",
                        de: "Istanbul Fotoshooting mit lokalem Fotograf in Istanbul buchen",
                        fr: "Réservez votre séance photo avec un photographe à Istanbul",
                        es: "Reserva tu sesión de fotos con un fotógrafo en Estambul",
                        ru: "Забронируйте фотосессию — локальный фотограф в Стамбуле",
                        ro: "Rezervă o ședință foto cu un fotograf în Istanbul",
                      } as Record<string, string>
                    )[locale] ||
                      "Book your Istanbul photoshoot with a local Istanbul photographer"}
                  </span>
                  <ArrowRight
                    aria-hidden="true"
                    className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none rtl:rotate-180"
                  />
                </NextLink>
              </div>
            }
          />
        </div>
      )}

      {/* Istanbul Travel-Date Lead Magnet (System 1) */}
      <section className="py-12 sm:py-16 border-t border-border/30 section-contain-auto">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-5xl">
          <TravelGuideLeadMagnet contextSlug={`location:${slug}`} />
        </div>
      </section>
    </div>
  );
}
