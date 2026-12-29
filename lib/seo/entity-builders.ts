import type {
  ContentAnalysisInput,
  ExpectedIntent,
} from "@power-seo/content-analysis";
import { CORE_PAGE_LOCALIZED_SLUGS } from "@/lib/core-page-slugs";
import type { LocationDB } from "@/lib/locations-service";
import type { PackageDB } from "@/lib/packages-service";
import { getCorePageSegment, type PageDB } from "@/lib/pages-content-service";
import { BRAND_PRESS_FEATURES, getBrandSocialProfiles } from "@/lib/seo-utils";
import { resolveEntityLocalizedSlug } from "@/lib/slug-generator";
import type { BlogPostWithAllTranslations } from "@/types/blog";

const CORE_PAGE_DEFAULT_KEYPHRASES: Record<string, Record<string, string>> = {
  home: {
    en: "istanbul photographer",
    ru: "фотограф в Стамбуле",
    de: "fotograf in istanbul",
    fr: "photographe à istanbul",
    es: "fotógrafo en estambul",
    ro: "fotograf în istanbul",
  },
  packages: {
    en: "istanbul photoshoot packages",
    ru: "пакеты фотосессий в Стамбуле",
    de: "istanbul fotoshooting pakete",
    fr: "forfaits séance photo istanbul",
    es: "paquetes sesión de fotos estambul",
    ro: "pachete ședință foto istanbul",
  },
  locations: {
    en: "istanbul photoshoot locations",
    ru: "локации для фотосессии в Стамбуле",
    de: "istanbul fotoshooting locations",
    fr: "lieux séance photo istanbul",
    es: "lugares fotos estambul",
    ro: "locații ședință foto istanbul",
  },
  about: {
    en: "istanbul portrait photographer",
    ru: "портретный фотограф в Стамбуле",
    de: "porträtfotograf istanbul",
    fr: "photographe portrait istanbul",
    es: "fotógrafo retratos estambul",
    ro: "fotograf portrete istanbul",
  },
  contact: {
    en: "book istanbul photographer",
    ru: "забронировать фотографа в Стамбуле",
    de: "fotograf istanbul buchen",
    fr: "réserver photographe istanbul",
    es: "reservar fotógrafo estambul",
    ro: "rezervă fotograf istanbul",
  },
  blog: {
    en: "istanbul photography guide",
    ru: "гид по фотосессиям в Стамбуле",
    de: "istanbul fotografie guide",
    fr: "guide photo istanbul",
    es: "guía fotografía estambul",
    ro: "ghid fotografie istanbul",
  },
};

const CORE_PAGE_SECONDARY_KEYPHRASES: Record<
  string,
  Record<string, string[]>
> = {
  home: {
    en: [
      "istanbul photoshoot",
      "rooftop photoshoot istanbul",
      "flying dress istanbul",
    ],
    ru: [
      "фотосессия в Стамбуле",
      "фотосессия на крыше в Стамбуле",
      "летящее платье Стамбул",
    ],
    de: [
      "istanbul fotoshooting",
      "rooftop fotoshooting istanbul",
      "flying dress istanbul",
    ],
    fr: [
      "séance photo istanbul",
      "shooting rooftop istanbul",
      "robe volante istanbul",
    ],
    es: [
      "sesión de fotos en estambul",
      "fotos azotea estambul",
      "vestido volador estambul",
    ],
    ro: [
      "ședință foto istanbul",
      "ședință foto pe acoperiș istanbul",
      "flying dress istanbul",
    ],
  },
};

function detectPlatform(url: string): string {
  const lower = url.toLowerCase();
  if (lower.includes("instagram.com")) return "instagram";
  if (lower.includes("facebook.com")) return "facebook";
  if (lower.includes("youtube.com")) return "youtube";
  if (lower.includes("tiktok.com")) return "tiktok";
  if (lower.includes("pinterest.com")) return "pinterest";
  if (lower.includes("linkedin.com")) return "linkedin";
  if (lower.includes("tripadvisor.")) return "tripadvisor";
  if (lower.includes("getyourguide.")) return "getyourguide";
  if (lower.includes("trustindex.")) return "trustindex";
  return "website";
}

export function buildDefaultSiteAuthor(
  baseUrl: string,
  locale: string,
): NonNullable<ContentAnalysisInput["author"]> {
  const aboutSlug = CORE_PAGE_LOCALIZED_SLUGS.about?.[locale] || "about";
  const profiles = getBrandSocialProfiles().map((url) => ({
    platform: detectPlatform(url),
    url,
  }));

  return {
    name: "Uğur Cankurt",
    url: `${baseUrl}/${locale}/${aboutSlug}`,
    jobTitle: "Founder & Lead Portrait Photographer",
    bio: "Istanbul-based portrait, couple, and editorial photographer shooting across Sultanahmet, Galata, Ortaköy, and private Süleymaniye rooftops since 2011.",
    knowsAbout: [
      "Istanbul Portrait Photography",
      "Flying Dress Rooftop Photoshoots",
      "Couple & Honeymoon Photography",
      "Surprise Marriage Proposal Photography",
      "Editorial Travel Photography",
    ],
    worksFor: {
      name: "Istanbul Portrait",
      url: baseUrl,
      logo: `${baseUrl}/storage/pages/site-assets/istanbul-portrait-logo-dark.webp`,
    },
    publications: BRAND_PRESS_FEATURES.map((f) => ({
      title: f.headline,
      url: f.url,
      publisher: f.publisherName,
    })),
    credentials: [
      {
        name: "Professional Portrait & Editorial Photographer",
        issuer: "Istanbul Portrait Studio",
        dateObtained: "2011",
      },
    ],
    yearsOfExperience: 15,
    socialProfiles: profiles,
  };
}

export function getDefaultCorePageKeyphrase(
  slug: string,
  locale: string,
): string {
  return (
    CORE_PAGE_DEFAULT_KEYPHRASES[slug]?.[locale] ||
    CORE_PAGE_DEFAULT_KEYPHRASES[slug]?.en ||
    ""
  );
}

export function getDefaultCorePageSecondaryKeyphrases(
  slug: string,
  locale: string,
): string[] {
  return (
    CORE_PAGE_SECONDARY_KEYPHRASES[slug]?.[locale] ||
    CORE_PAGE_SECONDARY_KEYPHRASES[slug]?.en ||
    []
  );
}

function escapeHtmlText(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function pickLocalizedText(
  map: Record<string, string | undefined> | null | undefined,
  locale: string,
): string {
  if (!map) return "";
  return (map[locale] || map.en || "").trim();
}

function pickLocalizedArray(
  map: Record<string, string[] | undefined> | null | undefined,
  locale: string,
): string[] {
  if (!map) return [];
  const val = map[locale] ?? map.en;
  return Array.isArray(val) ? val.filter(Boolean) : [];
}

/**
 * Converts a Supabase BlogPost into a ContentAnalysisInput.
 */
export function buildBlogAnalysisInput(
  post: BlogPostWithAllTranslations,
  locale: string,
  baseUrl: string,
  blogParentSegment: string,
  overrides?: {
    focusKeyphrase?: string;
    expectedIntent?: ExpectedIntent;
    previouslyUsedKeyphrases?: Array<{ keyphrase: string; postTitle: string }>;
  },
): {
  input: ContentAnalysisInput & { contentFormat: "markdown" };
  path: string;
  editHref: string;
  label: string;
} {
  const trans =
    post.translations?.[locale as keyof typeof post.translations] ||
    post.translations?.en;
  const slug = trans?.slug || post.id;
  const title = trans?.title || "";
  const metaDescription = trans?.meta_description || trans?.excerpt || "";
  const keywords = Array.isArray(trans?.meta_keywords)
    ? trans.meta_keywords.filter(Boolean)
    : [];
  const focusKeyphrase = overrides?.focusKeyphrase?.trim() || keywords[0] || "";
  const secondaryKeyphrases = keywords.filter(
    (k) => k.toLowerCase() !== focusKeyphrase.toLowerCase(),
  );
  const path = `/${locale}/${blogParentSegment}/${slug}`;
  const canonicalUrl = `${baseUrl}${path}`;

  const rawContent = trans?.content || "";
  const hasH1 = /^#\s+/m.test(rawContent) || /<h1\b/i.test(rawContent);
  const contentWithTitle =
    title && !hasH1 ? `# ${title}\n\n${rawContent}` : rawContent;

  const images = post.featured_image
    ? [{ src: post.featured_image, alt: title }]
    : undefined;

  return {
    path,
    editHref: `/admin/dashboard/blog/${post.id}`,
    label: title || slug,
    input: {
      title,
      metaDescription,
      content: contentWithTitle,
      contentFormat: "markdown",
      focusKeyphrase,
      secondaryKeyphrases,
      expectedIntent: overrides?.expectedIntent,
      slug,
      locale,
      canonicalUrl,
      siteUrl: baseUrl,
      images,
      publishDate: post.published_at || post.created_at,
      modifiedDate: post.updated_at || post.published_at || post.created_at,
      previouslyUsedKeyphrases: overrides?.previouslyUsedKeyphrases,
      author: buildDefaultSiteAuthor(baseUrl, locale),
    },
  };
}

/**
 * Converts a Supabase PackageDB into a ContentAnalysisInput.
 */
export function buildPackageAnalysisInput(
  pkg: PackageDB,
  locale: string,
  baseUrl: string,
  packagesParentSegment: string,
  overrides?: {
    focusKeyphrase?: string;
    expectedIntent?: ExpectedIntent;
  },
): {
  input: ContentAnalysisInput & { contentFormat: "html" };
  path: string;
  editHref: string;
  label: string;
} {
  const title = pickLocalizedText(pkg.title, locale);
  const description = pickLocalizedText(pkg.description, locale);
  const metaDescription =
    pickLocalizedText(pkg.meta_description, locale) || description;
  const duration = pickLocalizedText(pkg.duration, locale);
  const features = pickLocalizedArray(pkg.features, locale);
  const keywords = pickLocalizedArray(pkg.meta_keywords, locale);
  const focusKeyphrase = overrides?.focusKeyphrase?.trim() || keywords[0] || "";
  const secondaryKeyphrases = keywords.filter(
    (k) => k.toLowerCase() !== focusKeyphrase.toLowerCase(),
  );
  const localSlug = resolveEntityLocalizedSlug(pkg, locale);
  const path = `/${locale}/${packagesParentSegment}/${localSlug}`;
  const canonicalUrl = `${baseUrl}${path}`;

  const htmlParts = [
    title ? `<h1>${escapeHtmlText(title)}</h1>` : "",
    description ? `<p>${escapeHtmlText(description)}</p>` : "",
    duration
      ? `<h2>Package Details</h2><p>Duration: ${escapeHtmlText(duration)}. Price: €${pkg.price}. Locations: ${pkg.locations}.</p>`
      : "",
    features.length > 0
      ? `<h2>What's Included</h2><ul>${features.map((f) => `<li>${escapeHtmlText(f)}</li>`).join("")}</ul>`
      : "",
    pkg.cover_image
      ? `<img src="${escapeHtmlText(pkg.cover_image)}" alt="${escapeHtmlText(title)}" />`
      : "",
    ...(pkg.gallery_images || []).map(
      (img, idx) =>
        `<img src="${escapeHtmlText(img)}" alt="${escapeHtmlText(`${title} photo ${idx + 1}`)}" />`,
    ),
    `<p><a href="/${locale}/${packagesParentSegment}">All packages</a></p>`,
  ].filter(Boolean);

  return {
    path,
    editHref: `/admin/dashboard/packages/${pkg.id}`,
    label: title || pkg.slug,
    input: {
      title,
      metaDescription,
      content: htmlParts.join("\n"),
      contentFormat: "html",
      focusKeyphrase,
      secondaryKeyphrases,
      expectedIntent: overrides?.expectedIntent ?? "transactional",
      slug: localSlug,
      locale,
      canonicalUrl,
      siteUrl: baseUrl,
      modifiedDate: pkg.updated_at || pkg.created_at,
      author: buildDefaultSiteAuthor(baseUrl, locale),
    },
  };
}

/**
 * Converts a Supabase LocationDB into a ContentAnalysisInput.
 */
export function buildLocationAnalysisInput(
  loc: LocationDB,
  locale: string,
  baseUrl: string,
  locationsParentSegment: string,
  overrides?: {
    focusKeyphrase?: string;
    expectedIntent?: ExpectedIntent;
  },
): {
  input: ContentAnalysisInput & { contentFormat: "html" };
  path: string;
  editHref: string;
  label: string;
} {
  const title = pickLocalizedText(loc.title, locale);
  const description = pickLocalizedText(loc.description, locale);
  const bestTime = pickLocalizedText(loc.best_time, locale);
  const tips = pickLocalizedArray(loc.photography_tips, locale);
  const focusKeyphrase =
    overrides?.focusKeyphrase?.trim() || `${title} photoshoot`.trim();
  const localSlug = resolveEntityLocalizedSlug(loc, locale);
  const path = `/${locale}/${locationsParentSegment}/${localSlug}`;
  const canonicalUrl = `${baseUrl}${path}`;

  const htmlParts = [
    title ? `<h1>${escapeHtmlText(title)}</h1>` : "",
    description ? `<p>${escapeHtmlText(description)}</p>` : "",
    bestTime
      ? `<h2>Best Time to Visit</h2><p>${escapeHtmlText(bestTime)}</p>`
      : "",
    tips.length > 0
      ? `<h2>Photography Tips</h2><ul>${tips.map((tip) => `<li>${escapeHtmlText(tip)}</li>`).join("")}</ul>`
      : "",
    loc.cover_image
      ? `<img src="${escapeHtmlText(loc.cover_image)}" alt="${escapeHtmlText(title)}" />`
      : "",
    ...(loc.gallery_images || []).map(
      (img, idx) =>
        `<img src="${escapeHtmlText(img)}" alt="${escapeHtmlText(`${title} photography ${idx + 1}`)}" />`,
    ),
    `<p><a href="/${locale}/${locationsParentSegment}">All Istanbul photoshoot locations</a></p>`,
  ].filter(Boolean);

  return {
    path,
    editHref: `/admin/dashboard/locations/${loc.id}`,
    label: title || loc.slug,
    input: {
      title,
      metaDescription: description.slice(0, 160),
      content: htmlParts.join("\n"),
      contentFormat: "html",
      focusKeyphrase,
      secondaryKeyphrases: loc.tags || [],
      expectedIntent: overrides?.expectedIntent ?? "informational",
      slug: localSlug,
      locale,
      canonicalUrl,
      siteUrl: baseUrl,
      modifiedDate: loc.updated_at || loc.created_at,
      author: buildDefaultSiteAuthor(baseUrl, locale),
    },
  };
}

/**
 * Converts a Supabase PageDB (core page) into a ContentAnalysisInput.
 */
export function buildCorePageAnalysisInput(
  page: PageDB,
  locale: string,
  baseUrl: string,
  overrides?: {
    focusKeyphrase?: string;
    expectedIntent?: ExpectedIntent;
  },
): {
  input: ContentAnalysisInput & { contentFormat: "html" };
  path: string;
  editHref: string;
  label: string;
} {
  const title = pickLocalizedText(page.title, locale);
  const subtitle = pickLocalizedText(page.subtitle, locale);
  const isHome = page.slug === "home";
  const pageSegment = isHome
    ? ""
    : getCorePageSegment(page, locale) || page.slug;
  const path = isHome ? `/${locale}` : `/${locale}/${pageSegment}`;
  const canonicalUrl = `${baseUrl}${path}`;

  const sections = Array.isArray(page.content?.sections)
    ? page.content.sections
    : [];
  const faqs = Array.isArray(page.content?.faqs) ? page.content.faqs : [];
  const aboutObj = page.content?.about;
  const aboutDesc = pickLocalizedText(aboutObj?.description, locale);
  const highlights = Array.isArray(aboutObj?.highlights)
    ? aboutObj.highlights
    : [];

  const htmlParts: string[] = [];
  if (title) htmlParts.push(`<h1>${escapeHtmlText(title)}</h1>`);
  if (subtitle) htmlParts.push(`<p>${escapeHtmlText(subtitle)}</p>`);
  if (aboutDesc) htmlParts.push(`<p>${escapeHtmlText(aboutDesc)}</p>`);

  for (const s of sections) {
    const sTitle = pickLocalizedText(s?.title, locale);
    const sDesc = pickLocalizedText(s?.description, locale);
    if (sTitle) htmlParts.push(`<h2>${escapeHtmlText(sTitle)}</h2>`);
    if (sDesc) htmlParts.push(`<p>${escapeHtmlText(sDesc)}</p>`);
  }

  for (const h of highlights) {
    const hTitle = pickLocalizedText(h?.title, locale);
    const hDesc = pickLocalizedText(h?.description, locale);
    if (hTitle) htmlParts.push(`<h3>${escapeHtmlText(hTitle)}</h3>`);
    if (hDesc) htmlParts.push(`<p>${escapeHtmlText(hDesc)}</p>`);
  }

  if (faqs.length > 0) {
    htmlParts.push("<h2>Frequently Asked Questions</h2>");
    for (const faq of faqs) {
      const q = pickLocalizedText(faq?.question, locale);
      const a = pickLocalizedText(faq?.answer, locale);
      if (q) htmlParts.push(`<h3>${escapeHtmlText(q)}</h3>`);
      if (a) htmlParts.push(`<p>${escapeHtmlText(a)}</p>`);
    }
  }

  if (page.cover_image) {
    htmlParts.push(
      `<img src="${escapeHtmlText(page.cover_image)}" alt="${escapeHtmlText(title || page.slug)}" />`,
    );
  }

  const focusKeyphrase =
    overrides?.focusKeyphrase?.trim() ||
    getDefaultCorePageKeyphrase(page.slug, locale);

  return {
    path,
    editHref: `/admin/dashboard/pages/${page.slug}`,
    label: title || page.slug,
    input: {
      title,
      metaDescription: subtitle.slice(0, 160),
      content: htmlParts.join("\n"),
      contentFormat: "html",
      focusKeyphrase,
      secondaryKeyphrases: getDefaultCorePageSecondaryKeyphrases(
        page.slug,
        locale,
      ),
      contentCategory: "Portrait Photography",
      expectedIntent: overrides?.expectedIntent,
      slug: pageSegment,
      locale,
      canonicalUrl,
      siteUrl: baseUrl,
      modifiedDate: page.updated_at || page.created_at,
      author: buildDefaultSiteAuthor(baseUrl, locale),
    },
  };
}
