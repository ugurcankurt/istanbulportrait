export const CORE_PAGE_LOCALIZED_SLUGS: Record<
  string,
  Record<string, string>
> = {
  packages: {
    en: "packages",
    tr: "paketler",
    ar: "الباقات",
    ru: "пакеты",
    es: "paquetes",
    zh: "套餐",
    fr: "forfaits",
    de: "pakete",
    ro: "pachete",
  },
  locations: {
    en: "locations",
    tr: "mekanlar",
    ar: "المواقع",
    ru: "локации",
    es: "ubicaciones",
    zh: "地点",
    fr: "lieux",
    de: "orte",
    ro: "locatii",
  },
  blog: {
    en: "blog",
    tr: "blog",
    ar: "المدونة",
    ru: "блог",
    es: "blog",
    zh: "博客",
    fr: "blog",
    de: "blog",
    ro: "blog",
  },
  about: {
    en: "about",
    tr: "hakkimizda",
    ar: "من-نحن",
    ru: "о-нас",
    es: "sobre-nosotros",
    zh: "关于我们",
    fr: "a-propos",
    de: "ueber-uns",
    ro: "despre-noi",
  },
  contact: {
    en: "contact",
    tr: "iletisim",
    ar: "اتصل-بنا",
    ru: "контакты",
    es: "contacto",
    zh: "联系我们",
    fr: "contact",
    de: "kontakt",
    ro: "contact",
  },
  privacy: {
    en: "privacy",
    tr: "gizlilik",
    ar: "الخصوصية",
    ru: "конфиденциальность",
    es: "privacidad",
    zh: "隐私政策",
    fr: "confidentialite",
    de: "datenschutz",
    ro: "confidentialitate",
  },
};

export const LEGACY_CORE_PAGE_SLUGS: Record<string, string[]> = {
  packages: [
    "packages",
    "paketler",
    "baqat",
    "pakety",
    "taocan",
    "paquetes",
    "forfaits",
    "pakete",
    "pachete",
    "الباقات",
    "باقات",
    "пакеты",
    "套餐",
    // Indexed legacy long/variant slugs that must 308 redirect instead of 404
    "istanbul-photoshoot-packages-photography-pricing",
    "istanbul-photoshoot-packages-pricing",
    "photoshoot-packages",
    "photography-packages",
    "istanbul-fotograf-cekimi-paketleri-ve-fiyatlari",
    "istanbul-fotograf-cekimi-paketleri",
    "paquetes-de-sesion-de-fotos-en-estambul-y-precios",
    "forfaits-seance-photo-istanbul-et-tarifs",
    "istanbul-fotoshooting-pakete-und-preise",
    "pachete-sedinte-foto-istanbul-si-preturi",
  ],
  locations: [
    "locations",
    "destinations",
    "spots",
    "photography-locations",
    "photoshoot-locations",
    "best-photoshoot-locations-photography-spots-in-istanbul",
    "best-photoshoot-locations-in-istanbul",
    "mekanlar",
    "amakin",
    "lokatsii",
    "didian",
    "ubicaciones",
    "lieux",
    "orte",
    "locatii",
    "المواقع",
    "مواقع",
    "أماكن",
    "локации",
    "地点",
  ],
  blog: [
    "blog",
    "guide",
    "guides",
    "istanbul-photography-guide-photoshoot-tips-locations-ideas",
    "ghid-de-fotografie-in-istanbul-sfaturi-locatii-si-idei",
    "المدونة",
    "مدونة",
    "блог",
    "博客",
  ],
  about: [
    "about",
    "about-me",
    "about-us",
    "photographer",
    "ugur-cankurt",
    "hakkimizda",
    "man-nahnu",
    "o-nas",
    "guanyu",
    "sobre-nosotros",
    "a-propos",
    "ueber-uns",
    "despre-noi",
    "من-نحن",
    "حول",
    "о-нас",
    "关于我们",
    "关于",
  ],
  contact: [
    "contact",
    "contact-us",
    "book",
    "booking",
    "book-your-istanbul-photoshoot-get-in-touch-with-us",
    "iletisim",
    "ittisal",
    "kontakty",
    "lianxi",
    "contacto",
    "kontakt",
    "اتصل-بنا",
    "اتصل",
    "контакты",
    "联系我们",
    "联系",
  ],
  privacy: [
    "privacy",
    "privacy-policy",
    "gizlilik",
    "khususiya",
    "konfidentsialnost",
    "yinsi",
    "privacidad",
    "confidentialite",
    "datenschutz",
    "confidentialitate",
    "الخصوصية",
    "سياسة-الخصوصية",
    "конфиденциальность",
    "политика-конфиденциальности",
    "隐私政策",
    "隐私",
  ],
};

/**
 * Legacy package slug aliases -> canonical internal DB slug
 * Preserves link equity via 308 Permanent Redirect when package titles or slugs change.
 */
export const LEGACY_PACKAGE_SLUG_ALIASES: Record<string, string> = {
  rooftop: "private-rooftop-photoshoot-with-bosphorus-views",
  "rooftop-photoshoot": "private-rooftop-photoshoot-with-bosphorus-views",
  "istanbul-rooftop-photoshoot-bosphorus":
    "private-rooftop-photoshoot-with-bosphorus-views",
  "romantic-couple-photoshoot-in-ortakoy-istanbul":
    "romantic-couple-photoshoot-in-ortakoy-istanbul",
  "family-photoshoot-in-ortakoy-istanbul":
    "family-photoshoot-in-ortakoy-istanbul-fun-timeless-portraits",
  "istanbul-fashion-photoshoot":
    "istanbul-fashion-influencer-photoshoot-street-style-content-creation",
};

/**
 * Legacy blog post slug redirects (locale -> oldSlug -> newSlug)
 * Used when resolving cannibalization between informational blog guides and commercial package pages.
 */
export const LEGACY_BLOG_SLUG_REDIRECTS: Record<
  string,
  Record<string, string>
> = {
  en: {
    "istanbul-rooftop-photoshoot": "istanbul-rooftop-photoshoot-guide",
  },
};

export const BLOG_TAXONOMY_LOCALIZED_SLUGS: Record<
  "category" | "tag",
  Record<string, string>
> = {
  category: {
    en: "category",
    tr: "kategori",
    ar: "تصنيف",
    ru: "категория",
    es: "categoria",
    zh: "分类",
    fr: "categorie",
    de: "kategorie",
    ro: "categorie",
  },
  tag: {
    en: "tag",
    tr: "etiket",
    ar: "وسم",
    ru: "тег",
    es: "etiqueta",
    zh: "标签",
    fr: "etiquette",
    de: "schlagwort",
    ro: "eticheta",
  },
};

const CATEGORY_ALIASES = new Set([
  "category",
  ...Object.values(BLOG_TAXONOMY_LOCALIZED_SLUGS.category),
  "الفئة",
  "فئة",
  "категории",
  "categoría",
  "catégorie",
]);

const TAG_ALIASES = new Set([
  "tag",
  ...Object.values(BLOG_TAXONOMY_LOCALIZED_SLUGS.tag),
  "وسوم",
  "теги",
  "étiquette",
]);

export function getBlogTaxonomySegment(
  type: "category" | "tag",
  locale: string,
): string {
  return BLOG_TAXONOMY_LOCALIZED_SLUGS[type]?.[locale] || type;
}

export function resolveBlogTaxonomyType(
  segment: string,
): "category" | "tag" | null {
  let decoded = segment;
  try {
    decoded = decodeURIComponent(segment);
  } catch {}
  const normalized = decoded.trim().toLowerCase();

  if (CATEGORY_ALIASES.has(normalized)) return "category";
  if (TAG_ALIASES.has(normalized)) return "tag";
  return null;
}

export function getAllBlogTaxonomySegments(): string[] {
  return Array.from(new Set([...CATEGORY_ALIASES, ...TAG_ALIASES]));
}

export const CHECKOUT_LOCALIZED_PATHS: Record<string, string> = {
  en: "/checkout",
  ar: "/الدفع",
  ru: "/оплата",
  es: "/pago",
  zh: "/结算",
  fr: "/paiement",
  de: "/kasse",
  ro: "/finalizare",
  tr: "/odeme",
};

export function getLocalizedCheckoutPath(locale: string): string {
  return CHECKOUT_LOCALIZED_PATHS[locale] || "/checkout";
}
