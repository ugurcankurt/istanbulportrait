export const CORE_PAGE_LOCALIZED_SLUGS: Record<
  string,
  Record<string, string>
> = {
  packages: {
    en: "packages",
    ru: "пакеты",
    es: "paquetes",
    fr: "forfaits",
    de: "pakete",
    ro: "pachete",
  },
  locations: {
    en: "locations",
    ru: "локации",
    es: "ubicaciones",
    fr: "lieux",
    de: "orte",
    ro: "locatii",
  },
  blog: {
    en: "blog",
    ru: "блог",
    es: "blog",
    fr: "blog",
    de: "blog",
    ro: "blog",
  },
  about: {
    en: "about",
    ru: "о-нас",
    es: "sobre-nosotros",
    fr: "a-propos",
    de: "ueber-uns",
    ro: "despre-noi",
  },
  contact: {
    en: "contact",
    ru: "контакты",
    es: "contacto",
    fr: "contact",
    de: "kontakt",
    ro: "contact",
  },
  privacy: {
    en: "privacy",
    ru: "конфиденциальность",
    es: "privacidad",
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
    "destinos",
    "destinații",
    "destinatii",
    "standorte",
    "reiseziele",
    "направления",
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
  "privates-rooftop-fotoshooting-mit-bosporus-blick":
    "private-rooftop-photoshoot-with-bosphorus-views",
  "sesión-de-fotos-privada-en-azotea-con-vistas-al-bósforo":
    "private-rooftop-photoshoot-with-bosphorus-views",
  "séance-photo-robe-volante-sur-toit": "flying-dress-rooftop-photoshoot",
  "ortakoy-couple-photoshoot-pkg_1739531032381":
    "romantic-couple-photoshoot-in-ortakoy-istanbul",
  "sesión-de-fotos-romántica-para-parejas-en-ortaköy-estambul":
    "romantic-couple-photoshoot-in-ortakoy-istanbul",
  "romantic-couple-photoshoot-in-ortakoy-istanbul":
    "romantic-couple-photoshoot-in-ortakoy-istanbul",
  "family-photoshoot-in-ortakoy-istanbul":
    "family-photoshoot-in-ortakoy-istanbul-fun-timeless-portraits",
  "istanbul-fashion-photoshoot":
    "istanbul-fashion-influencer-photoshoot-street-style-content-creation",
  "2_hour_photoshoot":
    "2-location-istanbul-couple-photoshoot-hagia-sophia-ortakoy",
  vacation_of_istanbul: "private-photoshoot-in-old-town-iconic-landmarks",
  surprise_proposal_photoshoot_in_istanbul:
    "surprise-rooftop-marriage-proposal-in-istanbul",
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
    "capture-the-magic-what-flying-dress-rooftop-photo-shoots-in-istanbul-truly-offer":
      "istanbul-flying-dress-photoshoot",
  },
};

export const BLOG_TAXONOMY_LOCALIZED_SLUGS: Record<
  "category" | "tag",
  Record<string, string>
> = {
  category: {
    en: "category",
    ru: "категория",
    es: "categoria",
    fr: "categorie",
    de: "kategorie",
    ro: "categorie",
  },
  tag: {
    en: "tag",
    ru: "тег",
    es: "etiqueta",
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
  ru: "/оплата",
  es: "/pago",
  fr: "/paiement",
  de: "/kasse",
  ro: "/finalizare",
};

export function getLocalizedCheckoutPath(locale: string): string {
  return CHECKOUT_LOCALIZED_PATHS[locale] || "/checkout";
}
