import NextLink from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { BlogCard } from "@/components/blog-card";
import { BreadcrumbNav } from "@/components/breadcrumb-nav";
import { PageHeroSection } from "@/components/page-hero-section";
import { SchemaInjector } from "@/components/schema-injector";
import {
  getBlogCategoryBySlug,
  getBlogTagBySlug,
  getPublishedBlogPosts,
} from "@/lib/blog/blog-service";
import {
  getLocalizedCategorySlug,
  getLocalizedTagSlug,
} from "@/lib/blog/blog-utils";
import { getBlogTaxonomySegment } from "@/lib/core-page-slugs";
import { pagesContentService } from "@/lib/pages-content-service";
import {
  buildCollectionPageSchema,
  enrichSeoDescription,
  generateSeoDescription,
  getBaseUrl,
  isIndexableBlogTranslation,
  normalizeSchemaUrl,
} from "@/lib/seo-utils";
import { settingsService } from "@/lib/settings-service";
import type { Locale } from "@/types/blog";

export async function BlogCategoryContent({
  params,
  type,
  slug,
}: {
  params: Promise<{ locale: Locale }>;
  searchParams?: Promise<{ page?: string }>;
  type: "category" | "tag";
  slug: string;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "blog" });
  const page = 1;

  const [dbPage, settings] = await Promise.all([
    pagesContentService.getPageBySlug("blog"),
    settingsService.getSettings(),
  ]);
  const parentSegment =
    pagesContentService.getCorePageSegment(dbPage || "blog", locale) || "blog";
  const baseUrl = getBaseUrl(settings.app_base_url);

  let decodedSlug = slug;
  try {
    decodedSlug = decodeURIComponent(slug).trim();
  } catch {}

  let dynamicTitle = "";
  let dynamicSubtitle = "";
  let categoryId: string | undefined;
  let tagId: string | undefined;
  let canonicalChildSlug = decodedSlug;

  if (type === "category") {
    const category = await getBlogCategoryBySlug(decodedSlug, locale);
    if (!category) notFound();
    dynamicTitle = category.translation?.name || category.slug;
    dynamicSubtitle = category.translation?.description || "";
    categoryId = category.id;
    canonicalChildSlug = getLocalizedCategorySlug(category);
  } else {
    const tag = await getBlogTagBySlug(decodedSlug, locale);
    if (!tag) notFound();
    dynamicTitle = `#${tag.translation?.name || tag.slug}`;
    dynamicSubtitle = "";
    tagId = tag.id;
    canonicalChildSlug = getLocalizedTagSlug(tag);
  }

  const canonicalTaxSegment = getBlogTaxonomySegment(type, locale);

  const { posts: rawPosts, pagination } = await getPublishedBlogPosts({
    page,
    limit: 100,
    locale,
    category_id: categoryId,
    tag_id: tagId,
    sort_by: "published_at",
    sort_order: "desc",
  });

  const posts = rawPosts.filter((post) =>
    isIndexableBlogTranslation(locale, post.translation?.content),
  );

  if (page > 1 && page > Math.max(1, pagination.totalPages)) {
    notFound();
  }

  const canonicalPath = `/${locale}/${parentSegment}/${canonicalTaxSegment}/${canonicalChildSlug}`;
  const pageUrl = `${normalizeSchemaUrl(`${baseUrl}${canonicalPath}`)}${page > 1 ? `?page=${page}` : ""}`;

  const shouldInjectCollectionSchema = type === "category" && posts.length > 0;
  const collectionSchema = shouldInjectCollectionSchema
    ? buildCollectionPageSchema({
        name: page > 1 ? `${dynamicTitle} - ${page}` : dynamicTitle,
        description:
          generateSeoDescription(dynamicSubtitle, 155, locale) ||
          enrichSeoDescription(
            dynamicTitle,
            `category-${canonicalChildSlug}`,
            locale,
          ),
        url: pageUrl,
        inLanguage: locale,
        items: posts.map((post) => ({
          name: post.translation.title,
          description: post.translation.excerpt
            ? generateSeoDescription(post.translation.excerpt, 155, locale)
            : undefined,
          url: normalizeSchemaUrl(
            `${baseUrl}/${locale}/${parentSegment}/${post.translation.slug}`,
          ),
          image: post.featured_image || undefined,
        })),
      })
    : null;

  return (
    <div>
      {collectionSchema && <SchemaInjector schema={collectionSchema} />}
      <BreadcrumbNav
        customLastLabel={dynamicTitle}
        customParentLabel={
          dbPage?.content?.nav_title?.[locale] ||
          dbPage?.title?.[locale] ||
          dbPage?.title?.en ||
          undefined
        }
        customParentHref={`/${locale}/${parentSegment}`}
        baseUrl={baseUrl}
      />
      <PageHeroSection title={dynamicTitle} subtitle={dynamicSubtitle} />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 section-contain-auto">
        <div className="mx-auto">
          {posts.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-muted-foreground">{t("no_posts")}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7 mb-12">
              {posts.map((post) => (
                <BlogCard
                  key={post.id}
                  post={post}
                  locale={locale}
                  parentSegment={parentSegment}
                />
              ))}
            </div>
          )}

          {pagination.totalPages > 1 && (
            <div className="flex justify-center gap-4 items-center mt-8">
              {page > 1 && (
                <NextLink
                  href={
                    page - 1 <= 1
                      ? canonicalPath
                      : `${canonicalPath}?page=${page - 1}`
                  }
                  className="px-6 py-2.5 border border-border/70 rounded-full hover:bg-muted/60 transition-colors font-medium shadow-[var(--shadow-sm)] text-sm"
                >
                  {t("previous")}
                </NextLink>
              )}
              <span className="px-4 py-2 text-xs font-medium text-muted-foreground tabular-nums">
                {t("page", { current: page, total: pagination.totalPages })}
              </span>
              {page < pagination.totalPages && (
                <NextLink
                  href={`${canonicalPath}?page=${page + 1}`}
                  className="px-6 py-2.5 border border-border/70 rounded-full hover:bg-muted/60 transition-colors font-medium shadow-[var(--shadow-sm)] text-sm"
                >
                  {t("next")}
                </NextLink>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
