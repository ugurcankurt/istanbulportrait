import { CORE_PAGE_LOCALIZED_SLUGS } from "./core-page-slugs";
import type { SiteSettings } from "./settings-service";
import {
  generateNativeSlug,
  resolveEntityLocalizedSlug,
} from "./slug-generator";

const SUPABASE_PUBLIC_STORAGE_PREFIX =
  "https://xfntnamwfnqjgqmyxwfz.supabase.co/storage/v1/object/public";

export const CANONICAL_INSTAGRAM_URL =
  "https://www.instagram.com/istanbulportrait";
export const CANONICAL_FACEBOOK_URL =
  "https://www.facebook.com/istanbulportrait";
export const GOOGLE_BUSINESS_PROFILE_URL =
  "https://maps.app.goo.gl/Q2v1FDMw5LJHBBCA9";
export const GOOGLE_BUSINESS_SHORT_URL = "https://g.page/r/CQbrbmj8_EInEBM";
export const GOOGLE_BUSINESS_REVIEW_URL =
  "https://g.page/r/CQbrbmj8_EInEBM/review";

/**
 * Verified third-party editorial press mentions and creative credits where
 * Istanbul Portrait / Uğur Cankurt is credited. Rendered visibly on `/about`
 * and exposed via Schema.org `subjectOf` (NOT `sameAs`).
 */
export const BRAND_PRESS_FEATURES = [
  {
    kind: "article",
    role: "photographer",
    headline: "Fashion and The City: Ogwa Iweze Explores Sultanahmet Square",
    url: "https://www.bellanaijastyle.com/ogwa-iweze-explores-sultanhmet-square/",
    publisherName: "BellaNaija Style",
    publisherUrl: "https://www.bellanaijastyle.com",
  },
  {
    kind: "article",
    role: "photographer",
    headline:
      "Ten Enchanting Destinations For A Romantic Getaway In The Middle East And Africa",
    url: "https://dwpinsider.com/ten-enchanting-destinations-for-a-romantic-getaway-in-the-middle-east-and-africa/",
    publisherName: "DWP Insider",
    publisherUrl: "https://dwpinsider.com",
  },
  {
    kind: "video",
    role: "director",
    headline: "Tekin — Nikotin (Official Music Video)",
    url: "https://www.youtube.com/watch?v=YrfhSHaHJMA",
    publisherName: "YouTube",
    publisherUrl: "https://www.youtube.com",
  },
] as const;

export function getPressSubjectOfSchema() {
  return BRAND_PRESS_FEATURES.map((feature) =>
    feature.kind === "video"
      ? {
          "@type": "CreativeWork",
          name: feature.headline,
          url: feature.url,
          publisher: {
            "@type": "Organization",
            name: feature.publisherName,
            url: feature.publisherUrl,
          },
          creator: {
            "@type": "Person",
            name: "Uğur Cankurt",
          },
        }
      : {
          "@type": "Article",
          headline: feature.headline,
          url: feature.url,
          publisher: {
            "@type": "Organization",
            name: feature.publisherName,
            url: feature.publisherUrl,
          },
        },
  );
}

/**
 * Builds a Google Image Metadata compliant ImageObject with `license`,
 * `acquireLicensePage`, `creditText`, `copyrightNotice`, and `creator`.
 */
export function buildImageObjectSchema({
  url,
  caption,
  locale = "en",
  baseUrl,
  creditText = "Istanbul Portrait",
  creatorName = "Uğur Cankurt",
  id,
}: {
  url: string;
  caption?: string;
  locale?: string;
  baseUrl?: string;
  creditText?: string;
  creatorName?: string;
  id?: string;
}) {
  const resolvedBase = getBaseUrl(baseUrl);
  const cleanUrl = resolveSchemaImage(url);
  const safeLocale = CORE_PAGE_LOCALIZED_SLUGS.privacy[locale] ? locale : "en";
  const privacySlug =
    CORE_PAGE_LOCALIZED_SLUGS.privacy[safeLocale] || "privacy";
  const contactSlug =
    CORE_PAGE_LOCALIZED_SLUGS.contact[safeLocale] || "contact";

  return {
    "@type": "ImageObject",
    ...(id ? { "@id": id } : {}),
    url: cleanUrl,
    contentUrl: cleanUrl,
    ...(caption ? { caption } : {}),
    license: normalizeSchemaUrl(
      `${resolvedBase}/${safeLocale}/${privacySlug}#terms`,
    ),
    acquireLicensePage: normalizeSchemaUrl(
      `${resolvedBase}/${safeLocale}/${contactSlug}`,
    ),
    creditText,
    copyrightNotice: `© ${new Date().getFullYear()} ${creditText}`,
    creator: {
      "@type": "Person",
      "@id": `${resolvedBase}/#founder`,
      name: creatorName,
    },
  };
}

/**
 * Normalizes Instagram & Facebook URLs to their canonical `www.` HTTPS form
 * so schema `sameAs` and UI links avoid 301 redirect hops.
 */
export function normalizeSocialUrl(url?: string | null): string {
  if (!url?.trim()) return "";
  const trimmed = url.trim().replace(/\/+$/, "");
  if (/^https?:\/\/instagram\.com\//i.test(trimmed)) {
    return trimmed.replace(
      /^https?:\/\/instagram\.com\//i,
      "https://www.instagram.com/",
    );
  }
  if (/^https?:\/\/facebook\.com\//i.test(trimmed)) {
    return trimmed.replace(
      /^https?:\/\/facebook\.com\//i,
      "https://www.facebook.com/",
    );
  }
  return trimmed;
}

/**
 * Single source of truth for Istanbul Portrait's verified brand entity profiles
 * (Instagram, Facebook, Google Business Profile, YouTube, TikTok, LinkedIn,
 * Trustpilot, Trustindex, GetYourGuide).
 */
export function getBrandSocialProfiles(
  settings?: Partial<SiteSettings> | null,
): string[] {
  return Array.from(
    new Set(
      [
        normalizeSocialUrl(settings?.instagram_url) || CANONICAL_INSTAGRAM_URL,
        normalizeSocialUrl(settings?.facebook_url) || CANONICAL_FACEBOOK_URL,
        GOOGLE_BUSINESS_PROFILE_URL,
        GOOGLE_BUSINESS_SHORT_URL,
        normalizeSocialUrl(settings?.youtube_url),
        normalizeSocialUrl(settings?.tiktok_url),
        "https://www.linkedin.com/company/istanbulportrait",
        "https://www.trustpilot.com/review/istanbulportrait.com",
        "https://www.trustindex.io/reviews/istanbulportrait.com",
        "https://www.getyourguide.com/istanbul-portrait-s76671/",
      ].filter(Boolean),
    ),
  );
}

/**
 * Normalizes a Supabase public storage URL into our first-party `/storage/...` proxy path.
 * Leaves already-relative paths and unrelated external URLs untouched.
 */
export function toStorageProxyPath(url?: string | null): string {
  if (!url) return "";

  const supabaseOrigin = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(
    /\/+$/,
    "",
  );
  if (supabaseOrigin) {
    const dynamicPrefix = `${supabaseOrigin}/storage/v1/object/public`;
    if (url.startsWith(dynamicPrefix)) {
      return `/storage${url.slice(dynamicPrefix.length)}`;
    }
  }

  if (url.startsWith(SUPABASE_PUBLIC_STORAGE_PREFIX)) {
    return `/storage${url.slice(SUPABASE_PUBLIC_STORAGE_PREFIX.length)}`;
  }

  return url;
}

export function getBaseUrl(overrideUrl?: string | null) {
  if (overrideUrl?.trim()) {
    return overrideUrl.trim().replace(/\/+$/, "");
  }
  if (process.env.NEXT_PUBLIC_APP_URL)
    return process.env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL)
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`.replace(
      /\/+$/,
      "",
    );
  if (process.env.VERCEL_URL)
    return `https://${process.env.VERCEL_URL}`.replace(/\/+$/, "");
  return "https://istanbulportrait.com";
}

/**
 * Maps internal locale codes to BCP 47 / Google Search Central hreflang codes.
 */
export const MIN_INDEXABLE_BLOG_WORDS = 450;

/**
 * Prevents thin non-English stub translations (<450 words) from entering XML sitemaps,
 * hreflang clusters, or Google's index where they can trigger site-wide Helpful Content suppression.
 * English pillar posts and any translation >= 450 words are always indexable.
 */
export function isIndexableBlogTranslation(
  locale: string,
  content?: string | null,
): boolean {
  if (locale === "en") return true;
  if (!content) return false;
  const plain = content
    .replace(/<[^>]*>/g, " ")
    .replace(/!\[[^\]]*\]\([^)]+\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[#*_`>~|-]/g, " ")
    .trim();
  if (!plain) return false;
  return plain.split(/\s+/).length >= MIN_INDEXABLE_BLOG_WORDS;
}

export function toHreflangCode(locale: string): string {
  return locale;
}

// ----------------------------------------------------
// CORE SEO HELPERS
// ----------------------------------------------------

/**
 * Formats a clean, high-CTR page title strictly within 50-65 characters.
 * Prevents double-branding when the title already includes the brand name,
 * and avoids SERP truncation on mobile and desktop.
 */
export function formatPageTitle(
  title: string | null | undefined,
  siteName: string = "Istanbul Portrait",
): string {
  const cleanTitle = (title || "").trim();
  if (!cleanTitle) return siteName;

  const normalizedTitle = cleanTitle.replace(/\s+/g, "").toLowerCase();
  const normalizedSite = siteName.replace(/\s+/g, "").toLowerCase();

  // If title already contains the brand name (e.g. "Istanbul Portrait" or "IstanbulPortrait")
  if (
    normalizedTitle.includes(normalizedSite) ||
    normalizedTitle.includes("istanbulportrait")
  ) {
    return cleanTitle;
  }

  // If appending the site name fits within 65 characters, append it with standard separator
  const separator = " | ";
  if (cleanTitle.length + separator.length + siteName.length <= 65) {
    return `${cleanTitle}${separator}${siteName}`;
  }

  // Otherwise return the clean title as is to prevent Google from truncating it mid-word
  return cleanTitle;
}

/**
 * Strips HTML tags and markdown formatting, and truncates cleanly for SEO meta description.
 * Respects natural sentence boundaries (. ! ?) so descriptions don't end mid-sentence with '...'.
 */
export function generateSeoDescription(
  content: string | null | undefined,
  maxLength = 160,
  _locale?: string,
): string | null {
  if (!content) return null;

  // 1. Remove HTML tags
  let cleanText = content.replace(/<[^>]*>?/gm, " ");
  // 2. Remove markdown formatting syntax while preserving literal '#1' and '(parentheses)'
  cleanText = cleanText.replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1");
  cleanText = cleanText.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
  cleanText = cleanText.replace(/(^|\s)#{1,6}\s+/gm, "$1");
  cleanText = cleanText.replace(/^>\s*/gm, "");
  cleanText = cleanText.replace(/[*_~`]+/g, "");
  // 3. Normalize whitespace and collapse stray space before punctuation
  cleanText = cleanText
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleanText) return null;

  if (cleanText.length <= maxLength) return cleanText;

  const truncated = cleanText.substring(0, maxLength);

  // Look for natural sentence boundary in the latter half of the allowable length
  const minSentencePos = Math.floor(maxLength * 0.45);
  const sentenceTerminators = /[.!?]/g;
  let lastSentenceEnd = -1;
  let match: RegExpExecArray | null;

  while ((match = sentenceTerminators.exec(truncated)) !== null) {
    if (match.index >= minSentencePos) {
      // Avoid breaking on common abbreviations like "vs." or "e.g."
      const before = truncated.slice(Math.max(0, match.index - 4), match.index);
      if (match[0] === "." && /(?:^|\s)(?:vs|eg|ie|etc|st|dr)$/i.test(before)) {
        continue;
      }
      lastSentenceEnd = match.index + 1;
    }
  }

  if (lastSentenceEnd > 0) {
    return truncated.substring(0, lastSentenceEnd).trim();
  }

  // Cut cleanly at last word boundary
  const lastSpace = truncated.lastIndexOf(" ");
  if (lastSpace > minSentencePos) {
    return `${truncated.substring(0, lastSpace).trim()}...`;
  }

  return `${truncated.trim()}...`;
}

/**
 * Fallback curated meta descriptions for core CMS pages when the subtitle is too short (<75 chars).
 * Ensures search engines receive a rich 130-155 character description instead of a brief tagline.
 */
export function enrichSeoDescription(
  rawDesc: string | null | undefined,
  slug: string,
  locale: string = "en",
  _siteName: string = "Istanbul Portrait",
): string {
  // Cyrillic characters render slightly wider in Google SERP (~920px cap)
  const maxChars = locale === "ru" ? 145 : 160;
  const cleaned = generateSeoDescription(rawDesc, maxChars, locale);

  if (cleaned && cleaned.length >= 75) {
    return cleaned;
  }

  // Curated descriptions by page slug and locale
  const defaults: Record<string, Record<string, string>> = {
    home: {
      en: "Book a local Istanbul photographer for your Istanbul photoshoot. Private rooftops, flying dress, couples, proposals & family sessions with 48h delivery.",
      ru: "Забронируйте фотосессию в Стамбуле с местным фотографом: крыши с видом на Босфор, летящее платье, пары и семьи. Готовые фото за 48 часов.",
      es: "Reserva tu fotógrafo en Estambul para una sesión de fotos única. Terrazas privadas, vestido volador, parejas y familias con entrega en 48 horas.",
      fr: "Réservez votre photographe à Istanbul pour une séance photo sur mesure. Toits privés, robe volante, couples et familles avec livraison sous 48h.",
      de: "Buchen Sie Ihren Fotografen in Istanbul für unvergessliche Fotoshootings. Private Rooftops, Flying Dress, Paare & Familien – Lieferung in 48h.",
      ro: "Rezervă un fotograf local în Istanbul pentru ședința ta foto. Terase private, flying dress, cupluri și familii cu livrare rapidă în 48h.",
    },
    packages: {
      en: "Explore our Istanbul photoshoot packages and transparent EUR pricing. Rooftop sessions, flying dress, couples, families, and solo traveler shoots with 48h delivery.",
      ru: "Пакеты профессиональных фотосессий в Стамбуле: фотосессии на крыше, в летящем платье, для пар и семей. Прозрачные цены и быстрая передача фото.",
      es: "Descubre nuestros paquetes de sesiones de fotos en Estambul con precios transparentes. Sesiones en terrazas, vestido volador, parejas y familias.",
      fr: "Découvrez nos forfaits de séances photo à Istanbul. Séances sur les toits, robe volante, couples et familles avec livraison rapide des photos.",
      de: "Entdecken Sie professionelle Fotoshooting-Pakete in Istanbul mit transparenten Preisen. Rooftop-Shootings, Flying Dress, Paare und Familien.",
      ro: "Descoperiți pachetele noastre de ședințe foto în Istanbul cu prețuri transparente. Ședințe pe acoperiș, flying dress, cupluri și familii.",
    },
    locations: {
      en: "Discover the best photo shoot locations in Istanbul. From Galata Tower and Ortaköy Mosque to Balat and rooftop views, find optimal times and photo tips.",
      ru: "Лучшие локации для фотосессий в Стамбуле: Галатская башня, Ортакёй, Балат и крыши с видом на Босфор. Советы фотографа и идеальное время для съёмки.",
      es: "Las mejores ubicaciones para sesiones de fotos en Estambul: Torre de Gálata, mezquita de Ortaköy, Balat y terrazas con vistas al Bósforo.",
      fr: "Les meilleurs lieux pour une séance photo à Istanbul: Tour de Galata, mosquée d'Ortaköy, Balat et toits avec vue sur le Bosphore.",
      de: "Die besten Foto-Spots in Istanbul: Galataturm, Ortaköy, Balat und Panoramadächer mit Blick auf den Bosporus. Tipps für das beste Licht.",
      ro: "Cele mai bune locații pentru ședințe foto în Istanbul: Turnul Galata, Moscheea Ortaköy, Balat și terase panoramice cu vedere la Bosfor.",
    },
    blog: {
      en: "Istanbul photography blog: insider tips on what to wear, best sunrise and sunset light spots, and travel inspiration from local portrait photographers.",
      ru: "Блог о фотосессиях в Стамбуле: советы по выбору одежды, лучшие точки для съемки на рассвете и закате от местного профессионального фотографа.",
      es: "Blog de fotografía en Estambul: consejos de vestuario, mejores horas de luz al amanecer y atardecer, e inspiración para tus fotos de viaje.",
      fr: "Blog photo à Istanbul: conseils vestimentaires, meilleurs moments de lumière au lever et coucher du soleil, et astuces de photographes locaux.",
      de: "Istanbul Fotografie-Blog: Styling-Tipps, beste Zeiten für Sonnenaufgang und Sonnenuntergang sowie Fotoguides von lokalen Fotografen.",
      ro: "Blog de fotografie în Istanbul: sfaturi pentru ținute, cele mai bune momente de lumină la răsărit și apus, și ghiduri locale de călătorie.",
    },
    contact: {
      en: "Contact Istanbul Portrait to reserve your photoshoot date in Istanbul. Fast response on WhatsApp, transparent EUR pricing, and tailored photography sessions.",
      ru: "Свяжитесь с Istanbul Portrait для бронирования фотосессии в Стамбуле. Быстрый ответ в WhatsApp, прозрачные цены и индивидуальный подход.",
      es: "Contacta con Istanbul Portrait para reservar tu sesión de fotos en Estambul. Respuesta rápida por WhatsApp y paquetes personalizados.",
      fr: "Contactez Istanbul Portrait pour réserver votre séance photo à Istanbul. Réponse rapide sur WhatsApp et forfaits sur mesure.",
      de: "Kontaktieren Sie Istanbul Portrait für Ihr Fotoshooting in Istanbul. Schnelle Antwort via WhatsApp und maßgeschneiderte Shootings.",
      ro: "Contactați Istanbul Portrait pentru a rezerva data ședinței foto în Istanbul. Răspuns rapid pe WhatsApp și pachete personalizate.",
    },
    about: {
      en: "Meet Uğur Cankurt, your local Istanbul portrait photographer since 2011. 15 years of experience capturing rooftop, flying dress, couple, proposal & solo shoots.",
      ru: "Познакомьтесь с Угуром Джанкурт — местным фотографом в Стамбуле с 2011 года. 15 лет опыта съёмок на крышах, в летящем платье, для пар, предложений и семей.",
      es: "Conoce a Uğur Cankurt, tu fotógrafo local en Estambul desde 2011. 15 años de experiencia capturando azoteas, vestido volador, parejas, pedidas y familias.",
      fr: "Rencontrez Uğur Cankurt, votre photographe local à Istanbul depuis 2011. 15 ans d'expérience en séances rooftop, robe volante, couples, demandes en mariage et familles.",
      de: "Lernen Sie Uğur Cankurt kennen, Ihren lokalen Fotografen in Istanbul seit 2011. 15 Jahre Erfahrung mit Rooftop-, Flying-Dress-, Paar-, Antrags- und Familien-Shootings.",
      ro: "Faceți cunoștință cu Uğur Cankurt, fotograful dvs. local din Istanbul din 2011. 15 ani de experiență în ședințe pe acoperiș, flying dress, cupluri și cereri în căsătorie.",
    },
    privacy: {
      en: "Istanbul Portrait Privacy Policy. Learn how we securely collect, use, and protect your personal information and booking details in full privacy compliance.",
      ru: "Политика конфиденциальности Istanbul Portrait. Узнайте, как мы защищаем и обрабатываем ваши персональные данные и информацию о бронировании.",
      es: "Política de Privacidad de Istanbul Portrait. Descubre cómo recopilamos y protegemos tus datos personales y detalles de reserva.",
      fr: "Politique de confidentialité d'Istanbul Portrait. Découvrez comment nous protégeons vos données personnelles et informations de réservation.",
      de: "Datenschutzerklärung von Istanbul Portrait. Erfahren Sie, wie wir Ihre persönlichen Daten und Buchungsdetails sicher schützen.",
      ro: "Politica de confidențialitate Istanbul Portrait. Aflați cum colectăm și protejăm în siguranță datele dvs. personale și detaliile rezervării.",
    },
  };

  const pageGroup = defaults[slug];
  if (pageGroup) {
    const text = pageGroup[locale] || pageGroup.en;
    if (text) return text;
  }

  return cleaned || "";
}

/**
 * Normalizes title for Meta Tags
 */
export function generateSeoTitle(
  title: string | null | undefined,
  _locale: string = "en",
  fallbackTitle: string = "Istanbul Portrait",
): string {
  if (!title || !title.trim()) return fallbackTitle;
  return title.trim();
}

/**
 * Resolves a direct canonical image URL hosted on this domain for Open Graph and Schema metadata.
 */
export function optimizeSeoImage(
  imageUrl: string | null | undefined,
  _width: 1200 | 1080 | 1920 = 1200,
): string {
  return resolveSchemaImage(imageUrl);
}

/**
 * Base open graph constructor helping out dynamic layouts.
 */
export function constructOpenGraph(
  title: string,
  description: string | null,
  imageUrl: string,
  siteName: string,
  locale: string,
  extraOverrides: any = {},
) {
  const optimizedUrl = optimizeSeoImage(imageUrl, 1200);

  const ogLocaleMap: Record<string, string> = {
    en: "en_US",
    ru: "ru_RU",
    es: "es_ES",
    fr: "fr_FR",
    de: "de_DE",
    ro: "ro_RO",
  };
  const ogLocale = ogLocaleMap[locale] || "en_US";

  return {
    title,
    description,
    url: getBaseUrl(), // Base URL handled by metadataBase in layout
    siteName: siteName || title,
    ...(optimizedUrl
      ? {
          images: [
            {
              url: optimizedUrl,
              width: 1200,
              height: 630,
              alt: title,
            },
          ],
        }
      : {}),
    locale: ogLocale,
    type: "website",
    ...extraOverrides,
  };
}

// ----------------------------------------------------
// SCHEMA.ORG (JSON-LD) GENERATORS
// ----------------------------------------------------

/**
 * Resolves an image URL for Schema.org JSON-LD structured data.
 * Guarantees a direct canonical URL served from this website (e.g. https://istanbulportrait.com/storage/...)
 * so Googlebot-Image crawls and associates the image directly with this domain,
 * free of third-party proxy canonicals or x-robots-tag penalties.
 */
export function resolveSchemaImage(
  imageUrl: string | null | undefined,
): string {
  if (!imageUrl) return "";

  const baseUrl = getBaseUrl();

  // Rewrite direct Supabase storage URLs to our canonical domain storage route
  const proxied = toStorageProxyPath(imageUrl);

  // If already full http(s) URL
  if (proxied.startsWith("http://") || proxied.startsWith("https://")) {
    return proxied;
  }

  // If relative path
  if (proxied.startsWith("/")) {
    return `${baseUrl}${proxied}`;
  }

  return `${baseUrl}/${proxied}`;
}

/**
 * Normalizes a URL for JSON-LD structured data to ensure RFC 3986 percent-encoding
 * matching `<link rel="canonical">` without double-encoding already encoded URLs.
 */
export function normalizeSchemaUrl(url: string | null | undefined): string {
  if (!url) return "";
  const full = url.startsWith("http")
    ? url
    : `${getBaseUrl()}${url.startsWith("/") ? "" : "/"}${url}`;
  try {
    return encodeURI(decodeURI(full));
  } catch {
    return encodeURI(full);
  }
}

/**
 * Strips Google Translate wrapper markers ("(Translated by Google)", "(Original) ...")
 * and cleanly truncates review body text at a natural sentence or word boundary.
 */
function cleanReviewText(
  rawText: string | null | undefined,
  maxLength = 350,
  locale?: string,
): string {
  if (!rawText) return "";
  let cleaned = rawText
    .replace(/^\s*\(Translated by Google\)\s*/i, "")
    .replace(/\s*\(Original\)[\s\S]*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) {
    cleaned = rawText.replace(/\s+/g, " ").trim();
  }
  return generateSeoDescription(cleaned, maxLength, locale) || cleaned;
}

export function buildLocalBusinessSchema(
  settings: SiteSettings,
  priceRange?: string,
  reviews?: any[],
  aggregateRatingValue?: number,
  reviewCount?: number,
  coverImage?: string,
  locale?: string,
  packages?: any[],
  packagesParentSlug?: string,
  discountPercentage?: number,
) {
  const imageUrl = resolveSchemaImage(
    coverImage || settings.logo_url || settings.default_og_image_url,
  );

  const localizedStreet =
    (typeof settings.address === "string" ? settings.address : null) ||
    (locale && settings.address?.[locale]) ||
    settings.address?.en ||
    settings.city ||
    "Istanbul, Turkey";

  const baseUrl = getBaseUrl(settings.app_base_url);
  const orgName =
    settings.organization_name || settings.site_name || "Istanbul Portrait";
  const orgId = `${baseUrl}/#organization`;
  const priceValidUntil = `${new Date().getFullYear()}-12-31`;

  const studioLat = settings.latitude || 41.01565;
  const studioLng = settings.longitude || 28.96395;

  const schema: any = {
    "@context": "https://schema.org",
    "@type": ["LocalBusiness", "ProfessionalService"],
    name: orgName,
    alternateName: ["istanbulportrait", "Istanbul Portrait Photography"],
    description:
      (locale && settings.site_description?.[locale]) ||
      settings.site_description?.en ||
      "Professional local portrait photographer in Istanbul for rooftop, flying dress, couple, proposal, family, and solo traveler photoshoots.",
    inLanguage: locale || "en",
    image: imageUrl
      ? buildImageObjectSchema({
          url: imageUrl,
          caption: orgName,
          locale: locale || "en",
          baseUrl,
          creditText: orgName,
          creatorName: settings.founder_name || "Uğur Cankurt",
        })
      : undefined,
    "@id": `${baseUrl}/#localbusiness`,
    parentOrganization: {
      "@type": "Organization",
      "@id": orgId,
      name: orgName,
    },
    url: `${baseUrl}${locale ? `/${locale}` : ""}`,
    hasMap: GOOGLE_BUSINESS_PROFILE_URL,
    email: settings.contact_email || undefined,
    telephone: settings.contact_phone || settings.whatsapp_number,
    priceRange: priceRange || undefined,
    paymentAccepted: "Cash, Credit Card",
    currenciesAccepted: "EUR, USD, GBP, TRY, AED, CHF, CNY, RUB",
    knowsLanguage: [
      "English",
      "Russian",
      "Spanish",
      "French",
      "German",
      "Romanian",
    ],
    areaServed: [
      {
        "@type": "City",
        name: "Istanbul",
        sameAs: "https://www.wikidata.org/wiki/Q406",
      },
      {
        "@type": "Place",
        name: "Sultanahmet, Istanbul",
        sameAs: "https://www.wikidata.org/wiki/Q2085271",
      },
      {
        "@type": "Place",
        name: "Galata, Istanbul",
        sameAs: "https://www.wikidata.org/wiki/Q1010018",
      },
      {
        "@type": "Place",
        name: "Ortaköy, Istanbul",
        sameAs: "https://www.wikidata.org/wiki/Q1020307",
      },
      {
        "@type": "Place",
        name: "Balat, Istanbul",
        sameAs: "https://www.wikidata.org/wiki/Q804643",
      },
      {
        "@type": "Place",
        name: "Süleymaniye, Istanbul",
        sameAs: "https://www.wikidata.org/wiki/Q159284",
      },
      {
        "@type": "Place",
        name: "Karaköy, Istanbul",
        sameAs: "https://www.wikidata.org/wiki/Q1009998",
      },
      {
        "@type": "Place",
        name: "Bosphorus, Istanbul",
        sameAs: "https://www.wikidata.org/wiki/Q35958",
      },
    ],
    address: {
      "@type": "PostalAddress",
      addressLocality: settings.city || "Istanbul",
      addressRegion: settings.city || "Istanbul",
      addressCountry: settings.country_code || "TR",
      streetAddress: localizedStreet,
      postalCode: "34116",
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: studioLat,
      longitude: studioLng,
    },
    openingHoursSpecification: {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: settings.working_days || [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday",
      ],
      opens: settings.opening_time || "06:30",
      closes: settings.closing_time || "21:00",
    },
    potentialAction: {
      "@type": "ReserveAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: encodeURI(
          `${baseUrl}/${locale || "en"}/${packagesParentSlug || "packages"}`,
        ),
        actionPlatform: [
          "https://schema.org/DesktopWebPlatform",
          "https://schema.org/MobileWebPlatform",
        ],
      },
      result: {
        "@type": "Reservation",
        name:
          (
            {
              en: "Istanbul Photoshoot Reservation",
              ru: "Бронирование фотосессии в Стамбуле",
              es: "Reserva de Sesión de Fotos en Estambul",
              fr: "Réservation de Séance Photo à Istanbul",
              de: "Fotoshooting-Reservierung in Istanbul",
              ro: "Rezervare Ședință Foto în Istanbul",
            } as Record<string, string>
          )[locale || "en"] || "Istanbul Photoshoot Reservation",
      },
    },
    sameAs: getBrandSocialProfiles(settings),
  };

  // Note: Per Google Search Central's self-serving review snippet policy,
  // aggregateRating and Review markup are intentionally omitted on first-party LocalBusiness schema.
  void reviews;
  void aggregateRatingValue;
  void reviewCount;

  // Include dynamic packages in OfferCatalog for rich snippet discovery and Google Image Pack indexing
  if (packages && packages.length > 0) {
    const parentSeg = packagesParentSlug || "packages";
    const catalogNameByLocale: Record<string, string> = {
      en: `${orgName} Photoshoot Packages`,
      ru: `Пакеты фотосессий — ${orgName}`,
      es: `Paquetes de Sesiones de Fotos — ${orgName}`,
      fr: `Forfaits Shooting Photo — ${orgName}`,
      de: `${orgName} Fotoshooting-Pakete`,
      ro: `Pachete Ședințe Foto — ${orgName}`,
    };
    schema.hasOfferCatalog = {
      "@type": "OfferCatalog",
      name:
        catalogNameByLocale[locale || "en"] || `${orgName} Photoshoot Packages`,
      itemListElement: packages.map((pkg: any) => {
        const pkgTitle =
          pkg.title?.[locale || "en"] || pkg.title?.en || pkg.slug;
        const pkgDesc =
          pkg.description?.[locale || "en"] || pkg.description?.en || "";
        const cleanPkgDesc = pkgDesc
          ? generateSeoDescription(pkgDesc, 200, locale) || ""
          : "";
        const pkgCover = pkg.cover_image || pkg.gallery_images?.[0];
        const pkgImageUrl = resolveSchemaImage(pkgCover);
        const pkgSeg = resolveEntityLocalizedSlug(pkg, locale || "en");
        const pkgUrl = encodeURI(
          `${baseUrl}/${locale || "en"}/${parentSeg}/${pkgSeg}`,
        );
        const discountFraction =
          discountPercentage && discountPercentage > 0
            ? discountPercentage > 1
              ? discountPercentage / 100
              : discountPercentage
            : 0;
        const effectivePrice =
          discountFraction > 0 && typeof pkg.price === "number"
            ? Math.round(pkg.price * (1 - discountFraction))
            : pkg.price;

        return {
          "@type": "Offer",
          name: pkgTitle,
          url: pkgUrl,
          price: effectivePrice,
          priceCurrency: "EUR",
          priceValidUntil,
          availability: "https://schema.org/InStock",
          ...(pkgImageUrl ? { image: pkgImageUrl } : {}),
          itemOffered: {
            "@type": "Service",
            name: pkgTitle,
            description: cleanPkgDesc || undefined,
            url: pkgUrl,
            provider: {
              "@type": "Organization",
              "@id": orgId,
              name: orgName,
            },
            ...(pkgImageUrl ? { image: pkgImageUrl } : {}),
          },
        };
      }),
    };
  }

  return schema;
}

export function buildOrganizationSchema(
  settings: SiteSettings,
  locale?: string,
  aboutSegment?: string,
) {
  const imageUrl = resolveSchemaImage(
    settings.logo_url || settings.default_og_image_url,
  );
  const baseUrl = getBaseUrl(settings.app_base_url);
  const orgName =
    settings.organization_name || settings.site_name || "Istanbul Portrait";
  const orgId = `${baseUrl}/#organization`;
  const founderUrl = normalizeSchemaUrl(
    `${baseUrl}/${locale || "en"}/${aboutSegment || "about"}`,
  );

  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: orgName,
    alternateName: [
      "istanbulportrait",
      "Istanbul Portrait Photography",
      "istanbulportrait.com",
    ],
    "@id": orgId,
    url: baseUrl,
    logo: imageUrl
      ? buildImageObjectSchema({
          url: imageUrl,
          caption: orgName,
          locale: locale || "en",
          baseUrl,
          creditText: orgName,
          creatorName: settings.founder_name || "Uğur Cankurt",
          id: `${baseUrl}/#logo`,
        })
      : undefined,
    image: imageUrl || undefined,
    founder: settings.founder_name
      ? {
          "@type": "Person",
          "@id": `${baseUrl}/#founder`,
          name: settings.founder_name,
          jobTitle: "Founder & Lead Portrait Photographer",
          description:
            "Founder & lead local Istanbul photographer since 2011. With 15 years of on-the-ground experience across Süleymaniye rooftops, Sultanahmet, Galata, and the Bosphorus, crafting natural editorial portraits for travelers, couples, and proposals.",
          knowsAbout: [
            "Portrait Photography",
            "Istanbul Photoshoot",
            "Rooftop Photography",
            "Flying Dress Photography",
            "Couple Photography",
            "Proposal Photography",
          ],
          url: founderUrl,
          worksFor: {
            "@type": "Organization",
            "@id": orgId,
          },
          hasCredential: [
            {
              "@type": "EducationalOccupationalCredential",
              name: "Professional Portrait & Editorial Photographer (15+ Years in Istanbul)",
              credentialCategory: "Professional Experience",
              recognizedBy: {
                "@type": "Organization",
                name: orgName,
              },
            },
          ],
          ...(settings.founder_image_url
            ? {
                image: resolveSchemaImage(settings.founder_image_url),
              }
            : {}),
        }
      : undefined,
    foundingDate: settings.organization_founding_date || undefined,
    contactPoint: {
      "@type": "ContactPoint",
      telephone: settings.contact_phone || settings.whatsapp_number,
      contactType: "customer service",
      email: settings.contact_email,
      availableLanguage: [
        "English",
        "Russian",
        "Spanish",
        "French",
        "German",
        "Romanian",
      ],
    },
    sameAs: getBrandSocialProfiles(settings),
    subjectOf: getPressSubjectOfSchema(),
  };
}

export function buildServiceSchema({
  name,
  sku,
  serviceType = "Portrait Photography",
  description,
  image,
  price,
  currency = "EUR",
  aggregateRating,
  reviewCount,
  providerName,
  providerUrl,
  discount,
  reviews,
  locale,
  url,
}: {
  name: string;
  sku?: string;
  serviceType?: string;
  description: string | null;
  image: string | string[];
  price: number;
  currency?: string;
  aggregateRating?: number;
  reviewCount?: number;
  providerName?: string | null;
  providerUrl?: string;
  discount?: { discount_percentage: number; end_date?: string } | null;
  reviews?: any[];
  locale?: string;
  url?: string;
}) {
  const rawDiscountPct =
    discount && discount.discount_percentage > 0
      ? Number(discount.discount_percentage)
      : 0;
  const discountFraction =
    rawDiscountPct > 1 ? rawDiscountPct / 100 : rawDiscountPct;
  const finalPrice =
    discountFraction > 0 ? Math.round(price * (1 - discountFraction)) : price;

  const rawImages = Array.isArray(image) ? image : [image];
  const schemaImages = Array.from(
    new Set(rawImages.map((img) => resolveSchemaImage(img)).filter(Boolean)),
  );
  const canonicalUrl = url ? normalizeSchemaUrl(url) : undefined;
  const baseUrl = getBaseUrl();
  const orgName = providerName || "Istanbul Portrait";
  const orgId = `${baseUrl}/#organization`;

  const hasVerifiedPackageReviews =
    typeof aggregateRating === "number" &&
    aggregateRating > 0 &&
    typeof reviewCount === "number" &&
    reviewCount > 0 &&
    Array.isArray(reviews) &&
    reviews.length > 0;

  const schema: any = {
    "@context": "https://schema.org",
    "@type": hasVerifiedPackageReviews ? ["Product", "Service"] : "Service",
    ...(sku ? { sku, identifier: sku } : {}),
    serviceType,
    brand: {
      "@type": "Brand",
      name: orgName,
      url: baseUrl,
    },
    inLanguage: locale || "en",
    mainEntityOfPage: canonicalUrl
      ? {
          "@type": "WebPage",
          "@id": canonicalUrl,
        }
      : undefined,
    url: canonicalUrl,
    name,
    image:
      schemaImages.length > 1 ? schemaImages : schemaImages[0] || undefined,
    description: description || undefined,
    areaServed: {
      "@type": "City",
      name: "Istanbul",
      sameAs: "https://www.wikidata.org/wiki/Q406",
    },
    provider: {
      "@type": ["LocalBusiness", "ProfessionalService"],
      "@id": `${baseUrl}/#localbusiness`,
      name: orgName,
      url: providerUrl || baseUrl,
    },
    offers: {
      "@type": "Offer",
      url: canonicalUrl || providerUrl || baseUrl,
      priceCurrency: currency,
      price: finalPrice,
      priceValidUntil: discount?.end_date
        ? discount.end_date.split("T")[0]
        : `${new Date().getFullYear()}-12-31`,
      availability: "https://schema.org/InStock",
      validFrom: `${new Date().getFullYear()}-01-01`,
      seller: {
        "@type": "Organization",
        "@id": orgId,
        name: orgName,
      },
    },
  };

  if (discount && discount.discount_percentage > 0) {
    const specs: any[] = [];
    specs.push({
      "@type": "UnitPriceSpecification",
      priceType: "https://schema.org/StrikethroughPrice",
      price: price,
      priceCurrency: currency,
    });

    if (discount.end_date) {
      schema.offers.priceValidUntil = discount.end_date.split("T")[0];
    }

    schema.offers.priceSpecification = specs;
  }

  // Emit verified first-party per-package AggregateRating & Review markup for Google Product Rich Results.
  // Callers must pass ONLY first-party reviews collected specifically for this package (never site-wide Google reviews).
  if (hasVerifiedPackageReviews && reviews) {
    schema.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: Number(aggregateRating.toFixed(1)),
      reviewCount,
      bestRating: 5,
      worstRating: 1,
    };

    const validReviews = reviews
      .filter((r) => r?.author?.name && Number(r?.rating) >= 1)
      .slice(0, 10)
      .map((r) => {
        const cleanedBody = cleanReviewText(r.text, 500, locale);
        const parsedDate = r.date ? new Date(r.date) : null;
        const isoDate =
          parsedDate && !Number.isNaN(parsedDate.getTime())
            ? parsedDate.toISOString().split("T")[0]
            : undefined;
        return {
          "@type": "Review",
          author: {
            "@type": "Person",
            name: r.author.name,
          },
          ...(isoDate ? { datePublished: isoDate } : {}),
          reviewRating: {
            "@type": "Rating",
            ratingValue: Math.min(5, Math.max(1, Math.round(Number(r.rating)))),
            bestRating: 5,
            worstRating: 1,
          },
          ...(cleanedBody ? { reviewBody: cleanedBody } : {}),
        };
      });

    if (validReviews.length > 0) {
      schema.review = validReviews;
    }
  }

  return schema;
}

export function buildArticleSchema({
  title,
  description,
  image,
  datePublished,
  dateModified,
  authorName,
  authorUrl,
  authorUrls,
  authorImage,
  authorBio,
  publisherName,
  publisherLogo,
  inLanguage,
  keywords,
  wordCount,
  articleSection,
  url,
  founderName,
}: {
  title: string;
  description: string | null;
  image: string;
  datePublished: string;
  dateModified: string;
  authorName: string;
  authorUrl?: string;
  authorUrls?: string[];
  authorImage?: string;
  authorBio?: string;
  publisherName?: string;
  publisherLogo?: string;
  inLanguage?: string;
  keywords?: string[];
  wordCount?: number;
  articleSection?: string;
  url?: string;
  founderName?: string;
}) {
  const canonicalUrl = url ? normalizeSchemaUrl(url) : undefined;
  const baseUrl = getBaseUrl();
  const orgName = publisherName || "Istanbul Portrait";
  const orgId = `${baseUrl}/#organization`;
  const normalizedAuthor = authorName.trim().toLowerCase();
  const normalizedFounder = (founderName || "").trim().toLowerCase();
  const isFounder =
    normalizedFounder.length > 0 && normalizedAuthor === normalizedFounder;
  const resolvedAuthorUrl = authorUrl
    ? normalizeSchemaUrl(authorUrl)
    : `${baseUrl}/${inLanguage || "en"}/about`;
  const authorId = isFounder
    ? `${baseUrl}/#founder`
    : `${baseUrl}/#author-${generateNativeSlug(authorName) || "writer"}`;

  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    mainEntityOfPage: canonicalUrl
      ? {
          "@type": "WebPage",
          "@id": canonicalUrl,
        }
      : undefined,
    url: canonicalUrl,
    headline: title,
    inLanguage: inLanguage,
    ...(wordCount && wordCount > 0 ? { wordCount } : {}),
    ...(articleSection ? { articleSection } : {}),
    image: image ? [resolveSchemaImage(image)] : undefined,
    datePublished,
    dateModified,
    author: [
      {
        "@type": "Person",
        "@id": authorId,
        name: authorName,
        url: resolvedAuthorUrl,
        ...(authorImage ? { image: resolveSchemaImage(authorImage) } : {}),
        ...(authorBio ? { description: authorBio } : {}),
        ...(authorUrls && authorUrls.length > 0 ? { sameAs: authorUrls } : {}),
      },
    ],
    publisher: {
      "@type": "Organization",
      "@id": orgId,
      name: orgName,
      ...(publisherLogo
        ? {
            logo: buildImageObjectSchema({
              url: publisherLogo,
              caption: orgName,
              locale: inLanguage || "en",
              baseUrl,
              creditText: orgName,
              creatorName: founderName || "Uğur Cankurt",
            }),
          }
        : {}),
    },
    description: description || undefined,
    ...(keywords && keywords.length > 0
      ? { keywords: keywords.join(", ") }
      : {}),
  };
}

export function buildFAQSchema(
  faqs: Array<{ question: string; answer: string }>,
) {
  if (!faqs || faqs.length === 0) return null;

  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };
}

export function buildBreadcrumbSchema(
  items: Array<{ name: string; url: string }>,
) {
  if (!items || items.length === 0) return null;

  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: normalizeSchemaUrl(item.url),
    })),
  };
}

const ISTANBUL_LANDMARK_WIKIDATA: Array<[string, string]> = [
  ["hagia-sophia", "https://www.wikidata.org/wiki/Q12506"],
  ["blue-mosque", "https://www.wikidata.org/wiki/Q43412"],
  ["galata", "https://www.wikidata.org/wiki/Q386996"],
  ["ortakoy", "https://www.wikidata.org/wiki/Q667621"],
  ["balat", "https://www.wikidata.org/wiki/Q804643"],
  ["suleymaniye", "https://www.wikidata.org/wiki/Q159284"],
  ["bosphorus", "https://www.wikidata.org/wiki/Q35958"],
  ["basilica-cistern", "https://www.wikidata.org/wiki/Q216420"],
  ["dolmabahce", "https://www.wikidata.org/wiki/Q193632"],
  ["grand-bazaar", "https://www.wikidata.org/wiki/Q201469"],
  ["istiklal", "https://www.wikidata.org/wiki/Q660398"],
  ["karakoy", "https://www.wikidata.org/wiki/Q1009998"],
  ["arnavutkoy", "https://www.wikidata.org/wiki/Q693860"],
  ["kuzguncuk", "https://www.wikidata.org/wiki/Q1794695"],
  ["sultanahmet", "https://www.wikidata.org/wiki/Q2085271"],
];

export function buildTouristAttractionSchema({
  name,
  description,
  image,
  lat,
  lng,
  url,
  inLanguage,
  slug,
}: {
  name: string;
  description: string | null;
  image?: string;
  lat?: number;
  lng?: number;
  url?: string;
  inLanguage?: string;
  slug?: string;
}) {
  const schemaImageUrl = resolveSchemaImage(image);
  const canonicalUrl = url ? normalizeSchemaUrl(url) : undefined;
  const baseUrl = getBaseUrl();
  const normalizedSlug = (slug || name || "").toLowerCase();
  const wikidataMatch = ISTANBUL_LANDMARK_WIKIDATA.find(([token]) =>
    normalizedSlug.includes(token),
  )?.[1];

  return {
    "@context": "https://schema.org",
    "@type": "TouristAttraction",
    mainEntityOfPage: canonicalUrl
      ? {
          "@type": "WebPage",
          "@id": canonicalUrl,
          publisher: {
            "@type": "Organization",
            "@id": `${baseUrl}/#organization`,
          },
          mentions: {
            "@type": ["LocalBusiness", "ProfessionalService"],
            "@id": `${baseUrl}/#localbusiness`,
          },
        }
      : undefined,
    name,
    ...(inLanguage ? { inLanguage } : {}),
    description: description || undefined,
    url: canonicalUrl || baseUrl,
    image: schemaImageUrl || undefined,
    ...(wikidataMatch ? { sameAs: wikidataMatch } : {}),
    containedInPlace: {
      "@type": "City",
      name: "Istanbul",
      sameAs: "https://www.wikidata.org/wiki/Q406",
    },
    geo:
      lat && lng
        ? {
            "@type": "GeoCoordinates",
            latitude: lat,
            longitude: lng,
          }
        : undefined,
  };
}

export function buildAboutPageSchema({
  name,
  description,
  url,
  organizationSchema,
  founderPerson,
}: {
  name: string;
  description: string | null;
  url?: string;
  organizationSchema?: any;
  founderPerson?: {
    name: string;
    image?: string;
    jobTitle?: string;
    sameAs?: string[];
  };
}) {
  const canonicalUrl = url ? normalizeSchemaUrl(url) : undefined;
  const baseUrl = getBaseUrl();

  return {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    mainEntityOfPage: canonicalUrl
      ? {
          "@type": "WebPage",
          "@id": canonicalUrl,
        }
      : undefined,
    name,
    description: description || undefined,
    url: canonicalUrl || baseUrl,
    mainEntity: founderPerson
      ? {
          "@type": "Person",
          "@id": `${baseUrl}/#founder`,
          name: founderPerson.name,
          jobTitle: founderPerson.jobTitle || "Portrait Photographer",
          url: canonicalUrl || `${baseUrl}/en/about`,
          ...(founderPerson.image
            ? { image: resolveSchemaImage(founderPerson.image) }
            : {}),
          worksFor: {
            "@type": "Organization",
            "@id": `${baseUrl}/#organization`,
          },
          knowsAbout: [
            "Istanbul Portrait Photography",
            "Rooftop Photoshoots in Istanbul",
            "Flying Dress Photography",
            "Couple & Proposal Photography",
          ],
          ...(founderPerson.sameAs && founderPerson.sameAs.length > 0
            ? { sameAs: founderPerson.sameAs }
            : {}),
          subjectOf: getPressSubjectOfSchema(),
        }
      : organizationSchema || {
          "@type": "Organization",
          "@id": `${baseUrl}/#organization`,
        },
  };
}

export function buildContactPageSchema({
  name,
  description,
  url,
}: {
  name: string;
  description: string | null;
  url?: string;
}) {
  const canonicalUrl = url ? normalizeSchemaUrl(url) : undefined;
  const baseUrl = getBaseUrl();
  return {
    "@context": "https://schema.org",
    "@type": "ContactPage",
    mainEntityOfPage: canonicalUrl
      ? {
          "@type": "WebPage",
          "@id": canonicalUrl,
        }
      : undefined,
    name,
    description: description || undefined,
    url: canonicalUrl || baseUrl,
    mainEntity: {
      "@type": ["LocalBusiness", "ProfessionalService"],
      "@id": `${baseUrl}/#localbusiness`,
    },
  };
}

export function buildCollectionPageSchema({
  name,
  description,
  url,
  inLanguage,
  items,
}: {
  name: string;
  description: string | null;
  url?: string;
  inLanguage?: string;
  items: Array<{
    name: string;
    description?: string | null;
    url: string;
    image?: string;
  }>;
}) {
  const canonicalUrl = url ? normalizeSchemaUrl(url) : undefined;
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    mainEntityOfPage: canonicalUrl
      ? {
          "@type": "WebPage",
          "@id": canonicalUrl,
        }
      : undefined,
    name,
    ...(inLanguage ? { inLanguage } : {}),
    description: description || undefined,
    url: canonicalUrl || getBaseUrl(),
    mainEntity: {
      "@type": "ItemList",
      itemListElement: items.map((item, index) => {
        const itemImageUrl = resolveSchemaImage(item.image);
        return {
          "@type": "ListItem",
          position: index + 1,
          url: normalizeSchemaUrl(item.url),
          name: item.name,
          ...(item.description ? { description: item.description } : {}),
          ...(itemImageUrl ? { image: itemImageUrl } : {}),
        };
      }),
    },
  };
}

export function buildWebPageSchema({
  name,
  description,
  url,
  inLanguage,
}: {
  name: string;
  description: string | null;
  url?: string;
  inLanguage?: string;
}) {
  const canonicalUrl = url ? normalizeSchemaUrl(url) : undefined;
  const baseUrl = getBaseUrl();
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    ...(canonicalUrl ? { "@id": canonicalUrl } : {}),
    name,
    ...(inLanguage ? { inLanguage } : {}),
    description: description || undefined,
    url: canonicalUrl || baseUrl,
    isPartOf: {
      "@type": "Organization",
      "@id": `${baseUrl}/#organization`,
    },
  };
}

export function buildImageGallerySchema({
  name,
  description,
  url,
  images,
  creatorName,
  locale = "en",
}: {
  name: string;
  description?: string;
  url: string;
  images: Array<{
    url: string;
    caption?: string;
  }>;
  creatorName?: string;
  locale?: string;
}) {
  if (!images || images.length === 0) return null;

  const baseUrl = getBaseUrl();
  const credit = creatorName || "Istanbul Portrait";

  return {
    "@context": "https://schema.org",
    "@type": "ImageGallery",
    name,
    description: description || undefined,
    url: url ? normalizeSchemaUrl(url) : baseUrl,
    image: images.map((img) =>
      buildImageObjectSchema({
        url: img.url,
        caption: img.caption || name,
        locale,
        baseUrl,
        creditText: credit,
        creatorName: creatorName || "Uğur Cankurt",
      }),
    ),
  };
}
