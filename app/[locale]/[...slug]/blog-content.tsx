import NextLink from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { BlogCard } from "@/components/blog-card";
import { BreadcrumbNav } from "@/components/breadcrumb-nav";
import { PageHeroSection } from "@/components/page-hero-section";
import { SchemaInjector } from "@/components/schema-injector";
import { getPublishedBlogPosts } from "@/lib/blog/blog-service";
import { getLocalizedCategorySlug } from "@/lib/blog/blog-utils";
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

export async function BlogPageContent({
  params,
}: {
  params: Promise<{ locale: Locale }>;
  searchParams?: Promise<{ page?: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "blog" });
  const page = 1;

  const [dbPage, settings] = await Promise.all([
    pagesContentService.getPageBySlug("blog"),
    settingsService.getSettings(),
  ]);
  const dynamicTitle = dbPage?.title?.[locale] || dbPage?.title?.en || "blog";
  const dynamicSubtitle =
    dbPage?.subtitle?.[locale] || dbPage?.subtitle?.en || "";
  const parentSegment =
    pagesContentService.getCorePageSegment(dbPage || "blog", locale) || "blog";
  const baseUrl = getBaseUrl(settings.app_base_url);
  const canonicalPath = `/${locale}/${parentSegment}`;

  const { posts: rawPosts, pagination } = await getPublishedBlogPosts({
    page,
    limit: 100,
    locale,
    sort_by: "published_at",
    sort_order: "desc",
  });

  // Only list indexable translations so non-EN blog hubs do not pass internal link equity to noindex thin stubs
  const posts = rawPosts.filter((post) =>
    isIndexableBlogTranslation(locale, post.translation?.content),
  );

  if (page > 1 && page > Math.max(1, pagination.totalPages)) {
    notFound();
  }

  const pageUrl = `${normalizeSchemaUrl(`${baseUrl}${canonicalPath}`)}${page > 1 ? `?page=${page}` : ""}`;

  const categoryMap = new Map<
    string,
    {
      id: string;
      slug: string;
      color: string;
      icon?: string;
      name: string;
      count: number;
    }
  >();
  for (const post of posts) {
    for (const rel of post.categories || []) {
      const cat = rel.category;
      if (!cat) continue;
      const existing = categoryMap.get(cat.id);
      if (existing) {
        existing.count += 1;
      } else {
        categoryMap.set(cat.id, {
          id: cat.id,
          slug: getLocalizedCategorySlug(cat),
          color: cat.color,
          icon: cat.icon ?? undefined,
          name: cat.translation?.name || cat.slug,
          count: 1,
        });
      }
    }
  }
  const blogCategories = Array.from(categoryMap.values()).sort(
    (a, b) => b.count - a.count,
  );
  const categorySegment = getBlogTaxonomySegment("category", locale);

  const collectionSchema = buildCollectionPageSchema({
    name: page > 1 ? `${dynamicTitle} - ${page}` : dynamicTitle,
    description: enrichSeoDescription(dynamicSubtitle, "blog", locale),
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
  });

  return (
    <div>
      <SchemaInjector schema={collectionSchema} />
      <BreadcrumbNav
        customLastLabel={dbPage?.content?.nav_title?.[locale] || undefined}
        baseUrl={baseUrl}
      />
      <PageHeroSection title={dynamicTitle} subtitle={dynamicSubtitle} />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 section-contain-auto">
        <div className="mx-auto">
          {blogCategories.length > 0 && (
            <nav
              aria-label={t("categories")}
              className="flex flex-wrap items-center gap-2 mb-8 sm:mb-10"
            >
              {blogCategories.map((cat) => (
                <NextLink
                  key={cat.id}
                  href={`/${locale}/${parentSegment}/${categorySegment}/${cat.slug}`}
                  className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-medium tracking-wide bg-card hover:bg-secondary/60 text-foreground border border-border/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <span>{cat.name}</span>
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {cat.count}
                  </span>
                </NextLink>
              ))}
            </nav>
          )}

          {/* Blog Grid */}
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

          {/* Pagination */}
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
