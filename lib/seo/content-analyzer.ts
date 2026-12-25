import {
  type AnalysisResult,
  analyzeContent,
  type CheckId,
  type ContentAnalysisInput,
  type ContentAnalysisOutput,
  detectIntent,
  type IntentResult,
} from "@power-seo/content-analysis";
import { routing } from "@/i18n/routing";
import { CORE_PAGE_LOCALIZED_SLUGS } from "@/lib/core-page-slugs";
import { looksLikeHtml, markdownToHtml } from "./markdown-to-html";

export type SeoCheckCategory =
  | "core"
  | "readability"
  | "eeat"
  | "intent"
  | "aeo";

export type SeoEntityType = "page" | "package" | "location" | "blog" | "url";

export type SeoPageProfile = "article" | "service";

export type SeoHealthBand = "good" | "ok" | "poor";

export interface SeoCategorySummary {
  id: SeoCheckCategory;
  label: string;
  score: number;
  maxScore: number;
  percent: number;
  good: number;
  ok: number;
  poor: number;
  na: number;
}

export interface SiteSeoAnalysisResult {
  score: number;
  maxScore: number;
  percent: number;
  band: SeoHealthBand;
  wordCount: number;
  locale: string;
  pageProfile: SeoPageProfile;
  disabledEnglishOnlyChecks: boolean;
  realH1Count: number;
  intent: IntentResult | null;
  statusCounts: {
    good: number;
    ok: number;
    poor: number;
    na: number;
  };
  categories: SeoCategorySummary[];
  results: AnalysisResult[];
  recommendations: string[];
  normalizedInput: {
    title: string;
    metaDescription: string;
    focusKeyphrase: string;
    slug: string;
    canonicalUrl: string;
    contentLength: number;
    internalLinkCount: number;
    externalLinkCount: number;
    imageCount: number;
  };
}

export interface AnalyzableEntitySummary {
  key: string;
  id: string;
  type: Exclude<SeoEntityType, "url">;
  label: string;
  locale: string;
  path: string;
  editHref: string;
  status: string;
  title: string;
  metaDescription: string;
  focusKeyphrase: string;
  secondaryKeyphrases: string[];
  canonicalUrl: string;
  score: number;
  maxScore: number;
  percent: number;
  band: SeoHealthBand;
  wordCount: number;
  poorCount: number;
  okCount: number;
  goodCount: number;
  hasMissingMeta: boolean;
  hasCannibalization: boolean;
  topRecommendations: string[];
  updatedAt?: string | null;
}

/**
 * Checks that rely on English dictionaries/syllable rules/phrase regexes and
 * produce false negatives on Russian, Spanish, French, German, or Romanian content.
 */
export const ENGLISH_ONLY_CHECK_IDS: CheckId[] = [
  "transition-words",
  "word-complexity",
  "inclusive-language",
  "title-sentiment",
  "title-power-word",
  "headline-analyzer",
  "eeat-experience-depth",
  "eeat-technical-vocabulary",
  "eeat-multimedia-evidence",
  "intent-modifier-analysis",
  "intent-multi-detection",
  "intent-content-alignment",
  "intent-title-match",
  "intent-meta-match",
  "intent-heading-match",
  "intent-opening-match",
  "intent-conclusion-match",
  "intent-commercial-elements",
  "intent-signal-density",
  "intent-signal-distribution",
  "intent-cta-alignment",
  "intent-satisfaction-score",
  "intent-funnel-position",
  "aeo-fact-density",
  "aeo-citation-readiness",
];

/**
 * Checks built for YMYL/editorial blog articles that produce false positives
 * on commercial homepages, service/package pages, and location landing pages.
 */
export const ARTICLE_ONLY_CHECK_IDS: CheckId[] = [
  "eeat-original-research",
  "eeat-case-study-patterns",
  "eeat-expert-hedging",
  "eeat-methodology-transparency",
  "eeat-editorial-review",
  "eeat-source-quality",
  "eeat-correction-policy",
  "eeat-ymyl-compliance",
  "eeat-ymyl-multiplier",
  "aeo-tldr-summary",
  "aeo-direct-answer",
  "table-of-contents",
];

export const HOMEPAGE_SKIP_CHECK_IDS: CheckId[] = [
  "keyphrase-slug",
  "url-length",
];

const CATEGORY_LABELS: Record<SeoCheckCategory, string> = {
  core: "Core SEO",
  readability: "Readability",
  eeat: "E-E-A-T & Trust",
  intent: "Search Intent",
  aeo: "AEO (AI Answers)",
};

const DEFAULT_SITE_URL = "https://istanbulportrait.com";

export function getCheckCategory(id: string): SeoCheckCategory {
  if (id.startsWith("aeo-")) return "aeo";
  if (id.startsWith("intent-")) return "intent";
  if (id.startsWith("eeat-")) return "eeat";
  if (
    id === "paragraph-length" ||
    id === "sentence-length" ||
    id === "subheading-distribution" ||
    id === "transition-words" ||
    id === "word-complexity" ||
    id === "inclusive-language" ||
    id === "text-presence"
  ) {
    return "readability";
  }
  return "core";
}

export function getScoreBand(percent: number): SeoHealthBand {
  if (percent >= 70) return "good";
  if (percent >= 45) return "ok";
  return "poor";
}

export function countWordsFromHtml(html: string): number {
  const plain = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!plain) return 0;
  return plain.split(/\s+/).length;
}

export function extractLinksFromHtml(
  html: string,
  baseUrl: string,
): { internalLinks: string[]; externalLinks: string[] } {
  const internal = new Set<string>();
  const external = new Set<string>();
  let host = "";
  try {
    host = new URL(baseUrl).hostname.toLowerCase();
  } catch {
    host = "istanbulportrait.com";
  }

  const hrefRegex = /<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi;
  let match: RegExpExecArray | null = hrefRegex.exec(html);
  while (match !== null) {
    const rawHref = (match[1] ?? match[2] ?? match[3] ?? "").trim();
    if (
      rawHref &&
      !rawHref.startsWith("#") &&
      !rawHref.startsWith("mailto:") &&
      !rawHref.startsWith("tel:") &&
      !rawHref.startsWith("javascript:")
    ) {
      if (rawHref.startsWith("/") && !rawHref.startsWith("//")) {
        internal.add(rawHref);
      } else {
        try {
          const parsed = new URL(rawHref, baseUrl);
          if (parsed.hostname.toLowerCase() === host) {
            internal.add(parsed.href);
          } else {
            external.add(parsed.href);
          }
        } catch {
          // Ignore malformed URLs
        }
      }
    }
    match = hrefRegex.exec(html);
  }

  return {
    internalLinks: Array.from(internal),
    externalLinks: Array.from(external),
  };
}

export function extractImagesFromHtml(
  html: string,
): Array<{ src: string; alt?: string }> {
  const images: Array<{ src: string; alt?: string }> = [];
  const imgRegex = /<img\b([^>]*)>/gi;
  let match: RegExpExecArray | null = imgRegex.exec(html);
  while (match !== null) {
    const attrs = match[1] ?? "";
    const srcMatch = attrs.match(
      /\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i,
    );
    const altMatch = attrs.match(/\balt\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    const src = (srcMatch?.[1] ?? srcMatch?.[2] ?? srcMatch?.[3] ?? "").trim();
    if (src) {
      images.push({
        src,
        alt: altMatch?.[1] ?? altMatch?.[2] ?? "",
      });
    }
    match = imgRegex.exec(html);
  }
  return images;
}

export interface RunSiteAnalysisOptions {
  disabledChecks?: CheckId[];
  respectLocaleChecks?: boolean;
  pageProfile?: SeoPageProfile;
}

/**
 * Count actual `<h1>` tags inside HTML content (excluding `<title>` meta tag).
 */
function countRealH1Tags(html: string): number {
  const matches = html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/gi);
  return matches ? matches.length : 0;
}

/**
 * Pure client- and server-safe wrapper around `@power-seo/content-analysis`.
 */
export function runSiteContentAnalysis(
  rawInput: ContentAnalysisInput & {
    contentFormat?: "auto" | "html" | "markdown";
  },
  options: RunSiteAnalysisOptions = {},
): SiteSeoAnalysisResult {
  const locale = (rawInput.locale || "en").toLowerCase();
  const siteUrl = (rawInput.siteUrl || DEFAULT_SITE_URL).replace(/\/+$/, "");
  const contentFormat = rawInput.contentFormat || "auto";
  const pageProfile: SeoPageProfile = options.pageProfile ?? "article";

  const htmlContent =
    contentFormat === "html"
      ? rawInput.content
      : contentFormat === "markdown"
        ? markdownToHtml(rawInput.content)
        : looksLikeHtml(rawInput.content)
          ? rawInput.content
          : markdownToHtml(rawInput.content);

  const extractedLinks = extractLinksFromHtml(htmlContent, siteUrl);
  const extractedImages = extractImagesFromHtml(htmlContent);

  const internalLinks =
    rawInput.internalLinks && rawInput.internalLinks.length > 0
      ? rawInput.internalLinks
      : extractedLinks.internalLinks;
  const externalLinks =
    rawInput.externalLinks && rawInput.externalLinks.length > 0
      ? rawInput.externalLinks
      : extractedLinks.externalLinks;
  const images =
    rawInput.images && rawInput.images.length > 0
      ? rawInput.images
      : extractedImages;

  const respectLocaleChecks = options.respectLocaleChecks ?? true;
  const disabledEnglishOnlyChecks = respectLocaleChecks && locale !== "en";
  const isHomepage = !rawInput.slug || rawInput.slug.trim() === "";
  const disabledChecks: CheckId[] = Array.from(
    new Set([
      ...(options.disabledChecks ?? []),
      ...(disabledEnglishOnlyChecks ? ENGLISH_ONLY_CHECK_IDS : []),
      ...(pageProfile === "service" ? ARTICLE_ONLY_CHECK_IDS : []),
      ...(isHomepage ? HOMEPAGE_SKIP_CHECK_IDS : []),
    ]),
  );

  // Separate adjacent tags with a single space only when parsing text stats
  // would otherwise merge badge/heading words (e.g. `Popular` + `Christmas`).
  const spacedHtmlContent = htmlContent.replace(/>\s*</g, "> <");

  const preparedInput: ContentAnalysisInput = {
    ...rawInput,
    locale,
    siteUrl,
    content: spacedHtmlContent,
    internalLinks,
    externalLinks,
    images,
    privacyPolicyUrl:
      rawInput.privacyPolicyUrl ||
      `${siteUrl}/${locale}/${CORE_PAGE_LOCALIZED_SLUGS.privacy?.[locale] || "privacy"}`,
  };

  const output: ContentAnalysisOutput = analyzeContent(preparedInput, {
    disabledChecks,
  });

  // Fix `@power-seo/content-analysis` bug where both `checkSingleH1` and
  // `checkHeadingStructure` prepend `input.title` (`<title>` meta tag) as a
  // fake <h1>, causing real pages with 1 <h1> to falsely report "Found 2 H1".
  const realH1Count = countRealH1Tags(htmlContent);
  const hasSubheadings = /<h[2-6]\b[^>]*>/i.test(htmlContent);
  let adjustedScore = output.score;
  let adjustedMaxScore = output.maxScore;
  const adjustedResults = output.results.map((r) => {
    if (r.id === "heading-structure") {
      if (realH1Count === 1 && /\b2\s+H1\b/i.test(r.description)) {
        const prevScore = r.score;
        const prevMax = r.maxScore;
        const next: AnalysisResult = hasSubheadings
          ? {
              ...r,
              status: "good",
              score: r.maxScore || 5,
              description:
                "Heading hierarchy is valid with 1 H1 and structured subheadings.",
            }
          : {
              ...r,
              status: "ok",
              score: Math.min(3, r.maxScore || 5),
              description:
                "Found 1 H1 tag, but no H2–H6 subheadings detected. Add subheadings for scannability.",
            };
        adjustedScore += next.score - prevScore;
        adjustedMaxScore += next.maxScore - prevMax;
        return next;
      }
      return r;
    }
    if (r.id !== "single-h1") return r;
    const prevScore = r.score;
    const prevMax = r.maxScore;
    let next: AnalysisResult;
    if (realH1Count === 1) {
      next = {
        ...r,
        status: "good",
        score: r.maxScore || 5,
        description: "Found exactly 1 H1 tag in the page DOM.",
      };
    } else if (realH1Count === 0) {
      next = {
        ...r,
        status: "poor",
        score: 0,
        description: "No H1 tag found in the page body. Add one clear H1.",
      };
    } else {
      next = {
        ...r,
        status: "poor",
        score: 0,
        description: `Found ${realH1Count} real H1 tags in the page DOM. Use exactly one H1 per page.`,
      };
    }
    adjustedScore += next.score - prevScore;
    adjustedMaxScore += next.maxScore - prevMax;
    return next;
  });

  const adjustedRecommendations =
    realH1Count === 1
      ? output.recommendations.filter((rec) => !/H1 heading/i.test(rec))
      : output.recommendations;

  const statusCounts = { good: 0, ok: 0, poor: 0, na: 0 };
  const categoryMap = new Map<SeoCheckCategory, SeoCategorySummary>();
  (
    ["core", "readability", "eeat", "intent", "aeo"] as SeoCheckCategory[]
  ).forEach((cat) => {
    categoryMap.set(cat, {
      id: cat,
      label: CATEGORY_LABELS[cat],
      score: 0,
      maxScore: 0,
      percent: 0,
      good: 0,
      ok: 0,
      poor: 0,
      na: 0,
    });
  });

  for (const r of adjustedResults) {
    statusCounts[r.status] += 1;
    const cat = categoryMap.get(getCheckCategory(r.id));
    if (!cat) continue;
    cat[r.status] += 1;
    if (r.status !== "na") {
      cat.score += r.score;
      cat.maxScore += r.maxScore;
    }
  }

  const categories = Array.from(categoryMap.values()).map((cat) => ({
    ...cat,
    percent:
      cat.maxScore > 0 ? Math.round((cat.score / cat.maxScore) * 100) : 0,
  }));

  const percent =
    adjustedMaxScore > 0
      ? Math.round((adjustedScore / adjustedMaxScore) * 100)
      : 0;

  let intent: IntentResult | null = null;
  if (rawInput.focusKeyphrase?.trim()) {
    try {
      intent = detectIntent(rawInput.focusKeyphrase.trim());
    } catch {
      intent = null;
    }
  }

  return {
    score: adjustedScore,
    maxScore: adjustedMaxScore,
    percent,
    band: getScoreBand(percent),
    wordCount: countWordsFromHtml(spacedHtmlContent),
    locale,
    pageProfile,
    disabledEnglishOnlyChecks,
    realH1Count,
    intent,
    statusCounts,
    categories,
    results: adjustedResults,
    recommendations: adjustedRecommendations,
    normalizedInput: {
      title: rawInput.title || "",
      metaDescription: rawInput.metaDescription || "",
      focusKeyphrase: rawInput.focusKeyphrase || "",
      slug: rawInput.slug || "",
      canonicalUrl: rawInput.canonicalUrl || "",
      contentLength: spacedHtmlContent.length,
      internalLinkCount: internalLinks.length,
      externalLinkCount: externalLinks.length,
      imageCount: images.length,
    },
  };
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'");
}

/**
 * Extracts structured `author` metadata from JSON-LD `<script type="application/ld+json">`
 * blocks so `@power-seo/content-analysis` E-E-A-T checks evaluate real page schema.
 */
function extractAuthorFromJsonLd(rawHtml: string): {
  author?: ContentAnalysisInput["author"];
  publishDate?: string;
  modifiedDate?: string;
} {
  const scriptRegex =
    /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  const nodes: Array<Record<string, unknown>> = [];

  const collectNodes = (value: unknown) => {
    if (!value) return;
    if (Array.isArray(value)) {
      for (const item of value) collectNodes(item);
      return;
    }
    if (typeof value === "object") {
      const rec = value as Record<string, unknown>;
      if (Array.isArray(rec["@graph"])) {
        collectNodes(rec["@graph"]);
      } else {
        nodes.push(rec);
      }
    }
  };

  let match: RegExpExecArray | null = scriptRegex.exec(rawHtml);
  while (match !== null) {
    try {
      const parsed = JSON.parse((match[1] || "").trim());
      collectNodes(parsed);
    } catch {
      // Ignore malformed JSON-LD blocks
    }
    match = scriptRegex.exec(rawHtml);
  }

  if (nodes.length === 0) return {};

  const orgNode = nodes.find((n) => {
    const t = String(n["@type"] || "");
    return t === "Organization" || t === "LocalBusiness" || t === "Person";
  });
  const founderObj =
    orgNode?.founder && typeof orgNode.founder === "object"
      ? (orgNode.founder as Record<string, unknown>)
      : undefined;
  const authorObj = nodes.find((n) => String(n["@type"] || "") === "Person");

  const primary = founderObj || authorObj || orgNode;
  if (!primary) {
    return {
      publishDate: extractDateFromNodes(nodes, "datePublished"),
      modifiedDate: extractDateFromNodes(nodes, "dateModified"),
    };
  }

  const sameAs = [
    ...(Array.isArray(primary.sameAs) ? primary.sameAs : []),
    ...(Array.isArray(orgNode?.sameAs) ? orgNode.sameAs : []),
  ].filter((v): v is string => typeof v === "string" && v.length > 0);

  const imageVal = primary.image || orgNode?.logo;
  const imageUrl =
    typeof imageVal === "string"
      ? imageVal
      : imageVal &&
          typeof imageVal === "object" &&
          typeof (imageVal as Record<string, unknown>).url === "string"
        ? String((imageVal as Record<string, unknown>).url)
        : undefined;

  const name =
    typeof primary.name === "string" && primary.name.trim()
      ? primary.name.trim()
      : typeof orgNode?.name === "string"
        ? orgNode.name.trim()
        : "";

  if (!name) {
    return {
      publishDate: extractDateFromNodes(nodes, "datePublished"),
      modifiedDate: extractDateFromNodes(nodes, "dateModified"),
    };
  }

  const detectPlatform = (profileUrl: string): string => {
    try {
      const host = new URL(profileUrl).hostname.toLowerCase();
      if (host.includes("instagram")) return "instagram";
      if (host.includes("facebook")) return "facebook";
      if (host.includes("linkedin")) return "linkedin";
      if (host.includes("youtube")) return "youtube";
      if (host.includes("tiktok")) return "tiktok";
      if (host.includes("trustpilot")) return "trustpilot";
      if (host.includes("twitter") || host === "x.com") return "twitter";
      return host.replace(/^www\./, "").split(".")[0] || "website";
    } catch {
      return "website";
    }
  };

  const uniqueSameAs = Array.from(new Set(sameAs));
  const orgLogoUrl =
    typeof orgNode?.logo === "string"
      ? orgNode.logo
      : orgNode?.logo &&
          typeof orgNode.logo === "object" &&
          typeof (orgNode.logo as Record<string, unknown>).url === "string"
        ? String((orgNode.logo as Record<string, unknown>).url)
        : undefined;

  const rawSubjectOf = [
    ...(Array.isArray(primary.subjectOf) ? primary.subjectOf : []),
    ...(Array.isArray(orgNode?.subjectOf) ? orgNode.subjectOf : []),
  ];
  const publications = rawSubjectOf
    .filter((item): item is Record<string, unknown> =>
      Boolean(item && typeof item === "object"),
    )
    .map((item) => ({
      title: String(item.headline || item.name || "").trim(),
      url: typeof item.url === "string" ? item.url : undefined,
      publisher:
        item.publisher &&
        typeof item.publisher === "object" &&
        typeof (item.publisher as Record<string, unknown>).name === "string"
          ? String((item.publisher as Record<string, unknown>).name)
          : undefined,
    }))
    .filter((p) => p.title.length > 0);

  const rawCredentials = Array.isArray(primary.hasCredential)
    ? primary.hasCredential
    : [];
  const credentials = rawCredentials
    .filter((item): item is Record<string, unknown> =>
      Boolean(item && typeof item === "object"),
    )
    .map((item) => ({
      name: String(item.name || "").trim(),
      issuer:
        item.recognizedBy &&
        typeof item.recognizedBy === "object" &&
        typeof (item.recognizedBy as Record<string, unknown>).name === "string"
          ? String((item.recognizedBy as Record<string, unknown>).name)
          : undefined,
      dateObtained:
        typeof item.dateCreated === "string" ? item.dateCreated : "2011",
    }))
    .filter((c) => c.name.length > 0);

  return {
    author: {
      name,
      url:
        typeof primary.url === "string"
          ? primary.url
          : typeof orgNode?.url === "string"
            ? orgNode.url
            : undefined,
      jobTitle:
        typeof primary.jobTitle === "string" ? primary.jobTitle : undefined,
      bio:
        typeof primary.description === "string"
          ? primary.description
          : typeof orgNode?.description === "string"
            ? orgNode.description
            : undefined,
      knowsAbout: Array.isArray(primary.knowsAbout)
        ? primary.knowsAbout.filter(
            (topic): topic is string =>
              typeof topic === "string" && topic.trim().length > 0,
          )
        : undefined,
      image: imageUrl,
      worksFor:
        typeof orgNode?.name === "string"
          ? {
              name: orgNode.name,
              url: typeof orgNode.url === "string" ? orgNode.url : undefined,
              logo: orgLogoUrl,
            }
          : undefined,
      publications: publications.length > 0 ? publications : undefined,
      credentials: credentials.length > 0 ? credentials : undefined,
      yearsOfExperience: 15,
      socialProfiles:
        uniqueSameAs.length > 0
          ? uniqueSameAs.map((u) => ({ platform: detectPlatform(u), url: u }))
          : undefined,
    },
    publishDate: extractDateFromNodes(nodes, "datePublished"),
    modifiedDate: extractDateFromNodes(nodes, "dateModified"),
  };
}

function extractDateFromNodes(
  nodes: Array<Record<string, unknown>>,
  field: "datePublished" | "dateModified",
): string | undefined {
  for (const node of nodes) {
    const val = node[field];
    if (typeof val === "string" && val.trim().length > 0) {
      return val.trim();
    }
  }
  return undefined;
}

function extractMetaContent(rawHtml: string, key: string): string | undefined {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const m1 = rawHtml.match(
    new RegExp(
      `<meta\\b[^>]*(?:property|name)=["']${escaped}["'][^>]*content=["']([^"']*)["'][^>]*>`,
      "i",
    ),
  );
  if (m1?.[1]?.trim()) return m1[1].trim();
  const m2 = rawHtml.match(
    new RegExp(
      `<meta\\b[^>]*content=["']([^"']*)["'][^>]*(?:property|name)=["']${escaped}["'][^>]*>`,
      "i",
    ),
  );
  return m2?.[1]?.trim() || undefined;
}

/**
 * Extracts SEO-relevant fields and main body HTML from a full rendered page HTML document.
 */
export function extractHtmlForSeoAnalysis(
  rawHtml: string,
  pageUrl: string,
  baseUrl: string,
): ContentAnalysisInput {
  const titleMatch = rawHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = decodeHtmlEntities(titleMatch?.[1]?.trim() || "");

  const metaDescMatch =
    rawHtml.match(
      /<meta\b[^>]*name=["']description["'][^>]*content=["']([^"']*)["'][^>]*>/i,
    ) ||
    rawHtml.match(
      /<meta\b[^>]*content=["']([^"']*)["'][^>]*name=["']description["'][^>]*>/i,
    );
  const metaDescription = decodeHtmlEntities(metaDescMatch?.[1]?.trim() || "");

  const canonicalMatch =
    rawHtml.match(
      /<link\b[^>]*rel=["']canonical["'][^>]*href=["']([^"']*)["'][^>]*>/i,
    ) ||
    rawHtml.match(
      /<link\b[^>]*href=["']([^"']*)["'][^>]*rel=["']canonical["'][^>]*>/i,
    );
  const canonicalUrl = canonicalMatch?.[1]?.trim() || pageUrl;

  const htmlLangMatch = rawHtml.match(/<html\b[^>]*lang=["']([^"']+)["']/i);
  const rawLang = (htmlLangMatch?.[1] || "en").split("-")[0].toLowerCase();
  const locale = (routing.locales as readonly string[]).includes(rawLang)
    ? rawLang
    : "en";

  const jsonLd = extractAuthorFromJsonLd(rawHtml);
  const publishDate =
    jsonLd.publishDate || extractMetaContent(rawHtml, "article:published_time");
  const modifiedDate =
    jsonLd.modifiedDate ||
    extractMetaContent(rawHtml, "article:modified_time") ||
    publishDate;

  // Prefer <main> content if present to avoid header/footer navigation noise
  const mainMatch =
    rawHtml.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i) ||
    rawHtml.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  let bodyHtml = mainMatch?.[1] || rawHtml;

  bodyHtml = bodyHtml
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, "")
    .replace(/<svg[\s\S]*?<\/svg>/gi, "")
    .replace(/<template[\s\S]*?<\/template>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/>\s*</g, "> <")
    .trim();

  let slug = "";
  try {
    const pathname = new URL(pageUrl, baseUrl).pathname;
    const segments = pathname.split("/").filter(Boolean);
    slug = segments.slice(1).join("/") || "";
  } catch {
    slug = "";
  }

  return {
    title,
    metaDescription,
    content: bodyHtml,
    canonicalUrl,
    siteUrl: baseUrl,
    slug,
    locale,
    author: jsonLd.author,
    publishDate,
    modifiedDate,
    images: extractImagesFromHtml(bodyHtml),
    ...extractLinksFromHtml(bodyHtml, baseUrl),
  };
}
