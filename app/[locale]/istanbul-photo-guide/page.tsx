import {
  ArrowRight,
  Camera,
  Clock,
  MapPin,
  ShieldCheck,
  Star,
} from "lucide-react";
import type { Metadata } from "next";
import NextLink from "next/link";
import { setRequestLocale } from "next-intl/server";
import { BreadcrumbNav } from "@/components/breadcrumb-nav";
import { SchemaInjector } from "@/components/schema-injector";
import { TravelGuideLeadMagnet } from "@/components/travel-guide-lead-magnet";
import { routing } from "@/i18n/routing";
import { CORE_PAGE_LOCALIZED_SLUGS } from "@/lib/core-page-slugs";
import { pagesContentService } from "@/lib/pages-content-service";
import { reviewsService } from "@/lib/reviews-service";
import {
  buildWebPageSchema,
  constructOpenGraph,
  getBaseUrl,
  optimizeSeoImage,
} from "@/lib/seo-utils";
import { settingsService } from "@/lib/settings-service";

export const revalidate = 3600;

const IS_INDEXABLE_ENV =
  !process.env.VERCEL_ENV || process.env.VERCEL_ENV === "production";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

interface GuidePageCopy {
  metaTitle: string;
  metaDesc: string;
  eyebrow: string;
  h1: string;
  subtitle: string;
  trustItems: string[];
  previewHeading: string;
  previewSub: string;
  spots: Array<{ time: string; name: string; tip: string }>;
  bookNowTitle: string;
  bookNowDesc: string;
  bookNowCta: string;
}

const PAGE_COPY: Record<string, GuidePageCopy> = {
  en: {
    metaTitle: "Free Istanbul Sunrise & Photo Guide | Istanbul Portrait",
    metaDesc:
      "Planning an Istanbul trip? Get our local photographers' Top 5 crowd-free sunrise spots, golden-hour times, and an exclusive photoshoot discount code.",
    eyebrow: "Local Istanbul Photographers' Insider Guide",
    h1: "The Crowd-Free Istanbul Sunrise & Photo Spots Guide",
    subtitle:
      "Enter your email and planned arrival date to unlock our photographers' exact timing windows for Sultanahmet, Rooftop Terraces, Galata, Balat, and Ortaköy — plus an exclusive discount code.",
    trustItems: [
      "Top-Rated Local Istanbul Photographers",
      "Exact Sunrise & Golden-Hour Light Windows",
      "Instant Exclusive Photoshoot Promo Code",
    ],
    previewHeading: "What You'll Unlock Inside the Guide",
    previewSub:
      "Built from thousands of real sessions across Istanbul's European and Asian shores.",
    spots: [
      {
        time: "06:30 – 07:45",
        name: "Sultanahmet & Hagia Sophia Courtyard",
        tip: "Soft morning tones before tour buses arrive at 09:30.",
      },
      {
        time: "07:45 – 09:00",
        name: "Süleymaniye Rooftop Terraces",
        tip: "Panoramic Bosphorus views, flying dress shoots & seagulls.",
      },
      {
        time: "09:00 – 10:30",
        name: "Galata Tower & Cobblestone Streets",
        tip: "Clean European-meets-Ottoman street architecture.",
      },
      {
        time: "15:30 – 17:00",
        name: "Balat Colorful Houses",
        tip: "Even afternoon shade across vibrant pastel facades.",
      },
      {
        time: "17:00 – Sunset",
        name: "Ortaköy Mosque & Bosphorus Bridge",
        tip: "Iconic twilight glow right along the waterfront.",
      },
    ],
    bookNowTitle: "Already know your Istanbul dates?",
    bookNowDesc:
      "Browse our transparent EUR photoshoot packages with 100+ raw shots and 48-hour edited gallery delivery.",
    bookNowCta: "Explore Photoshoot Packages",
  },
  ru: {
    metaTitle: "Бесплатный гид по фотолокациям Стамбула | Istanbul Portrait",
    metaDesc:
      "Планируете поездку в Стамбул? Получите бесплатный гид по 5 лучшим локациям без толп на рассвете и персональный промокод на фотосессию.",
    eyebrow: "Гид от локальных фотографов Стамбула",
    h1: "Гид по лучшим фотолокациям Стамбула без толп на рассвете",
    subtitle:
      "Укажите e-mail и дату прилёта, чтобы мгновенно получить точное расписание света для Султанахмета, крыш, Галаты, Балата и Ортакёй — плюс эксклюзивный промокод.",
    trustItems: [
      "Высокий рейтинг в Google от путешественников",
      "Точные часы рассвета и золотого часа",
      "Мгновенный промокод на фотосессию",
    ],
    previewHeading: "Что внутри вашего бесплатного гида",
    previewSub: "Составлено на основе тысяч реальных съёмок в Стамбуле.",
    spots: [
      {
        time: "06:30 – 07:45",
        name: "Султанахмет и Айя-София",
        tip: "Мягкий утренний свет до приезда туристических автобусов.",
      },
      {
        time: "07:45 – 09:00",
        name: "Панорамные крыши Сулеймание",
        tip: "Вид на Босфор, летящие платья и чайки.",
      },
      {
        time: "09:00 – 10:30",
        name: "Галатская башня и улочки",
        tip: "Уютная архитектура без плотного трафика.",
      },
      {
        time: "15:30 – 17:00",
        name: "Разноцветный Балат",
        tip: "Мягкий дневной свет на ярких фасадах.",
      },
      {
        time: "17:00 – Закат",
        name: "Мечеть Ортакёй и Босфор",
        tip: "Волшебные закатные кадры прямо у воды.",
      },
    ],
    bookNowTitle: "Уже знаете даты поездки в Стамбул?",
    bookNowDesc:
      "Посмотрите пакеты фотосессий с прозрачными ценами в EUR и доставкой фото за 48 часов.",
    bookNowCta: "Смотреть пакеты фотосессии",
  },
  de: {
    metaTitle: "Istanbul Fotospot- & Sunrise-Guide | Istanbul Portrait",
    metaDesc:
      "Reise nach Istanbul geplant? Sichern Sie sich unseren Top-5-Fotospot-Guide ohne Menschenmassen plus exklusiven Rabattcode für Ihr Shooting.",
    eyebrow: "Insider-Guide lokaler Istanbul-Fotografen",
    h1: "Der Istanbul Fotospot- & Sonnenaufgangs-Guide ohne Menschenmassen",
    subtitle:
      "Tragen Sie Ihre E-Mail und Ihr Ankunftsdatum ein und erhalten Sie unsere besten Lichtzeiten für Sultanahmet, Dachterrassen, Galata, Balat & Ortaköy — inkl. Rabattcode.",
    trustItems: [
      "Top-bewertete Fotografen vor Ort",
      "Perfekte Sonnenaufgangs- & Golden-Hour-Zeiten",
      "Sofortiger Rabattcode für Ihr Shooting",
    ],
    previewHeading: "Das erwartet Sie im Guide",
    previewSub: "Aus tausenden echten Fotoshootings in ganz Istanbul.",
    spots: [
      {
        time: "06:30 – 07:45",
        name: "Sultanahmet & Hagia Sophia",
        tip: "Weiches Morgenlicht, bevor die Reisegruppen ankommen.",
      },
      {
        time: "07:45 – 09:00",
        name: "Süleymaniye Dachterrassen",
        tip: "Bosporus-Panorama, Flying Dress & Möwen.",
      },
      {
        time: "09:00 – 10:30",
        name: "Galataturm & Altstadtgassen",
        tip: "Europäisch-osmanisches Flair ohne Gedränge.",
      },
      {
        time: "15:30 – 17:00",
        name: "Bunte Häuser in Balat",
        tip: "Gleichmäßiges Licht vor pastellfarbenen Fassaden.",
      },
      {
        time: "17:00 – Sonnenuntergang",
        name: "Ortaköy-Moschee & Bosporusbrücke",
        tip: "Magisches Abendlicht direkt am Wasser.",
      },
    ],
    bookNowTitle: "Kennen Sie Ihre Reisedaten schon?",
    bookNowDesc:
      "Entdecken Sie unsere transparenten EUR-Pakete mit 100+ Originalfotos und Lieferung in 48 Stunden.",
    bookNowCta: "Fotoshooting-Pakete ansehen",
  },
  fr: {
    metaTitle: "Guide Gratuit des Spots Photo d'Istanbul | Istanbul Portrait",
    metaDesc:
      "Vous préparez un voyage à Istanbul ? Recevez gratuitement notre Top 5 des spots photo sans foule au lever du soleil + un code promo exclusif.",
    eyebrow: "Guide des Photographes Locaux d'Istanbul",
    h1: "Le Guide des Spots Photo d'Istanbul Sans Foule au Lever du Soleil",
    subtitle:
      "Indiquez votre e-mail et votre date d'arrivée pour recevoir nos horaires exacts de lumière dorée à Sultanahmet, sur les rooftops, à Galata, Balat et Ortaköy — avec un code promo.",
    trustItems: [
      "Photographes locaux très bien notés sur Google",
      "Horaires exacts du lever et coucher du soleil",
      "Code promo exclusif envoyé immédiatement",
    ],
    previewHeading: "Ce que vous trouverez dans le guide",
    previewSub: "Issu de milliers de séances photo réalisées à Istanbul.",
    spots: [
      {
        time: "06:30 – 07:45",
        name: "Sultanahmet & Sainte-Sophie",
        tip: "Lumière douce avant l'arrivée des groupes à 09:30.",
      },
      {
        time: "07:45 – 09:00",
        name: "Terrasses panoramiques Süleymaniye",
        tip: "Vue sur le Bosphore, robe volante et mouettes.",
      },
      {
        time: "09:00 – 10:30",
        name: "Tour de Galata & ruelles pavées",
        tip: "Architecture emblématique sans foule.",
      },
      {
        time: "15:30 – 17:00",
        name: "Maisons colorées de Balat",
        tip: "Lumière équilibrée sur les façades pastel.",
      },
      {
        time: "17:00 – Coucher du soleil",
        name: "Mosquée d'Ortaköy & Bosphore",
        tip: "Lueur magique au bord de l'eau.",
      },
    ],
    bookNowTitle: "Vous connaissez déjà vos dates à Istanbul ?",
    bookNowDesc:
      "Découvrez nos forfaits transparents en EUR avec 100+ photos brutes et galerie livrée en 48h.",
    bookNowCta: "Voir les forfaits photo",
  },
  es: {
    metaTitle:
      "Guía Gratis de Lugares para Fotos en Estambul | Istanbul Portrait",
    metaDesc:
      "¿Viajas a Estambul? Descarga nuestra guía gratuita con los 5 mejores lugares sin multitudes al amanecer + código de descuento exclusivo.",
    eyebrow: "Guía de Fotógrafos Locales en Estambul",
    h1: "Guía de Amanecer y Lugares para Fotos en Estambul Sin Multitudes",
    subtitle:
      "Introduce tu correo y fecha de llegada para recibir los horarios exactos de luz dorada en Sultanahmet, terrazas, Gálata, Balat y Ortaköy — más un descuento exclusivo.",
    trustItems: [
      "Fotógrafos locales mejor valorados en Google",
      "Horarios exactos de amanecer y atardecer",
      "Código de descuento exclusivo al instante",
    ],
    previewHeading: "Qué incluye la guía gratuita",
    previewSub: "Creada tras miles de sesiones reales por todo Estambul.",
    spots: [
      {
        time: "06:30 – 07:45",
        name: "Sultanahmet y Santa Sofía",
        tip: "Luz cálida antes de que lleguen los tours a las 09:30.",
      },
      {
        time: "07:45 – 09:00",
        name: "Terrazas panorámicas de Süleymaniye",
        tip: "Vistas al Bósforo, vestido volador y gaviotas.",
      },
      {
        time: "09:00 – 10:30",
        name: "Torre de Gálata y callejuelas",
        tip: "Arquitectura clásica sin aglomeraciones.",
      },
      {
        time: "15:30 – 17:00",
        name: "Casas de colores en Balat",
        tip: "Sombra uniforme en fachadas vibrantes.",
      },
      {
        time: "17:00 – Atardecer",
        name: "Mezquita de Ortaköy y Bósforo",
        tip: "Brillo icónico frente al agua.",
      },
    ],
    bookNowTitle: "¿Ya conoces tus fechas en Estambul?",
    bookNowDesc:
      "Explora nuestros paquetes transparentes en EUR con 100+ fotos originales y entrega en 48 horas.",
    bookNowCta: "Ver paquetes de fotos",
  },
  ro: {
    metaTitle: "Ghid Gratuit Locații Foto în Istanbul | Istanbul Portrait",
    metaDesc:
      "Planifici o călătorie la Istanbul? Primește gratuit ghidul nostru cu Top 5 locații foto fără aglomerație la răsărit + cod de reducere exclusiv.",
    eyebrow: "Ghidul Fotografilor Locali din Istanbul",
    h1: "Ghidul Locațiilor Foto din Istanbul Fără Aglomerație la Răsărit",
    subtitle:
      "Introdu e-mailul și data estimată a sosirii pentru a primi orele exacte de lumină aurie pentru Sultanahmet, terase, Galata, Balat și Ortaköy — plus un cod de reducere.",
    trustItems: [
      "Fotografi locali de top pe Google",
      "Intervale exacte de răsărit și golden hour",
      "Cod promoțional exclusiv livrat instant",
    ],
    previewHeading: "Ce găsești în ghidul gratuit",
    previewSub: "Creat din mii de ședințe foto reale în Istanbul.",
    spots: [
      {
        time: "06:30 – 07:45",
        name: "Sultanahmet & Hagia Sophia",
        tip: "Lumină caldă înainte să sosească grupurile turistice.",
      },
      {
        time: "07:45 – 09:00",
        name: "Terasele Panoramice Süleymaniye",
        tip: "Vedere spre Bosfor, rochie zburătoare și pescăruși.",
      },
      {
        time: "09:00 – 10:30",
        name: "Turnul Galata & străduțe",
        tip: "Arhitectură clasică fără aglomerație.",
      },
      {
        time: "15:30 – 17:00",
        name: "Casele colorate din Balat",
        tip: "Lumină uniformă pe fațade pastelate.",
      },
      {
        time: "17:00 – Apus",
        name: "Moscheea Ortaköy & Bosfor",
        tip: "Lumină magică pe malul apei.",
      },
    ],
    bookNowTitle: "Știi deja datele călătoriei în Istanbul?",
    bookNowDesc:
      "Vezi pachetele noastre cu prețuri transparente în EUR, 100+ poze brute și livrare în 48 de ore.",
    bookNowCta: "Vezi pachetele foto",
  },
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const copy = PAGE_COPY[locale] || PAGE_COPY.en;
  const [settings, heroPage] = await Promise.all([
    settingsService.getSettings(),
    pagesContentService.getPageBySlug("home-hero"),
  ]);
  const baseUrl = getBaseUrl(settings.app_base_url);
  const siteName = settings.site_name || "Istanbul Portrait";
  const canonicalUrl = `${baseUrl}/${locale}/istanbul-photo-guide`;
  const ogImage = heroPage?.cover_image || settings.default_og_image_url || "";

  const languages: Record<string, string> = {};
  for (const loc of routing.locales) {
    languages[loc] = `${baseUrl}/${loc}/istanbul-photo-guide`;
  }
  languages["x-default"] = `${baseUrl}/en/istanbul-photo-guide`;

  return {
    title: { absolute: copy.metaTitle },
    description: copy.metaDesc,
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
    alternates: {
      canonical: canonicalUrl,
      languages,
    },
    openGraph: constructOpenGraph(
      copy.metaTitle,
      copy.metaDesc,
      ogImage,
      siteName,
      locale,
      { url: canonicalUrl },
    ),
    twitter: {
      card: "summary_large_image",
      title: copy.metaTitle,
      description: copy.metaDesc,
      ...(ogImage ? { images: [optimizeSeoImage(ogImage, 1200)] } : {}),
    },
  };
}

export default async function IstanbulPhotoGuidePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const [settings, aggregateRating] = await Promise.all([
    settingsService.getSettings(),
    reviewsService.getAggregateRating(),
  ]);
  const baseUrl = getBaseUrl(settings.app_base_url);
  const copy = PAGE_COPY[locale] || PAGE_COPY.en;
  const pkgSegment = CORE_PAGE_LOCALIZED_SLUGS.packages?.[locale] || "packages";
  const ratingLabel =
    aggregateRating && aggregateRating.count > 0
      ? `${aggregateRating.average.toFixed(1)}★ (${aggregateRating.count} Google Reviews)`
      : copy.trustItems[0];

  const webPageSchema = buildWebPageSchema({
    name: copy.h1,
    description: copy.metaDesc,
    url: `${baseUrl}/${locale}/istanbul-photo-guide`,
    inLanguage: locale,
  });

  return (
    <div className="min-h-[80dvh] bg-background">
      <SchemaInjector schema={webPageSchema} />
      <BreadcrumbNav customLastLabel={copy.h1} baseUrl={baseUrl} />

      {/* Above-the-Fold Ad Conversion Hero */}
      <section className="relative py-14 sm:py-20 border-b border-border/50 bg-gradient-to-b from-primary/5 via-background to-background">
        <div className="container mx-auto px-4 sm:px-6 max-w-4xl space-y-8">
          <div className="text-center space-y-4">
            <p className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-widest text-primary">
              <Camera className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{copy.eyebrow}</span>
            </p>
            <h1 className="text-3xl sm:text-5xl font-serif font-normal text-foreground tracking-tight leading-tight text-balance">
              {copy.h1}
            </h1>
            <p className="text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed">
              {copy.subtitle}
            </p>

            <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 pt-2 text-xs sm:text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Star className="w-4 h-4 text-primary" aria-hidden="true" />
                {ratingLabel}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-primary" aria-hidden="true" />
                {copy.trustItems[1]}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck
                  className="w-4 h-4 text-primary"
                  aria-hidden="true"
                />
                {copy.trustItems[2]}
              </span>
            </div>
          </div>

          {/* Primary Lead Capture Form (feeds System 1 Travel-Date Drip) */}
          <TravelGuideLeadMagnet
            contextSlug={`ad-landing:${locale}`}
            headingLevel="h2"
          />
        </div>
      </section>

      {/* Guide Preview Section */}
      <section className="py-14 sm:py-20">
        <div className="container mx-auto px-4 sm:px-6 max-w-4xl space-y-8">
          <div className="text-center space-y-2">
            <h2 className="text-2xl sm:text-3xl font-serif font-normal text-foreground tracking-tight">
              {copy.previewHeading}
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground">
              {copy.previewSub}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {copy.spots.map((spot) => (
              <div
                key={spot.name}
                className="rounded-2xl border border-border/70 bg-card p-5 space-y-2 shadow-[var(--shadow-sm)]"
              >
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary tabular-nums">
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  {spot.time}
                </p>
                <h3 className="text-lg font-serif font-normal text-foreground flex items-center gap-1.5">
                  <MapPin
                    className="w-4 h-4 text-muted-foreground shrink-0"
                    aria-hidden="true"
                  />
                  {spot.name}
                </h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {spot.tip}
                </p>
              </div>
            ))}
          </div>

          {/* Hot-Intent Direct Packages CTA */}
          <div className="rounded-2xl border border-primary/25 bg-primary/5 p-7 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="space-y-1.5">
              <h3 className="text-xl font-serif font-normal text-foreground">
                {copy.bookNowTitle}
              </h3>
              <p className="text-sm text-muted-foreground max-w-xl">
                {copy.bookNowDesc}
              </p>
            </div>
            <NextLink
              href={`/${locale}/${pkgSegment}`}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground px-6 h-11 text-sm font-medium shrink-0 transition-colors"
            >
              <span>{copy.bookNowCta}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </NextLink>
          </div>
        </div>
      </section>
    </div>
  );
}
