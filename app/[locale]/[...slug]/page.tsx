import { notFound, permanentRedirect } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { pagesContentService } from "@/lib/pages-content-service";

export const revalidate = 60;
export const dynamicParams = true;

export async function generateStaticParams() {
  const { CORE_PAGE_LOCALIZED_SLUGS } = await import("@/lib/core-page-slugs");
  const { generateNativeSlug } = await import("@/lib/slug-generator");
  const prebuildLocales = ["en", "tr"] as const;
  const coreKeys = [
    "packages",
    "locations",
    "blog",
    "about",
    "contact",
    "privacy",
  ] as const;

  const paramsList: Array<{ locale: string; slug: string[] }> =
    prebuildLocales.flatMap((locale) =>
      coreKeys.map((key) => ({
        locale,
        slug: [CORE_PAGE_LOCALIZED_SLUGS[key]?.[locale] || key],
      })),
    );

  // Prebuild Level-2 package, location, and published blog detail routes for primary locales
  // so Vercel serves them from Edge ISR cache (HIT/STALE) instead of uncached dynamic SSR.
  try {
    const [
      { getLocationsData },
      { getCachedActivePackages },
      { supabaseAdmin },
    ] = await Promise.all([
      import("@/lib/locations-service"),
      import("@/lib/public-cache"),
      import("@/lib/supabase"),
    ]);

    const [activePackages, activeLocations] = await Promise.all([
      getCachedActivePackages().catch(() => []),
      getLocationsData().catch(() => []),
    ]);

    for (const locale of prebuildLocales) {
      const pkgParent =
        CORE_PAGE_LOCALIZED_SLUGS.packages?.[locale] || "packages";
      for (const pkg of activePackages) {
        const localTitle = pkg.title?.[locale];
        const seg = localTitle
          ? generateNativeSlug(localTitle) || pkg.slug
          : pkg.slug;
        paramsList.push({ locale, slug: [pkgParent, seg] });
      }

      const locParent =
        CORE_PAGE_LOCALIZED_SLUGS.locations?.[locale] || "locations";
      for (const loc of activeLocations) {
        const localTitle = loc.title?.[locale];
        const seg = localTitle
          ? generateNativeSlug(localTitle) || loc.slug
          : loc.slug;
        paramsList.push({ locale, slug: [locParent, seg] });
      }
    }

    if (supabaseAdmin) {
      const { data: blogRows } = await supabaseAdmin
        .from("blog_post_translations")
        .select("locale, slug, post:blog_posts!inner(status, published_at)")
        .in("locale", [...prebuildLocales])
        .eq("post.status", "published")
        .not("post.published_at", "is", null)
        .limit(500);

      for (const row of (blogRows || []) as Array<{
        locale?: string;
        slug?: string;
      }>) {
        if (row.locale && row.slug) {
          const blogParent =
            CORE_PAGE_LOCALIZED_SLUGS.blog?.[row.locale] || "blog";
          paramsList.push({ locale: row.locale, slug: [blogParent, row.slug] });
        }
      }
    }
  } catch (err) {
    console.warn("generateStaticParams detail prebuild fallback:", err);
  }

  return paramsList;
}

import type { Metadata } from "next";
import {
  getBlogCategoryBySlug,
  getBlogTagBySlug,
  getCategoryByIdWithAllTranslations,
  getPublishedBlogPostCountsByLocale,
} from "@/lib/blog/blog-service";
import {
  getLocalizedCategorySlug,
  getLocalizedTagSlug,
} from "@/lib/blog/blog-utils";
import {
  getBlogTaxonomySegment,
  LEGACY_BLOG_SLUG_REDIRECTS,
  resolveBlogTaxonomyType,
} from "@/lib/core-page-slugs";
import { locationsService } from "@/lib/locations-service";
import { packagesService } from "@/lib/packages-service";
import {
  constructOpenGraph,
  enrichSeoDescription,
  formatPageTitle,
  generateSeoDescription,
  optimizeSeoImage,
} from "@/lib/seo-utils";
import { AboutPageContent } from "./about-content";
import { BlogCategoryContent } from "./blog-category-content";
import { BlogPageContent } from "./blog-content";
import { BlogDetailPageContent } from "./blog-detail-content";
import { ContactPageContent } from "./contact-content";
import { LocationDetailPageContent } from "./location-detail-content";
import { LocationsPageContent } from "./locations-content";
import { PackageDetailPageContent } from "./package-detail-content";
import { PackagesPageContent } from "./packages-content";
import { PrivacyPageContent } from "./privacy-content";

export async function generateMetadata(props: {
  params: Promise<{ locale: string; slug: string[] }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}): Promise<Metadata> {
  const params = await props.params;
  const { routing } = await import("@/i18n/routing");

  // biome-ignore lint/suspicious/noExplicitAny: Routing locale matching
  if (!routing.locales.includes(params.locale as any)) {
    notFound();
    return {};
  }

  const slugArray = params.slug || [];
  const rootSlug = slugArray[0];
  const { settingsService } = await import("@/lib/settings-service");

  const [settings, dbPage] = await Promise.all([
    settingsService.getSettings(),
    pagesContentService.getPageBySlug(rootSlug),
  ]);

  const fallbackTitle = settings.site_name || "";
  if (
    !dbPage?.is_active ||
    dbPage.slug === "home" ||
    dbPage.slug.startsWith("home-")
  ) {
    notFound();
    return {};
  }

  // Only read searchParams for paginated blog listings so all other routes remain ISR-cacheable
  let pageNum = 1;
  let pageQuerySuffix = "";
  if (
    dbPage.slug === "blog" &&
    (slugArray.length === 1 || slugArray.length === 3)
  ) {
    const searchParams = await props.searchParams;
    const rawPage = Array.isArray(searchParams?.page)
      ? searchParams.page[0]
      : searchParams?.page;
    pageNum = Math.max(1, Number.parseInt(rawPage || "1", 10) || 1);
    pageQuerySuffix = pageNum > 1 ? `?page=${pageNum}` : "";
  }

  const { getBaseUrl } = await import("@/lib/seo-utils");
  const { generateNativeSlug } = await import("@/lib/slug-generator");
  const baseUrl = getBaseUrl(settings.app_base_url);
  const getAlternates = (resolver: (loc: string) => string | null) => {
    const langs: Record<string, string> = {};
    routing.locales.forEach((loc) => {
      const resolved = resolver(loc);
      if (resolved) {
        langs[loc] = encodeURI(`${baseUrl}/${loc}${resolved}`);
      }
    });
    const enResolved = resolver("en");
    if (enResolved) {
      langs["x-default"] = encodeURI(`${baseUrl}/en${enResolved}`);
    } else {
      const availableLocales = Object.keys(langs);
      if (availableLocales.length > 0) {
        langs["x-default"] = langs[availableLocales[0]];
      }
    }
    return { languages: langs };
  };

  // Level 1: Root Pages (e.g. /about, /locations, /packages)
  if (slugArray.length === 1) {
    const isPaginatedBlog = dbPage.slug === "blog" && pageNum > 1;
    let blogCountsByLocale: Record<string, number> | null = null;
    let isBlogNoIndex = false;
    if (dbPage.slug === "blog") {
      blogCountsByLocale = await getPublishedBlogPostCountsByLocale();
      const currentLocaleTotal = blogCountsByLocale[params.locale] || 0;
      const totalPagesForLocale = Math.max(
        1,
        Math.ceil(currentLocaleTotal / 12),
      );
      if (isPaginatedBlog && pageNum > totalPagesForLocale) {
        notFound();
        return {};
      }
      if (currentLocaleTotal === 0) {
        isBlogNoIndex = true;
      }
    }

    const rawTitle = dbPage.title?.[params.locale] || dbPage.title?.en;
    const paginatedTitle = formatPageTitle(
      isPaginatedBlog && rawTitle ? `${rawTitle} - ${pageNum}` : rawTitle,
      fallbackTitle,
    );
    const desc = enrichSeoDescription(
      dbPage.subtitle?.[params.locale] || dbPage.subtitle?.en,
      dbPage.slug,
      params.locale,
      fallbackTitle,
    );
    let ogImage = dbPage.cover_image || settings.default_og_image_url || "";

    // If it's the packages page and no cover image is explicitly defined, fallback to the first active package's image
    if (dbPage.slug === "packages" && !dbPage.cover_image) {
      const activePackages = await packagesService.getActivePackages();
      if (
        activePackages &&
        activePackages.length > 0 &&
        activePackages[0].cover_image
      ) {
        ogImage = activePackages[0].cover_image;
      }
    }
    const currentSeg =
      pagesContentService.getCorePageSegment(dbPage, params.locale) ||
      dbPage.slug;
    const canonicalUrl = `${encodeURI(`${baseUrl}/${params.locale}/${currentSeg}`)}${isPaginatedBlog ? pageQuerySuffix : ""}`;

    return {
      title: { absolute: paginatedTitle },
      description: desc,
      robots: isBlogNoIndex
        ? {
            index: false,
            follow: true,
          }
        : {
            index: true,
            follow: true,
            "max-video-preview": -1,
            "max-image-preview": "large",
            "max-snippet": -1,
          },
      alternates: isBlogNoIndex
        ? {
            canonical: canonicalUrl,
          }
        : {
            canonical: canonicalUrl,
            ...getAlternates((loc) => {
              if (blogCountsByLocale) {
                const locCount = blogCountsByLocale[loc] || 0;
                if (locCount === 0 || Math.ceil(locCount / 12) < pageNum) {
                  return null;
                }
              }
              const seg =
                pagesContentService.getCorePageSegment(dbPage, loc) ||
                dbPage.slug;
              return `/${seg}${isPaginatedBlog ? pageQuerySuffix : ""}`;
            }),
          },
      openGraph: constructOpenGraph(
        paginatedTitle,
        desc,
        ogImage,
        fallbackTitle,
        params.locale,
        { url: canonicalUrl },
      ),
      twitter: {
        card: "summary_large_image",
        title: paginatedTitle,
        description: desc,
        images: ogImage ? [optimizeSeoImage(ogImage, 1200)] : [],
      },
    };
  }

  // Level 3: Deep nested pages (e.g. /blog/category/fotografcilik)
  if (slugArray.length === 3 && dbPage?.slug === "blog") {
    const type = resolveBlogTaxonomyType(slugArray[1]); // category or tag
    let childSlug = slugArray[2];
    try {
      childSlug = decodeURIComponent(childSlug).trim();
    } catch {}

    let dynamicTitle = "";
    let dynamicDesc = "";
    let isNoIndex = false;
    let categoryId: string | undefined;
    let tagId: string | undefined;
    let canonicalChildSlug = childSlug;
    let categoryBaseSlug = childSlug;
    let fullCategory: Awaited<
      ReturnType<typeof getCategoryByIdWithAllTranslations>
    > = null;

    if (type === "category") {
      const category = await getBlogCategoryBySlug(
        childSlug,
        // biome-ignore lint/suspicious/noExplicitAny: Dynamic data
        params.locale as any,
      );
      if (!category) {
        notFound();
        return {};
      }
      categoryId = category.id;
      categoryBaseSlug = category.slug;
      canonicalChildSlug = getLocalizedCategorySlug(category);
      fullCategory = await getCategoryByIdWithAllTranslations(category.id);
      dynamicTitle = category.translation?.name || category.slug;
      dynamicDesc =
        category.translation?.description ||
        enrichSeoDescription(
          dynamicTitle,
          `category-${childSlug}`,
          params.locale,
          fallbackTitle,
        );
    } else if (type === "tag") {
      // biome-ignore lint/suspicious/noExplicitAny: Dynamic data
      const tag = await getBlogTagBySlug(childSlug, params.locale as any);
      if (!tag) {
        notFound();
        return {};
      }
      tagId = tag.id;
      canonicalChildSlug = getLocalizedTagSlug(tag);
      dynamicTitle = tag.translation?.name || tag.slug;
      dynamicDesc = enrichSeoDescription(
        dynamicTitle,
        `tag-${childSlug}`,
        params.locale,
        fallbackTitle,
      );
      // Tags are thin taxonomies: instruct search engines not to index, but follow links
      isNoIndex = true;
    } else {
      notFound();
      return {};
    }

    const { getPublishedBlogPosts } = await import("@/lib/blog/blog-service");
    const { pagination } = await getPublishedBlogPosts({
      page: pageNum,
      limit: 12,
      // biome-ignore lint/suspicious/noExplicitAny: Dynamic data
      locale: params.locale as any,
      category_id: categoryId,
      tag_id: tagId,
      sort_by: "published_at",
      sort_order: "desc",
    });

    if (pageNum > 1 && pageNum > Math.max(1, pagination.totalPages)) {
      notFound();
      return {};
    }

    // Empty category pages have zero articles and must be excluded from indexing to avoid Soft-404s
    if (type === "category" && pagination.total === 0) {
      isNoIndex = true;
    }

    const categoryCountsByLocale =
      type === "category" && categoryId && !isNoIndex
        ? await getPublishedBlogPostCountsByLocale(categoryId)
        : null;

    const title = formatPageTitle(
      pageNum > 1 && dynamicTitle
        ? `${dynamicTitle} - ${pageNum}`
        : dynamicTitle,
      fallbackTitle,
    );
    const desc = generateSeoDescription(dynamicDesc, 155, params.locale);
    const blogSeg =
      pagesContentService.getCorePageSegment(dbPage, params.locale) ||
      dbPage.slug;
    const taxSeg = getBlogTaxonomySegment(type, params.locale);
    const categoryCanonical = `${encodeURI(
      `${baseUrl}/${params.locale}/${blogSeg}/${taxSeg}/${canonicalChildSlug}`,
    )}${pageQuerySuffix}`;

    return {
      title: { absolute: title },
      description: desc,
      robots: isNoIndex
        ? {
            index: false,
            follow: true,
          }
        : {
            index: true,
            follow: true,
            "max-video-preview": -1,
            "max-image-preview": "large",
            "max-snippet": -1,
          },
      alternates: isNoIndex
        ? {
            canonical: categoryCanonical,
          }
        : {
            canonical: categoryCanonical,
            ...getAlternates((loc) => {
              if (categoryCountsByLocale) {
                const locCount = categoryCountsByLocale[loc] || 0;
                if (locCount === 0 || Math.ceil(locCount / 12) < pageNum) {
                  return null;
                }
              }
              const bSeg =
                pagesContentService.getCorePageSegment(dbPage, loc) ||
                dbPage.slug;
              const locTaxSeg = getBlogTaxonomySegment(type, loc);
              const locCatName = fullCategory?.translations?.[loc]?.name;
              const locChildSlug =
                (locCatName && generateNativeSlug(locCatName)) ||
                categoryBaseSlug;
              return `/${bSeg}/${locTaxSeg}/${locChildSlug}${pageQuerySuffix}`;
            }),
          },
      openGraph: constructOpenGraph(
        title,
        desc,
        settings.default_og_image_url || "",
        fallbackTitle,
        params.locale,
        { url: categoryCanonical },
      ),
      twitter: {
        card: "summary_large_image",
        title,
        description: desc,
        images: settings.default_og_image_url
          ? [optimizeSeoImage(settings.default_og_image_url, 1200)]
          : [],
      },
    };
  }

  // Level 2: Detail pages
  if (slugArray.length === 2) {
    let childSlug = slugArray[1];
    try {
      childSlug = decodeURIComponent(childSlug).trim();
    } catch {}
    let dynamicTitle = fallbackTitle;
    let dynamicDesc = "";
    let ogImage = settings.default_og_image_url || "";
    let publishedTime: string | undefined;
    let modifiedTime: string | undefined;
    let authors: string[] | undefined;
    let keywords: string[] = [];

    let getAlternatesFn = (loc: string): string | null => {
      const pSeg =
        pagesContentService.getCorePageSegment(dbPage, loc) || dbPage.slug;
      return `/${pSeg}/${childSlug}`;
    };

    if (dbPage.slug === "packages") {
      const pkg = await packagesService.getPackageBySlug(childSlug);
      if (!pkg) {
        notFound();
        return {};
      }
      dynamicTitle = pkg.title?.[params.locale] || pkg.title?.en || "";
      dynamicDesc =
        pkg.meta_description?.[params.locale] ||
        pkg.meta_description?.en ||
        pkg.description?.[params.locale] ||
        pkg.description?.en ||
        "";
      ogImage =
        pkg.gallery_images && pkg.gallery_images.length > 0
          ? pkg.gallery_images[0]
          : pkg.cover_image || ogImage;
      keywords =
        pkg.meta_keywords?.[params.locale] ||
        pkg.meta_keywords?.en ||
        // biome-ignore lint/suspicious/noExplicitAny: Dynamic data
        (pkg as any).meta_keywords ||
        [];
      getAlternatesFn = (loc: string) => {
        const pSeg =
          pagesContentService.getCorePageSegment(dbPage, loc) || "packages";
        const pkgTitle = pkg.title?.[loc];
        const pkgSeg = pkgTitle
          ? generateNativeSlug(pkgTitle) || pkg.slug
          : pkg.slug;
        return `/${pSeg}/${pkgSeg}`;
      };
    } else if (dbPage.slug === "locations") {
      const locItem = await locationsService.getLocationBySlug(childSlug);
      if (!locItem) {
        notFound();
        return {};
      }
      const rawLocTitle =
        locItem.title?.[params.locale] || locItem.title?.en || "";
      const locTitleLower = rawLocTitle.toLowerCase();
      const hasPhotoIntent =
        locTitleLower.includes("photoshoot") ||
        locTitleLower.includes("photo") ||
        locTitleLower.includes("fotoğraf") ||
        locTitleLower.includes("фото") ||
        locTitleLower.includes("تصوير") ||
        locTitleLower.includes("摄影");
      const locSeoSuffixByLocale: Record<string, string> = {
        en: "Photoshoot & Istanbul Photographer",
        tr: "Fotoğraf Çekimi & İstanbul Fotoğrafçısı",
        de: "Fotoshooting & Fotograf in Istanbul",
        fr: "Séance Photo & Photographe à Istanbul",
        es: "Sesión de Fotos & Fotógrafo en Estambul",
        ru: "Фотосессия и фотограф в Стамбуле",
        ar: "جلسة تصوير ومصور في إسطنبول",
        zh: "伊斯坦布尔旅拍摄影",
        ro: "Ședință Foto & Fotograf în Istanbul",
      };
      dynamicTitle =
        rawLocTitle && !hasPhotoIntent
          ? `${rawLocTitle} ${locSeoSuffixByLocale[params.locale] || locSeoSuffixByLocale.en}`
          : rawLocTitle;
      dynamicDesc =
        locItem.description?.[params.locale] || locItem.description?.en || "";
      ogImage =
        locItem.cover_image ||
        (locItem.gallery_images && locItem.gallery_images.length > 0
          ? locItem.gallery_images[0]
          : ogImage);
      // biome-ignore lint/suspicious/noExplicitAny: Dynamic data
      keywords = (locItem as any).meta_keywords || [];
      getAlternatesFn = (loc: string) => {
        const pSeg =
          pagesContentService.getCorePageSegment(dbPage, loc) || "locations";
        const locTitle = locItem.title?.[loc];
        const locSeg = locTitle
          ? generateNativeSlug(locTitle) || locItem.slug
          : locItem.slug;
        return `/${pSeg}/${locSeg}`;
      };
    } else if (dbPage.slug === "blog") {
      const { getBlogPostBySlug, getBlogPostByIdWithAllTranslations } =
        await import("@/lib/blog/blog-service");
      const aliasedBlogSlug =
        LEGACY_BLOG_SLUG_REDIRECTS[params.locale]?.[childSlug.toLowerCase()] ||
        childSlug;
      // biome-ignore lint/suspicious/noExplicitAny: Dynamic data
      const post = await getBlogPostBySlug(
        aliasedBlogSlug,
        params.locale as any,
      );
      if (post && post.translation?.locale === params.locale) {
        dynamicTitle = post.translation.title;
        dynamicDesc =
          post.translation.meta_description ||
          post.translation.excerpt ||
          post.translation.content;
        ogImage = post.featured_image || ogImage;
        publishedTime = post.published_at || post.created_at;
        modifiedTime = post.updated_at;
        keywords = post.translation.meta_keywords || [];
        if (post.author?.name) {
          authors = [post.author.name];
        }
        const fullPost = await getBlogPostByIdWithAllTranslations(post.id);
        if (fullPost?.translations) {
          getAlternatesFn = (loc: string) => {
            const pSeg =
              pagesContentService.getCorePageSegment(dbPage, loc) || "blog";
            // biome-ignore lint/suspicious/noExplicitAny: Dynamic data
            const locTranslation = (fullPost.translations as any)[loc];
            if (!locTranslation) return null;

            const tSlug = locTranslation.slug;
            return `/${pSeg}/${tSlug}`;
          };
        }
      } else {
        notFound();
        return {};
      }
    } else {
      notFound();
      return {};
    }

    const formattedTitle = formatPageTitle(dynamicTitle, fallbackTitle);
    const desc = generateSeoDescription(dynamicDesc, 155, params.locale);

    const currentPath = getAlternatesFn(params.locale);
    const fallbackEnPath =
      !currentPath && dbPage.slug === "blog" ? getAlternatesFn("en") : null;
    const detailCanonical = currentPath
      ? encodeURI(`${baseUrl}/${params.locale}${currentPath}`)
      : fallbackEnPath
        ? encodeURI(`${baseUrl}/en${fallbackEnPath}`)
        : encodeURI(`${baseUrl}/${params.locale}/${rootSlug}/${childSlug}`);

    return {
      title: { absolute: formattedTitle },
      description: desc,
      keywords: keywords.length > 0 ? keywords : undefined,
      robots: {
        index: true,
        follow: true,
        "max-video-preview": -1,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
      alternates: {
        canonical: detailCanonical,
        ...getAlternates(getAlternatesFn),
      },
      openGraph: constructOpenGraph(
        formattedTitle,
        desc,
        ogImage,
        fallbackTitle,
        params.locale,
        dbPage.slug === "blog"
          ? {
              url: detailCanonical,
              type: "article",
              publishedTime,
              modifiedTime,
              authors,
              tags: keywords.length > 0 ? keywords : undefined,
            }
          : { url: detailCanonical },
      ),
      twitter: {
        card: "summary_large_image",
        title: formattedTitle,
        description: desc,
        images: ogImage ? [optimizeSeoImage(ogImage, 1200)] : [],
      },
    };
  }

  return { title: { absolute: fallbackTitle || "Website" } };
}

export default async function GenericCorePage(props: {
  params: Promise<{ locale: string; slug: string[] }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await props.params;
  setRequestLocale(params.locale);
  const slugArray = params.slug || [];

  const rootSlug = slugArray[0];
  const rawDbPage = await pagesContentService.getPageBySlug(rootSlug);
  const dbPage =
    rawDbPage &&
    rawDbPage.slug !== "home" &&
    !rawDbPage.slug.startsWith("home-")
      ? rawDbPage
      : null;

  // Canonical redirect: any slug that belongs to another locale (or differs
  // in casing/encoding) is permanently redirected to this locale's canonical URL.
  if (dbPage?.is_active && slugArray.length >= 1 && slugArray.length <= 3) {
    const { generateNativeSlug } = await import("@/lib/slug-generator");
    const normalize = (s: string) => {
      try {
        return decodeURIComponent(s).trim().toLowerCase();
      } catch {
        return s.toLowerCase();
      }
    };

    const expectedRoot =
      pagesContentService.getCorePageSegment(dbPage, params.locale) ||
      dbPage.slug;

    const expectedSegments = [expectedRoot];
    let resolvable = true;

    if (slugArray.length === 2) {
      let expectedChild = normalize(slugArray[1]);
      if (dbPage.slug === "packages") {
        const pkg = await packagesService.getPackageBySlug(slugArray[1]);
        if (pkg) {
          const t = pkg.title?.[params.locale];
          expectedChild = t ? generateNativeSlug(t) || pkg.slug : pkg.slug;
        } else {
          resolvable = false;
        }
      } else if (dbPage.slug === "locations") {
        const loc = await locationsService.getLocationBySlug(slugArray[1]);
        if (loc) {
          const t = loc.title?.[params.locale];
          expectedChild = t ? generateNativeSlug(t) || loc.slug : loc.slug;
        } else {
          resolvable = false;
        }
      } else if (dbPage.slug === "blog") {
        const legacyBlogTarget =
          LEGACY_BLOG_SLUG_REDIRECTS[params.locale]?.[normalize(slugArray[1])];
        if (legacyBlogTarget) {
          expectedChild = legacyBlogTarget;
        } else {
          const { getBlogPostBySlug } = await import("@/lib/blog/blog-service");
          const post = await getBlogPostBySlug(
            slugArray[1],
            // biome-ignore lint/suspicious/noExplicitAny: Dynamic data
            params.locale as any,
          );
          if (post?.translation?.slug) {
            expectedChild = post.translation.slug;
          } else {
            resolvable = false;
          }
        }
      } else {
        resolvable = false;
      }
      expectedSegments.push(expectedChild);
    } else if (slugArray.length === 3) {
      const resolvedType = resolveBlogTaxonomyType(slugArray[1]);
      const taxSlug = normalize(slugArray[2]);
      if (dbPage.slug === "blog" && resolvedType) {
        const exists =
          resolvedType === "category"
            ? await getBlogCategoryBySlug(
                taxSlug,
                // biome-ignore lint/suspicious/noExplicitAny: Dynamic data
                params.locale as any,
              )
            : await getBlogTagBySlug(
                taxSlug,
                // biome-ignore lint/suspicious/noExplicitAny: Dynamic data
                params.locale as any,
              );
        if (exists) {
          const canonicalTaxSeg = getBlogTaxonomySegment(
            resolvedType,
            params.locale,
          );
          const canonicalChildSeg =
            resolvedType === "category"
              ? getLocalizedCategorySlug(exists as any)
              : getLocalizedTagSlug(exists as any);
          expectedSegments.push(canonicalTaxSeg, canonicalChildSeg);
        } else {
          resolvable = false;
        }
      } else {
        resolvable = false;
      }
    }

    const matches =
      slugArray.length === expectedSegments.length &&
      slugArray.every(
        (seg, i) => normalize(seg) === expectedSegments[i].toLowerCase(),
      );

    if (resolvable && !matches) {
      const sp = await props.searchParams;
      const qs = new URLSearchParams();
      for (const [key, value] of Object.entries(sp || {})) {
        if (Array.isArray(value)) {
          for (const v of value) qs.append(key, v);
        } else if (value !== undefined) {
          qs.set(key, value);
        }
      }
      const query = qs.toString();
      permanentRedirect(
        `${encodeURI(`/${params.locale}/${expectedSegments.join("/")}`)}${query ? `?${query}` : ""}`,
      );
    }
  }

  // Level 3+ Deep nested pages
  if (slugArray.length > 2) {
    if (slugArray.length === 3 && dbPage?.slug === "blog") {
      const resolvedType = resolveBlogTaxonomyType(slugArray[1]);
      if (resolvedType) {
        return (
          <BlogCategoryContent
            // biome-ignore lint/suspicious/noExplicitAny: Props mismatch
            params={props.params as any}
            // biome-ignore lint/suspicious/noExplicitAny: Props mismatch
            searchParams={props.searchParams as any}
            type={resolvedType}
            slug={slugArray[2]}
          />
        );
      }
    }
    notFound(); // Max depth supported is 3
  }

  if (!dbPage?.is_active) {
    notFound();
  }

  // Level 1 Handling
  if (slugArray.length === 1) {
    switch (dbPage.slug) {
      case "about":
        return (
          <AboutPageContent
            params={Promise.resolve({ locale: params.locale, slug: rootSlug })}
          />
        );
      case "packages":
        return (
          <PackagesPageContent
            params={Promise.resolve({ locale: params.locale, slug: rootSlug })}
          />
        );
      case "locations":
        return (
          <LocationsPageContent
            params={{ locale: params.locale, slug: rootSlug }}
          />
        );
      case "blog":
        return (
          <BlogPageContent
            params={
              // biome-ignore lint/suspicious/noExplicitAny: Props mismatch
              Promise.resolve({ locale: params.locale, slug: rootSlug }) as any
            }
            // biome-ignore lint/suspicious/noExplicitAny: Props mismatch
            searchParams={props.searchParams as any}
          />
        );
      case "contact":
        return (
          <ContactPageContent
            params={Promise.resolve({ locale: params.locale, slug: rootSlug })}
          />
        );
      case "privacy":
        return (
          <PrivacyPageContent
            params={Promise.resolve({ locale: params.locale, slug: rootSlug })}
          />
        );
      default:
        notFound();
    }
  }

  // Level 2 Handling (Children dynamic routing!)
  if (slugArray.length === 2) {
    const childSlug = slugArray[1];

    switch (dbPage.slug) {
      case "locations":
        return (
          <LocationDetailPageContent
            locale={params.locale}
            slug={childSlug}
            parentSlug={rootSlug}
          />
        );
      case "packages":
        return (
          <PackageDetailPageContent
            locale={params.locale}
            slug={childSlug}
            parentSlug={rootSlug}
          />
        );
      case "blog":
        return (
          <BlogDetailPageContent
            locale={params.locale}
            slug={childSlug}
            parentSlug={rootSlug}
          />
        );
      // Additional depth structures could be added here in the future
      default:
        notFound();
    }
  }

  notFound();
}
