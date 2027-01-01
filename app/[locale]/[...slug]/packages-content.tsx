import { ArrowRight, ExternalLink } from "lucide-react";
import dynamic from "next/dynamic";
import NextLink from "next/link";
import { getTranslations } from "next-intl/server";
import { BreadcrumbNav } from "@/components/breadcrumb-nav";
import { PageHeroSection } from "@/components/page-hero-section";
import { SeoEditorialSection } from "@/components/seo-editorial-section";

const PackagesSection = dynamic(() =>
  import("@/components/packages-section").then((mod) => mod.PackagesSection),
);

import { SchemaInjector } from "@/components/schema-injector";
import { extractPhotosCount } from "@/lib/features-parser";
import { getCachedPackageReviewStatsMap } from "@/lib/package-reviews-service";
import { pagesContentService } from "@/lib/pages-content-service";
import { calculateDiscountedPrice } from "@/lib/pricing";
import {
  getCachedActiveDiscounts,
  getCachedActivePackages,
} from "@/lib/public-cache";
import {
  buildCollectionPageSchema,
  buildFAQSchema,
  enrichSeoDescription,
  GOOGLE_BUSINESS_PROFILE_URL,
  generateSeoDescription,
  getBaseUrl,
  normalizeSchemaUrl,
} from "@/lib/seo-utils";
import { settingsService } from "@/lib/settings-service";
import { resolveEntityLocalizedSlug } from "@/lib/slug-generator";
export async function PackagesPageContent({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug: parentSlug } = await params;

  const [
    dbPage,
    packageReviewStatsMap,
    dbPackages,
    activeDiscounts,
    settings,
    dynamicNavData,
    tHub,
  ] = await Promise.all([
    pagesContentService.getPageBySlug("packages"),
    getCachedPackageReviewStatsMap(),
    getCachedActivePackages(),
    getCachedActiveDiscounts(),
    settingsService.getSettings(),
    pagesContentService.getDynamicCoreNavData(locale),
    getTranslations({ locale, namespace: "seo_hub" }),
  ]);
  const parentSegment =
    pagesContentService.getCorePageSegment(dbPage || "packages", locale) ||
    parentSlug;
  const dynamicTitle = dbPage?.title?.[locale] || dbPage?.title?.en || "";
  const dynamicSubtitle =
    dbPage?.subtitle?.[locale] || dbPage?.subtitle?.en || "";
  const baseUrl = getBaseUrl(settings.app_base_url);

  const collectionSchema = buildCollectionPageSchema({
    name: dynamicTitle,
    description: enrichSeoDescription(dynamicSubtitle, "packages", locale),
    url: normalizeSchemaUrl(`${baseUrl}/${locale}/${parentSegment}`),
    inLanguage: locale,
    items: dbPackages.map((pkg) => {
      const pkgSeg = resolveEntityLocalizedSlug(pkg, locale);
      return {
        name: pkg.title?.[locale] || pkg.title?.en || pkg.slug,
        description:
          pkg.description?.[locale] || pkg.description?.en
            ? generateSeoDescription(
                pkg.description?.[locale] || pkg.description?.en || "",
              )
            : undefined,
        url: normalizeSchemaUrl(
          `${baseUrl}/${locale}/${parentSegment}/${pkgSeg}`,
        ),
        image: pkg.cover_image || pkg.gallery_images?.[0],
      };
    }),
  });

  // Compute live EUR price range from active Istanbul packages
  const istanbulPkgs = dbPackages.filter(
    (pkg) => !pkg.slug.toLowerCase().includes("cappadocia"),
  );
  const cappadociaPkgs = dbPackages.filter((pkg) =>
    pkg.slug.toLowerCase().includes("cappadocia"),
  );
  const livePrices = (istanbulPkgs.length > 0 ? istanbulPkgs : dbPackages)
    .map((pkg) => calculateDiscountedPrice(pkg.price, activeDiscounts).price)
    .filter((p) => !Number.isNaN(p) && p > 0);
  const minPrice = livePrices.length > 0 ? Math.min(...livePrices) : 120;
  const maxPrice = livePrices.length > 0 ? Math.max(...livePrices) : 350;

  const packageFaqCopyByLocale: Record<
    string,
    {
      heading: string;
      subtitle: string;
      trustLabel: string;
      faqs: Array<{ question: string; answer: string }>;
    }
  > = {
    en: {
      heading: "Frequently Asked Questions About Istanbul Photoshoot Packages",
      subtitle:
        "Quick answers on live pricing, deposits, dresses, locations, and photo delivery before you reserve.",
      trustLabel: "Verified Reviews & Booking Partners",
      faqs: [
        {
          question: "How much do Istanbul photoshoot packages cost in 2026?",
          answer: `Our Istanbul photoshoot packages currently start from €${minPrice} and go up to €${maxPrice}, depending on session length, locations, and add-ons. All live prices are displayed transparently in EUR with zero hidden fees.`,
        },
        {
          question: "Do I need to pay an upfront deposit to reserve a package?",
          answer:
            "No upfront deposit is required for standard bookings. You reserve your preferred date and time online, then pay directly in cash on the day of your photoshoot. However, optional seasonal offers are applied automatically to the listed rate.",
        },
        {
          question:
            "Are flying dresses included in rooftop photoshoot packages?",
          answer:
            "Yes, flying dress options are available for our private Süleymaniye rooftop sessions. Adjustable wrap designs fit a wide range of sizes comfortably. In addition, our team helps style and toss the dress during the shoot for dramatic motion.",
        },
        {
          question: "How fast will I receive my edited photos?",
          answer:
            "After your session, you receive a private online gallery to preview your frames and choose your favorites. Color-graded, high-resolution final photos are delivered within 48 hours so you can share them while still in Istanbul.",
        },
        {
          question:
            "Which package is best for couples, solo travelers, or families?",
          answer:
            "For solo travelers and short trips, a 1-location Sultanahmet or rooftop package works best. Couples and families usually prefer a 2-location route such as Hagia Sophia and Ortaköy. Meanwhile, surprise proposals benefit from a private reserved rooftop terrace.",
        },
        {
          question: "What happens if it rains on the day of my photoshoot?",
          answer:
            "We monitor the Istanbul forecast closely before every session. If heavy rain is expected, we reschedule your shoot to another open slot during your stay at no extra fee. Alternatively, clear umbrellas create cinematic cobblestone portraits.",
        },
      ],
    },
    de: {
      heading: "Häufige Fragen zu unseren Istanbul-Fotoshooting-Paketen",
      subtitle:
        "Antworten zu Preisen, Anzahlung, Kleidern, Locations und Lieferzeit vor Ihrer Buchung.",
      trustLabel: "Verifizierte Bewertungen & Partner",
      faqs: [
        {
          question: "Was kosten die Istanbul-Fotoshooting-Pakete 2026?",
          answer: `Unsere Pakete starten aktuell ab €${minPrice} bis €${maxPrice}, je nach Dauer und Locations. Alle Preise sind transparent in EUR ohne versteckte Gebühren angegeben.`,
        },
        {
          question: "Ist eine Anzahlung erforderlich?",
          answer:
            "Nein, für Standardbuchungen ist keine Vorauszahlung nötig. Sie reservieren online und bezahlen bequem bar am Tag des Shootings.",
        },
        {
          question: "Sind Flying-Dress-Kleider bei Rooftop-Paketen inklusive?",
          answer:
            "Ja, für unsere privaten Süleymaniye-Terrassen stehen verstellbare Flying-Dress-Kleider für verschiedene Größen bereit. Unser Team unterstützt Sie direkt beim Styling.",
        },
        {
          question: "Wie schnell erhalte ich die bearbeiteten Fotos?",
          answer:
            "Ihre farblich abgestimmten, hochauflösenden Bilder werden innerhalb von 48 Stunden in einer privaten Online-Galerie geliefert.",
        },
        {
          question: "Was passiert bei Regen am Tag des Shootings?",
          answer:
            "Bei starkem Regen verschieben wir das Shooting kostenlos auf einen anderen freien Termin während Ihres Aufenthalts.",
        },
      ],
    },
    fr: {
      heading: "Questions fréquentes sur nos forfaits séance photo à Istanbul",
      subtitle:
        "Tarifs, acompte, robes volantes, lieux et délais de livraison avant de réserver.",
      trustLabel: "Avis vérifiés & partenaires",
      faqs: [
        {
          question: "Combien coûtent les forfaits photo à Istanbul en 2026 ?",
          answer: `Nos forfaits débutent actuellement à €${minPrice} jusqu'à €${maxPrice}, selon la durée et le nombre de lieux. Tous les tarifs sont affichés en EUR sans frais cachés.`,
        },
        {
          question: "Faut-il verser un acompte à la réservation ?",
          answer:
            "Aucun acompte n'est demandé pour les réservations standard. Vous réservez en ligne et réglez en espèces le jour de la séance.",
        },
        {
          question: "Les robes volantes sont-elles incluses ?",
          answer:
            "Oui, des robes volantes ajustables sont disponibles pour nos terrasses privées de Süleymaniye, avec aide au style sur place.",
        },
        {
          question: "Quel est le délai de livraison des photos retouchées ?",
          answer:
            "Votre galerie privée haute résolution est livrée sous 48 heures afin de partager vos photos dès votre séjour.",
        },
        {
          question: "Que se passe-t-il en cas de pluie ?",
          answer:
            "En cas de forte pluie, nous reportons votre séance sans frais supplémentaires sur un autre créneau disponible pendant votre voyage.",
        },
      ],
    },
    es: {
      heading: "Preguntas frecuentes sobre paquetes de fotos en Estambul",
      subtitle:
        "Respuestas rápidas sobre precios, depósito, vestidos voladores, ubicaciones y entrega.",
      trustLabel: "Reseñas verificadas y socios",
      faqs: [
        {
          question:
            "¿Cuánto cuestan los paquetes de sesión de fotos en Estambul?",
          answer: `Nuestros paquetes van desde €${minPrice} hasta €${maxPrice}, según la duración y las ubicaciones. Todos los precios se muestran en EUR sin cargos ocultos.`,
        },
        {
          question: "¿Se requiere un depósito por adelantado?",
          answer:
            "No. Reservas tu fecha en línea y pagas en efectivo directamente el día de la sesión.",
        },
        {
          question: "¿Se incluyen los vestidos voladores en las terrazas?",
          answer:
            "Sí, disponemos de vestidos voladores ajustables para nuestras terrazas privadas de Süleymaniye, además de ayuda para colocarlos en cada toma.",
        },
        {
          question: "¿En cuánto tiempo recibiré mis fotos editadas?",
          answer:
            "Recibes tu galería privada en alta resolución y con corrección de color en un plazo de 48 horas.",
        },
        {
          question: "¿Qué pasa si llueve el día de la sesión?",
          answer:
            "Si se prevé lluvia intensa, reprogramamos tu sesión sin coste adicional durante tu estancia.",
        },
      ],
    },
    ru: {
      heading: "Частые вопросы о пакетах фотосессий в Стамбуле",
      subtitle:
        "Ответы о ценах, предоплате, летящих платьях, локациях и сроках передачи фото.",
      trustLabel: "Проверенные отзывы и партнёры",
      faqs: [
        {
          question: "Сколько стоят пакеты фотосессий в Стамбуле в 2026 году?",
          answer: `Цены начинаются от €${minPrice} и доходят до €${maxPrice} в зависимости от длительности и числа локаций. Все цены указаны в евро без скрытых доплат.`,
        },
        {
          question: "Нужно ли вносить предоплату?",
          answer:
            "Нет, для стандартного бронирования предоплата не требуется — вы бронируете дату онлайн и оплачиваете наличными в день съёмки.",
        },
        {
          question: "Входят ли летящие платья в съёмку на крыше?",
          answer:
            "Да, для частных террас Сулеймание доступны платья с регулируемой посадкой, а наша команда помогает с их укладкой во время съёмки.",
        },
        {
          question: "Как быстро я получу готовые фотографии?",
          answer:
            "Обработанная галерея в высоком разрешении будет готова в течение 48 часов.",
        },
        {
          question: "Что делать, если в день съёмки пойдёт дождь?",
          answer:
            "При сильном дожде мы бесплатно перенесём съёмку на другой свободный слот во время вашей поездки.",
        },
      ],
    },
    ro: {
      heading: "Întrebări frecvente despre pachetele foto din Istanbul",
      subtitle:
        "Răspunsuri rapide despre prețuri, avans, rochii zburătoare, locații și livrare.",
      trustLabel: "Recenzii verificate & parteneri",
      faqs: [
        {
          question: "Cât costă pachetele de ședințe foto în Istanbul?",
          answer: `Pachetele noastre pornesc de la €${minPrice} și ajung până la €${maxPrice}, în funcție de durată și locații. Toate prețurile sunt afișate transparent în EUR, fără taxe ascunse.`,
        },
        {
          question: "Este necesar un avans la rezervare?",
          answer:
            "Nu este necesar avans pentru rezervările standard. Rezervi online și plătești numerar în ziua ședinței foto.",
        },
        {
          question: "Sunt incluse rochiile flying dress pe acoperiș?",
          answer:
            "Da, pentru terasele private Süleymaniye punem la dispoziție rochii ajustabile și asistență la stilizare pe parcursul ședinței.",
        },
        {
          question: "În cât timp primesc fotografiile editate?",
          answer:
            "Galeria privată de înaltă rezoluție este livrată în maximum 48 de ore.",
        },
        {
          question: "Ce se întâmplă dacă plouă în ziua ședinței?",
          answer:
            "În caz de ploaie puternică, reprogramăm gratuit ședința într-un alt interval disponibil în timpul sejurului tău.",
        },
      ],
    },
  };

  const faqCopy = packageFaqCopyByLocale[locale] || packageFaqCopyByLocale.en;
  const faqSchema = buildFAQSchema(faqCopy.faqs);

  const tableCopyByLocale: Record<
    string,
    {
      heading: string;
      subtitle: string;
      colPackage: string;
      colDuration: string;
      colLocations: string;
      colPrice: string;
      perPerson: string;
      flatRate: string;
      markdownLabel: string;
    }
  > = {
    en: {
      heading: "Istanbul Photoshoot Packages Comparison (2026 EUR Rates)",
      subtitle:
        "Compare durations, locations, and all-inclusive EUR pricing side by side. €0 upfront deposit — pay in cash on shoot day.",
      colPackage: "Package",
      colDuration: "Duration",
      colLocations: "Locations",
      colPrice: "2026 Price (EUR)",
      perPerson: "/ person",
      flatRate: "/ session",
      markdownLabel: "Plain-text pricing (/pricing.md)",
    },
    de: {
      heading: "Vergleich der Istanbul-Fotoshooting-Pakete (Preise 2026)",
      subtitle:
        "Vergleichen Sie Dauer, Locations und transparente EUR-Preise direkt miteinander.",
      colPackage: "Paket",
      colDuration: "Dauer",
      colLocations: "Locations",
      colPrice: "Preis (EUR)",
      perPerson: "/ Person",
      flatRate: "/ Session",
      markdownLabel: "Preisliste (/pricing.md)",
    },
    fr: {
      heading: "Comparatif des forfaits séance photo à Istanbul (Tarifs 2026)",
      subtitle:
        "Comparez la durée, les lieux et les tarifs en EUR en un coup d'œil.",
      colPackage: "Forfait",
      colDuration: "Durée",
      colLocations: "Lieux",
      colPrice: "Tarif (EUR)",
      perPerson: "/ pers.",
      flatRate: "/ séance",
      markdownLabel: "Tarifs Markdown (/pricing.md)",
    },
    es: {
      heading: "Comparativa de paquetes de fotos en Estambul (Precios 2026)",
      subtitle: "Compara duración, ubicaciones y precios transparentes en EUR.",
      colPackage: "Paquete",
      colDuration: "Duración",
      colLocations: "Ubicaciones",
      colPrice: "Precio (EUR)",
      perPerson: "/ persona",
      flatRate: "/ sesión",
      markdownLabel: "Precios (/pricing.md)",
    },
    ru: {
      heading: "Сравнение пакетов фотосессий в Стамбуле (Цены 2026)",
      subtitle:
        "Сравните длительность, количество локаций и прозрачные цены в евро.",
      colPackage: "Пакет",
      colDuration: "Длительность",
      colLocations: "Локации",
      colPrice: "Цена (EUR)",
      perPerson: "/ чел.",
      flatRate: "/ съёмка",
      markdownLabel: "Прайс (/pricing.md)",
    },
    ro: {
      heading: "Comparație pachete ședințe foto Istanbul (Tarife 2026)",
      subtitle:
        "Compară durata, numărul de locații și prețurile transparente în EUR.",
      colPackage: "Pachet",
      colDuration: "Durată",
      colLocations: "Locații",
      colPrice: "Preț (EUR)",
      perPerson: "/ pers.",
      flatRate: "/ ședință",
      markdownLabel: "Lista de prețuri (/pricing.md)",
    },
  };
  const tableCopy = tableCopyByLocale[locale] || tableCopyByLocale.en;
  const colPhotosByLocale: Record<string, string> = {
    en: "Edited Photos",
    de: "Bearbeitete Fotos",
    fr: "Photos Retouchées",
    es: "Fotos Editadas",
    ru: "Фото в обработке",
    ro: "Foto Editate",
  };
  const colPhotosLabel = colPhotosByLocale[locale] || colPhotosByLocale.en;
  const comparisonRows = (
    istanbulPkgs.length > 0 ? istanbulPkgs : dbPackages
  ).map((pkg) => {
    const title = pkg.title?.[locale] || pkg.title?.en || pkg.slug;
    const pkgSlug = resolveEntityLocalizedSlug(pkg, locale);
    const discounted = calculateDiscountedPrice(pkg.price, activeDiscounts);
    const effectivePrice = discounted.isDiscounted
      ? Number(discounted.price.toFixed(0))
      : pkg.price;
    const featuresList = pkg.features?.[locale] || pkg.features?.en || [];
    const photosCount = extractPhotosCount(featuresList);
    return {
      id: pkg.id,
      title,
      href: `/${locale}/${parentSegment}/${pkgSlug}`,
      duration: pkg.duration?.[locale] || pkg.duration?.en || "1 Hour",
      locations: pkg.locations || 1,
      photos: photosCount,
      price: effectivePrice,
      isPerPerson: Boolean(pkg.is_per_person),
    };
  });

  const trustLinks = [
    {
      label: "GetYourGuide",
      href: "https://www.getyourguide.com/istanbul-portrait-s76671/",
    },
    {
      label: "Trustindex Reviews",
      href: "https://www.trustindex.io/reviews/istanbulportrait.com",
    },
    {
      label: "Google Reviews",
      href: GOOGLE_BUSINESS_PROFILE_URL,
    },
  ];

  // Slim packages to current locale + en fallback and keep Istanbul grid semantically pure
  const slimMapper = (pkg: (typeof dbPackages)[number]) => ({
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
  });

  const slimIstanbulPackages = (
    istanbulPkgs.length > 0 ? istanbulPkgs : dbPackages
  ).map(slimMapper);
  const slimCappadociaPackages = cappadociaPkgs.map(slimMapper);

  const destinationCopyByLocale: Record<
    string,
    { heading: string; subtitle: string }
  > = {
    en: {
      heading: "Beyond Istanbul: Cappadocia Sunrise Sessions",
      subtitle:
        "Extending your Turkey trip to Göreme? Reserve our dedicated Cappadocia sunrise balloon photoshoot.",
    },
    de: {
      heading: "Über Istanbul hinaus: Kappadokien-Sonnenaufgang",
      subtitle:
        "Planen Sie auch Kappadokien? Entdecken Sie unser Sonnenaufgangs-Fotoshooting mit Heißluftballons.",
    },
    fr: {
      heading: "Au-delà d'Istanbul : Séance Lever du Soleil en Cappadoce",
      subtitle:
        "Vous poursuivez votre voyage en Cappadoce ? Découvrez notre forfait lever du soleil avec montgolfières.",
    },
    es: {
      heading: "Más allá de Estambul: Amanecer en Capadocia",
      subtitle:
        "¿Viajas también a Capadocia? Reserva nuestra sesión de fotos al amanecer con globos aerostáticos.",
    },
    ru: {
      heading: "За пределами Стамбула: Рассвет в Каппадокии",
      subtitle:
        "Планируете поездку в Каппадокию? Забронируйте рассветную фотосессию с воздушными шарами.",
    },
    ro: {
      heading: "Dincolo de Istanbul: Ședință la Răsărit în Cappadocia",
      subtitle:
        "Continui călătoria spre Cappadocia? Descoperă pachetul nostru foto la răsărit cu baloane cu aer cald.",
    },
  };
  const destinationCopy =
    destinationCopyByLocale[locale] || destinationCopyByLocale.en;

  return (
    <div>
      <SchemaInjector schema={collectionSchema} />
      {faqSchema && <SchemaInjector schema={faqSchema} />}
      <BreadcrumbNav
        customLastLabel={dbPage?.content?.nav_title?.[locale] || undefined}
        baseUrl={baseUrl}
      />
      <PageHeroSection title={dynamicTitle} subtitle={dynamicSubtitle} />
      <div className="section-contain-auto">
        {/* Primary Istanbul Photoshoot Packages grid — 100% semantically focused on Istanbul */}
        <PackagesSection
          packageRatings={packageReviewStatsMap}
          dbPackages={slimIstanbulPackages}
          parentSlug={parentSegment}
          activeDiscounts={activeDiscounts}
          cardHeadingLevel="h2"
        />
      </div>
      {slimCappadociaPackages.length > 0 && (
        <div className="section-contain-auto border-t border-border/60 bg-muted/10">
          <PackagesSection
            packageRatings={packageReviewStatsMap}
            dbPackages={slimCappadociaPackages}
            parentSlug={parentSegment}
            activeDiscounts={activeDiscounts}
            cardHeadingLevel="h3"
            header={
              <div className="space-y-2 max-w-3xl pb-6 mb-8 border-b border-border/60">
                <h2 className="text-fluid-h2 font-serif font-normal text-foreground text-balance">
                  {destinationCopy.heading}
                </h2>
                <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-[60ch]">
                  {destinationCopy.subtitle}
                </p>
              </div>
            }
          />
        </div>
      )}
      <SeoEditorialSection
        id="istanbul-photoshoot-guide"
        eyebrow={
          (
            {
              en: "Planning Guide",
              de: "Planungsguide",
              fr: "Guide Pratique",
              es: "Guía de Elección",
              ru: "Гид по выбору",
              ro: "Ghid de Alegere",
            } as Record<string, string>
          )[locale] || "Planning Guide"
        }
        title={tHub("packages.title")}
        subtitle={tHub("packages.subtitle")}
        items={[
          {
            title: tHub("packages.item1_title"),
            description: tHub("packages.item1_desc"),
          },
          {
            title: tHub("packages.item2_title"),
            description: tHub("packages.item2_desc"),
          },
          {
            title: tHub("packages.item3_title"),
            description: tHub("packages.item3_desc"),
          },
        ]}
        links={[
          {
            href: `/${locale}/${dynamicNavData.locations?.path || "locations"}`,
            label: tHub("packages.link_locations"),
          },
          {
            href: `/${locale}/${dynamicNavData.about?.path || "about"}`,
            label: tHub("packages.link_about"),
          },
          {
            href: `/${locale}/${dynamicNavData.blog?.path || "blog"}`,
            label: tHub("packages.link_blog"),
          },
        ]}
      />

      {/* SSR Package Price & Duration Comparison Table (AI & Search Extractable) */}
      {comparisonRows.length > 0 && (
        <section
          id="packages-comparison"
          className="py-14 sm:py-20 border-t border-border/60 bg-background section-contain-auto"
        >
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 mb-8 sm:mb-10 border-b border-border/60">
              <div className="space-y-2 max-w-3xl">
                <p className="text-[11px] font-medium uppercase tracking-widest text-primary">
                  {(
                    {
                      en: "Live Rates",
                      de: "Aktuelle Preise",
                      fr: "Tarifs en Direct",
                      es: "Tarifas Actuales",
                      ru: "Актуальные цены",
                      ro: "Tarife Actuale",
                    } as Record<string, string>
                  )[locale] || "Live Rates"}
                </p>
                <h2 className="text-fluid-h2 font-serif font-normal text-foreground text-balance">
                  {tableCopy.heading}
                </h2>
                <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-[60ch]">
                  {tableCopy.subtitle}
                </p>
              </div>
              <a
                href="/pricing.md"
                className="text-xs font-mono text-muted-foreground hover:text-primary underline underline-offset-4 shrink-0 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                {tableCopy.markdownLabel}
              </a>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-border/75 bg-card shadow-[var(--shadow-sm)]">
              <table className="w-full text-left border-collapse text-sm">
                <thead className="border-b border-border/60 bg-muted/25 text-[11px] uppercase tracking-widest text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-5 sm:px-6 py-3.5 font-medium">
                      {tableCopy.colPackage}
                    </th>
                    <th scope="col" className="px-5 sm:px-6 py-3.5 font-medium">
                      {tableCopy.colDuration}
                    </th>
                    <th scope="col" className="px-5 sm:px-6 py-3.5 font-medium">
                      {tableCopy.colLocations}
                    </th>
                    <th scope="col" className="px-5 sm:px-6 py-3.5 font-medium">
                      {colPhotosLabel}
                    </th>
                    <th
                      scope="col"
                      className="px-5 sm:px-6 py-3.5 font-medium text-right"
                    >
                      {tableCopy.colPrice}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60 tabular-nums">
                  {comparisonRows.map((row) => (
                    <tr
                      key={row.id}
                      className="group hover:bg-muted/20 transition-colors"
                    >
                      <td className="px-5 sm:px-6 py-4">
                        <NextLink
                          href={row.href}
                          className="inline-flex items-center gap-2 font-serif text-base sm:text-lg font-normal text-foreground group-hover:text-primary transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                        >
                          <span>{row.title}</span>
                          <ArrowRight
                            aria-hidden="true"
                            className="w-3.5 h-3.5 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-[opacity,transform] duration-200 text-primary shrink-0 rtl:rotate-180"
                          />
                        </NextLink>
                      </td>
                      <td className="px-5 sm:px-6 py-4 text-muted-foreground whitespace-nowrap">
                        {row.duration}
                      </td>
                      <td className="px-5 sm:px-6 py-4 text-muted-foreground whitespace-nowrap">
                        {row.locations}
                      </td>
                      <td className="px-5 sm:px-6 py-4 text-muted-foreground whitespace-nowrap">
                        {row.photos > 0
                          ? `${row.photos}+`
                          : (
                              {
                                en: "All edited",
                                de: "Alle bearbeitet",
                                fr: "Toutes retouchées",
                                es: "Todas editadas",
                                ru: "Все в обработке",
                                ro: "Toate editate",
                              } as Record<string, string>
                            )[locale] || "All edited"}
                      </td>
                      <td className="px-5 sm:px-6 py-4 text-right whitespace-nowrap">
                        <span className="font-serif text-base sm:text-lg font-medium text-foreground">
                          €{row.price}
                        </span>{" "}
                        <span className="text-xs text-muted-foreground">
                          {row.isPerPerson
                            ? tableCopy.perPerson
                            : tableCopy.flatRate}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* SSR-visible FAQ Section — 4/8 Asymmetric Editorial Hairline Ledger */}
      <section
        id="packages-faq"
        className="py-14 sm:py-20 border-t border-border/60 bg-muted/15 section-contain-auto"
      >
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            <div className="lg:col-span-4 lg:sticky lg:top-28 space-y-5">
              <div className="space-y-2.5">
                <p className="text-[11px] font-medium uppercase tracking-widest text-primary">
                  FAQ
                </p>
                <h2 className="text-fluid-h2 font-serif font-normal text-foreground text-balance">
                  {faqCopy.heading}
                </h2>
                <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                  {faqCopy.subtitle}
                </p>
              </div>

              {/* Verified External Booking & Review Platforms */}
              <div className="pt-5 border-t border-border/60 space-y-3">
                <p className="text-[11px] font-medium uppercase tracking-widest text-muted-foreground">
                  {faqCopy.trustLabel}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {trustLinks.map((item) => (
                    <a
                      key={item.href}
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full border border-border/75 bg-card px-3.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    >
                      <span>{item.label}</span>
                      <ExternalLink
                        aria-hidden="true"
                        className="w-3 h-3 opacity-75"
                      />
                    </a>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-8">
              <div className="rounded-2xl border border-border/75 bg-card shadow-[var(--shadow-sm)] divide-y divide-border/60 overflow-hidden">
                {faqCopy.faqs.map((faq, idx) => (
                  <div
                    key={faq.question}
                    className="p-5 sm:p-7 transition-colors hover:bg-muted/20"
                  >
                    <div className="flex items-baseline gap-3.5 sm:gap-4">
                      <span
                        aria-hidden="true"
                        className="text-xs font-medium tracking-widest text-primary/75 tabular-nums shrink-0"
                      >
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <div className="space-y-2 min-w-0">
                        <h3 className="text-lg sm:text-xl font-serif font-normal text-foreground leading-snug tracking-tight">
                          {faq.question}
                        </h3>
                        <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-[65ch]">
                          {faq.answer}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
