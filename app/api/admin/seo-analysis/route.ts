import type { ExpectedIntent } from "@power-seo/content-analysis";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { routing } from "@/i18n/routing";
import {
  createServerAdminClient,
  getAdminErrorStatus,
  requireServerAdmin,
} from "@/lib/auth-server";
import { logError, sanitizeErrorForProduction } from "@/lib/errors";
import { locationsService } from "@/lib/locations-service";
import { packagesService } from "@/lib/packages-service";
import {
  getCorePageSegment,
  pagesContentService,
} from "@/lib/pages-content-service";
import {
  type AnalyzableEntitySummary,
  extractHtmlForSeoAnalysis,
  runSiteContentAnalysis,
  type SeoPageProfile,
} from "@/lib/seo/content-analyzer";
import {
  buildBlogAnalysisInput,
  buildCorePageAnalysisInput,
  buildLocationAnalysisInput,
  buildPackageAnalysisInput,
  getDefaultCorePageKeyphrase,
  getDefaultCorePageSecondaryKeyphrases,
} from "@/lib/seo/entity-builders";
import { getBaseUrl } from "@/lib/seo-utils";
import { settingsService } from "@/lib/settings-service";
import type { BlogPostWithAllTranslations } from "@/types/blog";

const CORE_PUBLIC_PAGE_SLUGS = new Set([
  "home",
  "about",
  "packages",
  "locations",
  "contact",
  "blog",
]);

const expectedIntentSchema = z
  .enum([
    "informational",
    "navigational",
    "transactional",
    "commercial",
    "commercial-investigation",
  ])
  .optional();

const pageProfileSchema = z.enum(["auto", "service", "article"]).optional();

const postBodySchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("entity"),
    type: z.enum(["page", "package", "location", "blog"]),
    id: z.string().min(1),
    locale: z.string().default("en"),
    focusKeyphrase: z.string().optional(),
    expectedIntent: expectedIntentSchema,
    respectLocaleChecks: z.boolean().optional(),
    pageProfile: pageProfileSchema,
  }),
  z.object({
    mode: z.literal("url"),
    pathOrUrl: z.string().min(1),
    focusKeyphrase: z.string().optional(),
    expectedIntent: expectedIntentSchema,
    respectLocaleChecks: z.boolean().optional(),
    pageProfile: pageProfileSchema,
  }),
  z.object({
    mode: z.literal("custom"),
    title: z.string().optional(),
    metaDescription: z.string().optional(),
    slug: z.string().optional(),
    focusKeyphrase: z.string().optional(),
    secondaryKeyphrases: z.array(z.string()).optional(),
    content: z.string().default(""),
    contentFormat: z.enum(["auto", "html", "markdown"]).optional(),
    locale: z.string().default("en"),
    expectedIntent: expectedIntentSchema,
    respectLocaleChecks: z.boolean().optional(),
    pageProfile: pageProfileSchema,
  }),
]);

async function fetchAllBlogPostsWithTranslations(): Promise<
  BlogPostWithAllTranslations[]
> {
  const supabase = await createServerAdminClient();
  const { data, error } = await supabase
    .from("blog_posts")
    .select("*, translations:blog_post_translations(*)")
    .order("updated_at", { ascending: false })
    .limit(500);

  if (error) {
    throw error;
  }

  return ((data || []) as Array<Record<string, unknown>>).map((row) => {
    const rawTranslations = Array.isArray(row.translations)
      ? (row.translations as Array<Record<string, unknown>>)
      : [];
    const translationsMap: Record<string, unknown> = {};
    for (const tr of rawTranslations) {
      if (typeof tr.locale === "string") {
        translationsMap[tr.locale] = tr;
      }
    }
    return {
      ...row,
      translations: translationsMap,
    } as unknown as BlogPostWithAllTranslations;
  });
}

function normalizeLocale(raw: string | null | undefined): string {
  const candidate = (raw || "en").toLowerCase();
  return (routing.locales as readonly string[]).includes(candidate)
    ? candidate
    : "en";
}

function getAllowedOrigins(
  request: NextRequest,
  configuredBaseUrl: string,
): Set<string> {
  const allowed = new Set<string>([
    "https://istanbulportrait.com",
    "https://www.istanbulportrait.com",
  ]);
  try {
    allowed.add(new URL(configuredBaseUrl).origin);
  } catch {
    // Ignore malformed configured URL
  }
  try {
    allowed.add(new URL(request.url).origin);
  } catch {
    // Ignore malformed request URL
  }
  return allowed;
}

function resolveAllowedTargetUrl(
  pathOrUrl: string,
  configuredBaseUrl: string,
  allowedOrigins: Set<string>,
): { url: string } | { error: string } {
  const trimmed = pathOrUrl.trim();
  if (!trimmed) {
    return { error: "Please provide a site path or URL." };
  }

  let target: URL;
  if (trimmed.startsWith("/")) {
    if (trimmed.startsWith("//")) {
      return { error: "Protocol-relative URLs are not allowed." };
    }
    try {
      target = new URL(trimmed, configuredBaseUrl);
    } catch {
      return { error: "Invalid relative path." };
    }
  } else {
    try {
      target = new URL(trimmed);
    } catch {
      return { error: "Invalid URL format." };
    }
  }

  if (target.protocol !== "https:" && target.protocol !== "http:") {
    return { error: "Only HTTP and HTTPS URLs are supported." };
  }

  if (!allowedOrigins.has(target.origin)) {
    return {
      error: `For security, live URL audits are restricted to your own domain (${Array.from(allowedOrigins).join(", ")}).`,
    };
  }

  return { url: target.href };
}

export async function GET(request: NextRequest) {
  try {
    await requireServerAdmin();

    const { searchParams } = new URL(request.url);
    const locale = normalizeLocale(searchParams.get("locale"));
    const respectLocaleChecks =
      searchParams.get("respectLocaleChecks") !== "false";

    const [settings, corePages, packages, locations, blogPosts] =
      await Promise.all([
        settingsService.getSettings(),
        pagesContentService.getAllPages(),
        packagesService.getAllPackages(),
        locationsService.getAllLocationsAdmin(),
        fetchAllBlogPostsWithTranslations(),
      ]);

    const baseUrl = getBaseUrl(settings.app_base_url);
    const blogParentPage = corePages.find((p) => p.slug === "blog");
    const packagesParentPage = corePages.find((p) => p.slug === "packages");
    const locationsParentPage = corePages.find((p) => p.slug === "locations");

    const blogSegment =
      getCorePageSegment(blogParentPage || "blog", locale) || "blog";
    const packagesSegment =
      getCorePageSegment(packagesParentPage || "packages", locale) ||
      "packages";
    const locationsSegment =
      getCorePageSegment(locationsParentPage || "locations", locale) ||
      "locations";

    // Build keyword map across all blog posts to detect cannibalization
    const blogFocusKeywords = blogPosts.map((post) => {
      const tr =
        post.translations?.[locale as keyof typeof post.translations] ||
        post.translations?.en;
      const keywords = Array.isArray(tr?.meta_keywords)
        ? tr.meta_keywords.filter(Boolean)
        : [];
      return {
        id: post.id,
        keyphrase: (keywords[0] || "").trim(),
        postTitle: tr?.title || post.id,
      };
    });

    const items: AnalyzableEntitySummary[] = [];

    // 1. Core Pages — fetch live rendered HTML in parallel (since core pages are
    // assembled from React/SSR sections, not a single DB body column), falling back
    // to the CMS entity builder if unreachable.
    const liveOrigin = (() => {
      try {
        return new URL(request.url).origin;
      } catch {
        return baseUrl;
      }
    })();

    const targetCorePages = corePages.filter((p) =>
      CORE_PUBLIC_PAGE_SLUGS.has(p.slug),
    );
    const corePageItems = await Promise.all(
      targetCorePages.map(async (page): Promise<AnalyzableEntitySummary> => {
        const built = buildCorePageAnalysisInput(page, locale, baseUrl);
        const defaultKeyphrase = getDefaultCorePageKeyphrase(page.slug, locale);

        let analysisInput = built.input;
        if (page.is_active) {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 6000);
          try {
            const liveUrl = new URL(built.path, liveOrigin).href;
            const res = await fetch(liveUrl, {
              signal: controller.signal,
              headers: {
                "User-Agent": "IstanbulPortrait-SEOAnalyzer/1.0",
                Accept: "text/html,application/xhtml+xml",
              },
              cache: "no-store",
            });
            if (
              res.ok &&
              (res.headers.get("content-type") || "").includes("text/html")
            ) {
              const rawHtml = await res.text();
              const extracted = extractHtmlForSeoAnalysis(
                rawHtml,
                `${baseUrl}${built.path}`,
                baseUrl,
              );
              analysisInput = {
                ...extracted,
                contentFormat: "html",
                focusKeyphrase:
                  defaultKeyphrase || extracted.focusKeyphrase || "",
                secondaryKeyphrases: getDefaultCorePageSecondaryKeyphrases(
                  page.slug,
                  locale,
                ),
                contentCategory: "Photography & Travel Services",
                modifiedDate:
                  extracted.modifiedDate ||
                  page.updated_at ||
                  page.created_at ||
                  undefined,
              };
            }
          } catch {
            // Fall back to CMS entity builder
          } finally {
            clearTimeout(timer);
          }
        }

        const result = runSiteContentAnalysis(analysisInput, {
          respectLocaleChecks,
          pageProfile: "service",
        });

        return {
          key: `page:${page.slug}`,
          id: page.slug,
          type: "page",
          label: built.label,
          locale,
          path: built.path,
          editHref: built.editHref,
          status: page.is_active ? "active" : "inactive",
          title: result.normalizedInput.title,
          metaDescription: result.normalizedInput.metaDescription,
          focusKeyphrase: result.normalizedInput.focusKeyphrase,
          secondaryKeyphrases: built.input.secondaryKeyphrases || [],
          canonicalUrl: result.normalizedInput.canonicalUrl,
          score: result.score,
          maxScore: result.maxScore,
          percent: result.percent,
          band: result.band,
          wordCount: result.wordCount,
          poorCount: result.statusCounts.poor,
          okCount: result.statusCounts.ok,
          goodCount: result.statusCounts.good,
          hasMissingMeta: !result.normalizedInput.metaDescription.trim(),
          hasCannibalization: false,
          topRecommendations: result.recommendations.slice(0, 3),
          updatedAt: page.updated_at || page.created_at || null,
        };
      }),
    );
    items.push(...corePageItems);

    // 2. Packages
    for (const pkg of packages) {
      const built = buildPackageAnalysisInput(
        pkg,
        locale,
        baseUrl,
        packagesSegment,
      );
      const result = runSiteContentAnalysis(built.input, {
        respectLocaleChecks,
        pageProfile: "service",
      });
      items.push({
        key: `package:${pkg.id}`,
        id: pkg.id,
        type: "package",
        label: built.label,
        locale,
        path: built.path,
        editHref: built.editHref,
        status: pkg.is_active ? "active" : "inactive",
        title: result.normalizedInput.title,
        metaDescription: result.normalizedInput.metaDescription,
        focusKeyphrase: result.normalizedInput.focusKeyphrase,
        secondaryKeyphrases: built.input.secondaryKeyphrases || [],
        canonicalUrl: result.normalizedInput.canonicalUrl,
        score: result.score,
        maxScore: result.maxScore,
        percent: result.percent,
        band: result.band,
        wordCount: result.wordCount,
        poorCount: result.statusCounts.poor,
        okCount: result.statusCounts.ok,
        goodCount: result.statusCounts.good,
        hasMissingMeta: !result.normalizedInput.metaDescription.trim(),
        hasCannibalization: false,
        topRecommendations: result.recommendations.slice(0, 3),
        updatedAt: pkg.updated_at || pkg.created_at || null,
      });
    }

    // 3. Locations
    for (const loc of locations) {
      const built = buildLocationAnalysisInput(
        loc,
        locale,
        baseUrl,
        locationsSegment,
      );
      const result = runSiteContentAnalysis(built.input, {
        respectLocaleChecks,
        pageProfile: "service",
      });
      items.push({
        key: `location:${loc.id}`,
        id: loc.id,
        type: "location",
        label: built.label,
        locale,
        path: built.path,
        editHref: built.editHref,
        status: loc.is_active ? "active" : "inactive",
        title: result.normalizedInput.title,
        metaDescription: result.normalizedInput.metaDescription,
        focusKeyphrase: result.normalizedInput.focusKeyphrase,
        secondaryKeyphrases: built.input.secondaryKeyphrases || [],
        canonicalUrl: result.normalizedInput.canonicalUrl,
        score: result.score,
        maxScore: result.maxScore,
        percent: result.percent,
        band: result.band,
        wordCount: result.wordCount,
        poorCount: result.statusCounts.poor,
        okCount: result.statusCounts.ok,
        goodCount: result.statusCounts.good,
        hasMissingMeta: !result.normalizedInput.metaDescription.trim(),
        hasCannibalization: false,
        topRecommendations: result.recommendations.slice(0, 3),
        updatedAt: loc.updated_at || loc.created_at || null,
      });
    }

    // 4. Blog Posts (with cross-post keyword cannibalization checks)
    for (const post of blogPosts) {
      const previouslyUsedKeyphrases = blogFocusKeywords
        .filter((entry) => entry.id !== post.id && entry.keyphrase.length > 0)
        .map(({ keyphrase, postTitle }) => ({ keyphrase, postTitle }));

      const built = buildBlogAnalysisInput(post, locale, baseUrl, blogSegment, {
        previouslyUsedKeyphrases,
      });
      const result = runSiteContentAnalysis(built.input, {
        respectLocaleChecks,
        pageProfile: "article",
      });
      const cannibalizationCheck = result.results.find(
        (r) => r.id === "previously-used-keyphrase",
      );

      items.push({
        key: `blog:${post.id}`,
        id: post.id,
        type: "blog",
        label: built.label,
        locale,
        path: built.path,
        editHref: built.editHref,
        status: post.status,
        title: result.normalizedInput.title,
        metaDescription: result.normalizedInput.metaDescription,
        focusKeyphrase: result.normalizedInput.focusKeyphrase,
        secondaryKeyphrases: built.input.secondaryKeyphrases || [],
        canonicalUrl: result.normalizedInput.canonicalUrl,
        score: result.score,
        maxScore: result.maxScore,
        percent: result.percent,
        band: result.band,
        wordCount: result.wordCount,
        poorCount: result.statusCounts.poor,
        okCount: result.statusCounts.ok,
        goodCount: result.statusCounts.good,
        hasMissingMeta: !result.normalizedInput.metaDescription.trim(),
        hasCannibalization: cannibalizationCheck?.status === "poor",
        topRecommendations: result.recommendations.slice(0, 3),
        updatedAt: post.updated_at || post.published_at || post.created_at,
      });
    }

    const totalPages = items.length;
    const avgScore =
      totalPages > 0
        ? Math.round(
            items.reduce((acc, item) => acc + item.percent, 0) / totalPages,
          )
        : 0;

    return NextResponse.json({
      locale,
      baseUrl,
      summary: {
        totalPages,
        avgScore,
        goodCount: items.filter((i) => i.band === "good").length,
        okCount: items.filter((i) => i.band === "ok").length,
        poorCount: items.filter((i) => i.band === "poor").length,
        missingMetaCount: items.filter((i) => i.hasMissingMeta).length,
        cannibalizationCount: items.filter((i) => i.hasCannibalization).length,
        byType: {
          page: items.filter((i) => i.type === "page").length,
          package: items.filter((i) => i.type === "package").length,
          location: items.filter((i) => i.type === "location").length,
          blog: items.filter((i) => i.type === "blog").length,
        },
      },
      items,
    });
  } catch (error) {
    logError(error, {
      endpoint: "admin/seo-analysis",
      action: "get_site_audit",
    });
    return NextResponse.json(
      { error: sanitizeErrorForProduction(error) },
      { status: getAdminErrorStatus(error) },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireServerAdmin();

    const json = await request.json().catch(() => null);
    const parsed = postBodySchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request payload", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const body = parsed.data;
    const settings = await settingsService.getSettings();
    const baseUrl = getBaseUrl(settings.app_base_url);

    if (body.mode === "custom") {
      const locale = normalizeLocale(body.locale);
      const resolvedProfile: SeoPageProfile =
        body.pageProfile && body.pageProfile !== "auto"
          ? body.pageProfile
          : "article";
      const analysis = runSiteContentAnalysis(
        {
          title: body.title,
          metaDescription: body.metaDescription,
          slug: body.slug,
          focusKeyphrase: body.focusKeyphrase,
          secondaryKeyphrases: body.secondaryKeyphrases,
          content: body.content,
          contentFormat: body.contentFormat || "auto",
          locale,
          siteUrl: baseUrl,
          canonicalUrl: body.slug
            ? `${baseUrl}/${locale}/${body.slug.replace(/^\/+/, "")}`
            : undefined,
          expectedIntent: body.expectedIntent as ExpectedIntent | undefined,
        },
        {
          respectLocaleChecks: body.respectLocaleChecks ?? true,
          pageProfile: resolvedProfile,
        },
      );
      return NextResponse.json({ mode: "custom", analysis });
    }

    if (body.mode === "url") {
      const allowedOrigins = getAllowedOrigins(request, baseUrl);
      const resolved = resolveAllowedTargetUrl(
        body.pathOrUrl,
        baseUrl,
        allowedOrigins,
      );
      if ("error" in resolved) {
        return NextResponse.json({ error: resolved.error }, { status: 400 });
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 12000);
      let res: Response;
      try {
        res = await fetch(resolved.url, {
          signal: controller.signal,
          redirect: "manual",
          headers: {
            "User-Agent": "IstanbulPortrait-SEOAnalyzer/1.0",
            Accept: "text/html,application/xhtml+xml",
          },
          cache: "no-store",
        });
      } catch (fetchError) {
        return NextResponse.json(
          {
            error:
              fetchError instanceof Error && fetchError.name === "AbortError"
                ? "Timed out fetching the page (12s)."
                : "Could not fetch the target page. Make sure the server is running and reachable.",
          },
          { status: 502 },
        );
      } finally {
        clearTimeout(timeoutId);
      }

      // If redirected within allowed origins, follow up to 1 hop cleanly
      if (res.status >= 300 && res.status < 400) {
        const locationHeader = res.headers.get("location");
        if (!locationHeader) {
          return NextResponse.json(
            {
              error: `Page returned redirect status ${res.status} without Location header.`,
            },
            { status: 422 },
          );
        }
        const redirectTarget = new URL(locationHeader, resolved.url);
        if (!allowedOrigins.has(redirectTarget.origin)) {
          return NextResponse.json(
            {
              error: `Redirect to external origin (${redirectTarget.origin}) blocked.`,
            },
            { status: 400 },
          );
        }
        const secondController = new AbortController();
        const secondTimeout = setTimeout(() => secondController.abort(), 12000);
        try {
          res = await fetch(redirectTarget.href, {
            signal: secondController.signal,
            redirect: "manual",
            headers: {
              "User-Agent": "IstanbulPortrait-SEOAnalyzer/1.0",
              Accept: "text/html,application/xhtml+xml",
            },
            cache: "no-store",
          });
        } finally {
          clearTimeout(secondTimeout);
        }
      }

      if (!res.ok) {
        return NextResponse.json(
          { error: `Target URL returned HTTP ${res.status}.` },
          { status: 422 },
        );
      }

      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("text/html")) {
        return NextResponse.json(
          {
            error: `Expected HTML content, received ${contentType || "unknown content type"}.`,
          },
          { status: 422 },
        );
      }

      const rawHtml = await res.text();
      const finalUrl = res.url || resolved.url;
      const extracted = extractHtmlForSeoAnalysis(rawHtml, finalUrl, baseUrl);
      const urlPathSegments = new URL(finalUrl, baseUrl).pathname
        .split("/")
        .filter(Boolean);
      const isBlogPath = /\/(blog|блог)\/[^/]+/i.test(
        new URL(finalUrl, baseUrl).pathname,
      );
      const isHomeUrl = urlPathSegments.length <= 1;
      const inferredCoreSlug = isHomeUrl ? "home" : "";
      const resolvedUrlProfile: SeoPageProfile =
        body.pageProfile && body.pageProfile !== "auto"
          ? body.pageProfile
          : isBlogPath
            ? "article"
            : "service";
      const urlLocale = extracted.locale || "en";
      const analysis = runSiteContentAnalysis(
        {
          ...extracted,
          contentFormat: "html",
          focusKeyphrase:
            body.focusKeyphrase?.trim() ||
            extracted.focusKeyphrase ||
            (inferredCoreSlug
              ? getDefaultCorePageKeyphrase(inferredCoreSlug, urlLocale)
              : ""),
          secondaryKeyphrases:
            extracted.secondaryKeyphrases &&
            extracted.secondaryKeyphrases.length > 0
              ? extracted.secondaryKeyphrases
              : inferredCoreSlug
                ? getDefaultCorePageSecondaryKeyphrases(
                    inferredCoreSlug,
                    urlLocale,
                  )
                : undefined,
          contentCategory:
            extracted.contentCategory || "Photography & Travel Services",
          expectedIntent: body.expectedIntent as ExpectedIntent | undefined,
        },
        {
          respectLocaleChecks: body.respectLocaleChecks ?? true,
          pageProfile: resolvedUrlProfile,
        },
      );

      return NextResponse.json({
        mode: "url",
        url: finalUrl,
        httpStatus: res.status,
        analysis,
      });
    }

    // mode === "entity"
    const locale = normalizeLocale(body.locale);
    const corePages = await pagesContentService.getAllPages();

    if (body.type === "page") {
      const page = corePages.find((p) => p.slug === body.id);
      if (!page) {
        return NextResponse.json({ error: "Page not found" }, { status: 404 });
      }
      const built = buildCorePageAnalysisInput(page, locale, baseUrl, {
        focusKeyphrase: body.focusKeyphrase,
        expectedIntent: body.expectedIntent as ExpectedIntent | undefined,
      });
      const analysis = runSiteContentAnalysis(built.input, {
        respectLocaleChecks: body.respectLocaleChecks ?? true,
        pageProfile:
          body.pageProfile && body.pageProfile !== "auto"
            ? body.pageProfile
            : "service",
      });
      return NextResponse.json({
        mode: "entity",
        entity: {
          type: "page",
          id: page.slug,
          label: built.label,
          path: built.path,
          editHref: built.editHref,
        },
        analysis,
      });
    }

    if (body.type === "package") {
      const pkg = await packagesService.getPackageById(body.id);
      if (!pkg) {
        return NextResponse.json(
          { error: "Package not found" },
          { status: 404 },
        );
      }
      const packagesParent = corePages.find((p) => p.slug === "packages");
      const packagesSeg =
        getCorePageSegment(packagesParent || "packages", locale) || "packages";
      const built = buildPackageAnalysisInput(
        pkg,
        locale,
        baseUrl,
        packagesSeg,
        {
          focusKeyphrase: body.focusKeyphrase,
          expectedIntent: body.expectedIntent as ExpectedIntent | undefined,
        },
      );
      const analysis = runSiteContentAnalysis(built.input, {
        respectLocaleChecks: body.respectLocaleChecks ?? true,
        pageProfile:
          body.pageProfile && body.pageProfile !== "auto"
            ? body.pageProfile
            : "service",
      });
      return NextResponse.json({
        mode: "entity",
        entity: {
          type: "package",
          id: pkg.id,
          label: built.label,
          path: built.path,
          editHref: built.editHref,
        },
        analysis,
      });
    }

    if (body.type === "location") {
      const loc = await locationsService.getLocationById(body.id);
      if (!loc) {
        return NextResponse.json(
          { error: "Location not found" },
          { status: 404 },
        );
      }
      const locationsParent = corePages.find((p) => p.slug === "locations");
      const locationsSeg =
        getCorePageSegment(locationsParent || "locations", locale) ||
        "locations";
      const built = buildLocationAnalysisInput(
        loc,
        locale,
        baseUrl,
        locationsSeg,
        {
          focusKeyphrase: body.focusKeyphrase,
          expectedIntent: body.expectedIntent as ExpectedIntent | undefined,
        },
      );
      const analysis = runSiteContentAnalysis(built.input, {
        respectLocaleChecks: body.respectLocaleChecks ?? true,
        pageProfile:
          body.pageProfile && body.pageProfile !== "auto"
            ? body.pageProfile
            : "service",
      });
      return NextResponse.json({
        mode: "entity",
        entity: {
          type: "location",
          id: loc.id,
          label: built.label,
          path: built.path,
          editHref: built.editHref,
        },
        analysis,
      });
    }

    // body.type === "blog"
    const blogPosts = await fetchAllBlogPostsWithTranslations();
    const post = blogPosts.find((p) => p.id === body.id);
    if (!post) {
      return NextResponse.json(
        { error: "Blog post not found" },
        { status: 404 },
      );
    }
    const blogParent = corePages.find((p) => p.slug === "blog");
    const blogSeg = getCorePageSegment(blogParent || "blog", locale) || "blog";
    const previouslyUsedKeyphrases = blogPosts
      .filter((other) => other.id !== post.id)
      .map((other) => {
        const tr =
          other.translations?.[locale as keyof typeof other.translations] ||
          other.translations?.en;
        const firstKeyword = Array.isArray(tr?.meta_keywords)
          ? tr.meta_keywords[0]?.trim() || ""
          : "";
        return { keyphrase: firstKeyword, postTitle: tr?.title || other.id };
      })
      .filter((entry) => entry.keyphrase.length > 0);

    const built = buildBlogAnalysisInput(post, locale, baseUrl, blogSeg, {
      focusKeyphrase: body.focusKeyphrase,
      expectedIntent: body.expectedIntent as ExpectedIntent | undefined,
      previouslyUsedKeyphrases,
    });
    const analysis = runSiteContentAnalysis(built.input, {
      respectLocaleChecks: body.respectLocaleChecks ?? true,
      pageProfile:
        body.pageProfile && body.pageProfile !== "auto"
          ? body.pageProfile
          : "article",
    });

    return NextResponse.json({
      mode: "entity",
      entity: {
        type: "blog",
        id: post.id,
        label: built.label,
        path: built.path,
        editHref: built.editHref,
      },
      analysis,
    });
  } catch (error) {
    logError(error, {
      endpoint: "admin/seo-analysis",
      action: "post_analyze",
    });
    return NextResponse.json(
      { error: sanitizeErrorForProduction(error) },
      { status: getAdminErrorStatus(error) },
    );
  }
}
