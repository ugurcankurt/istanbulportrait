import { ArrowRight } from "lucide-react";
import Image from "next/image";
import NextLink from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import ReactMarkdown from "react-markdown";
import rehypeRaw from "rehype-raw";
import rehypeSlug from "rehype-slug";
import remarkGfm from "remark-gfm";
import { BlogAuthor } from "@/components/blog-author";
import { BlogCard } from "@/components/blog-card";
import { BlogSummary } from "@/components/blog-summary";
import { BreadcrumbNav } from "@/components/breadcrumb-nav";
import { PackagesSection } from "@/components/packages-section";
import { SchemaInjector } from "@/components/schema-injector";
import { TableOfContents } from "@/components/table-of-contents";
import { TravelGuideLeadMagnet } from "@/components/travel-guide-lead-magnet";
import {
  getBlogPostBySlug,
  getPublishedBlogPosts,
  getSalvagedBlogSlug,
} from "@/lib/blog/blog-service";
import {
  formatBlogDate,
  getLocalizedCategorySlug,
  getLocalizedTagSlug,
} from "@/lib/blog/blog-utils";
import { getBlogTaxonomySegment } from "@/lib/core-page-slugs";
import { getCachedPackageReviewStatsMap } from "@/lib/package-reviews-service";
import { pagesContentService } from "@/lib/pages-content-service";
import {
  getCachedActiveDiscounts,
  getCachedActivePackages,
} from "@/lib/public-cache";
import {
  buildArticleSchema,
  generateSeoDescription,
  getBaseUrl,
  isIndexableBlogTranslation,
  normalizeSchemaUrl,
  normalizeSocialUrl,
  toStorageProxyPath,
} from "@/lib/seo-utils";
import { settingsService } from "@/lib/settings-service";
import type { Locale } from "@/types/blog";

export async function BlogDetailPageContent({
  locale,
  slug,
  parentSlug,
}: {
  locale: string;
  slug: string;
  parentSlug: string;
}) {
  const decodedSlug = decodeURIComponent(slug);
  const [post, settings, blogPage] = await Promise.all([
    getBlogPostBySlug(decodedSlug, locale as Locale),
    settingsService.getSettings(),
    pagesContentService.getPageBySlug("blog"),
  ]);
  const canonicalParentSlug =
    pagesContentService.getCorePageSegment(blogPage || "blog", locale) ||
    parentSlug;
  const t = await getTranslations({ locale, namespace: "blog" });
  const baseUrl = getBaseUrl(settings.app_base_url);

  if (post?.status !== "published" || post.translation.locale !== locale) {
    // Attempt to salvage the navigation by checking if the slug belongs to another language
    const salvagedSlug = await getSalvagedBlogSlug(decodedSlug, locale);
    if (salvagedSlug && salvagedSlug !== decodedSlug) {
      permanentRedirect(
        `/${locale}/${canonicalParentSlug}/${encodeURIComponent(salvagedSlug)}`,
      );
    }
    notFound();
  }

  // Fetch related posts & Istanbul packages in parallel for contextual internal linking
  const [
    { posts: allRecentPosts },
    packagesPage,
    activePackages,
    activeDiscounts,
    packageReviewStatsMap,
    tPackages,
  ] = await Promise.all([
    getPublishedBlogPosts({
      page: 1,
      limit: 10,
      locale: locale as Locale,
      sort_by: "published_at",
      sort_order: "desc",
    }),
    pagesContentService.getPageBySlug("packages"),
    getCachedActivePackages(),
    getCachedActiveDiscounts(),
    getCachedPackageReviewStatsMap(),
    getTranslations({ locale, namespace: "packages" }),
  ]);
  const relatedPosts = allRecentPosts
    .filter(
      (p) =>
        p.id !== post.id &&
        isIndexableBlogTranslation(locale, p.translation?.content),
    )
    .slice(0, 3);
  const packagesParentSegment =
    pagesContentService.getCorePageSegment(
      packagesPage || "packages",
      locale,
    ) || "packages";
  const recommendedPackages = (activePackages || [])
    .filter((p) => !p.slug.toLowerCase().includes("cappadocia"))
    .slice(0, 4)
    .map((pkg) => ({
      ...pkg,
      title: {
        en: pkg.title?.en || pkg.slug,
        ...(pkg.title?.[locale] ? { [locale]: pkg.title[locale] } : {}),
      },
      description: { en: "" },
      duration: {
        en: pkg.duration?.en || "",
        ...(pkg.duration?.[locale] ? { [locale]: pkg.duration[locale] } : {}),
      },
      features: {
        en: pkg.features?.en || [],
        ...(pkg.features?.[locale] ? { [locale]: pkg.features[locale] } : {}),
      },
      gallery_images: [] as string[],
    }));

  return (
    <div>
      <SchemaInjector
        schema={buildArticleSchema({
          title: post.translation.title,
          description: generateSeoDescription(
            post.translation.meta_description ||
              post.translation.excerpt ||
              post.translation.content,
            155,
            locale,
          ),
          wordCount: post.translation.content
            ? post.translation.content.trim().split(/\s+/).length
            : undefined,
          articleSection:
            post.categories?.[0]?.category?.translation?.name || undefined,
          image: post.featured_image || settings.default_og_image_url || "",
          datePublished: post.published_at || post.created_at,
          dateModified: post.updated_at || post.published_at || post.created_at,
          authorName:
            post.author?.name ||
            settings.founder_name ||
            settings.site_name ||
            "Author",
          founderName: settings.founder_name || undefined,
          authorUrl: `${baseUrl}/${locale}/${pagesContentService.getCorePageSegment("about", locale) || "about"}`,
          authorImage: post.author?.avatar_url || undefined,
          authorBio:
            post.author?.bio?.[locale as keyof typeof post.author.bio] ||
            undefined,
          authorUrls: post.author?.social_links
            ? Array.from(
                new Set(
                  Object.values(post.author.social_links)
                    .map((v) =>
                      normalizeSocialUrl(typeof v === "string" ? v : ""),
                    )
                    .filter(Boolean) as string[],
                ),
              )
            : undefined,
          publisherName:
            settings.organization_name || settings.site_name || undefined,
          publisherLogo:
            settings.logo_url || settings.default_og_image_url || undefined,
          inLanguage: locale,
          keywords: post.translation.meta_keywords || [],
          url: normalizeSchemaUrl(
            `${baseUrl}/${locale}/${canonicalParentSlug}/${post.translation.slug}`,
          ),
        })}
      />

      <BreadcrumbNav
        customLastLabel={post.translation.title}
        customParentLabel={blogPage?.content?.nav_title?.[locale] || undefined}
        customParentHref={`/${locale}/${canonicalParentSlug}`}
        baseUrl={baseUrl}
      />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 lg:py-14">
        <article className="w-full">
          {/* Full-Width Left-Aligned Editorial Article Header (matches site-wide grid) */}
          <header className="mb-10 sm:mb-12">
            <div className="max-w-4xl mb-6 sm:mb-8">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] sm:text-xs font-medium uppercase tracking-widest text-muted-foreground tabular-nums mb-3.5 sm:mb-4">
                {post.categories?.[0]?.category && (
                  <>
                    <span className="text-primary">
                      {post.categories[0].category.translation?.name ||
                        post.categories[0].category.slug}
                    </span>
                    <span aria-hidden="true" className="text-border">
                      ·
                    </span>
                  </>
                )}
                <time dateTime={post.published_at || post.created_at}>
                  {formatBlogDate(
                    post.published_at || post.created_at,
                    locale as Locale,
                  )}
                </time>
                <span aria-hidden="true" className="text-border">
                  ·
                </span>
                <span>
                  {t("reading_time", { minutes: post.reading_time_minutes })}
                </span>
              </div>

              <h1 className="text-fluid-h1 font-serif font-normal text-foreground text-balance">
                {post.translation.title}
              </h1>
            </div>

            {post.featured_image && (
              <div className="relative aspect-[16/9] lg:aspect-[16/7] w-full rounded-2xl overflow-hidden shadow-[var(--shadow-md)] border border-border/75 bg-muted img-frame">
                <Image
                  src={toStorageProxyPath(post.featured_image)}
                  alt={post.translation.title}
                  fill
                  preload
                  fetchPriority="high"
                  className="object-cover object-[center_28%]"
                  sizes="(max-width: 1280px) 100vw, 1280px"
                />
              </div>
            )}
          </header>

          {/* Full-Container 8/4 Asymmetric Editorial Layout (matches Package Detail & Hub pages) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            {/* Main Editorial Content — Left 8 Cols */}
            <div className="lg:col-span-8 min-w-0">
              {/* AI Summary / Key Takeaways */}
              {post.translation.excerpt && (
                <div className="[&>aside]:mt-0">
                  <BlogSummary summary={post.translation.excerpt} />
                </div>
              )}

              {/* Mobile-only inline Table of Contents */}
              <div className="lg:hidden mb-8">
                <TableOfContents
                  content={post.translation.content}
                  title={t("table_of_contents")}
                />
              </div>

              {/* Article Prose */}
              <div className="prose prose-base sm:prose-lg dark:prose-invert max-w-none prose-headings:font-serif prose-headings:font-normal prose-headings:tracking-tight prose-h2:text-2xl sm:prose-h2:text-3xl prose-h2:mt-10 prose-h2:mb-4 prose-h3:text-xl sm:prose-h3:text-2xl prose-h3:mt-8 prose-h3:mb-3 prose-p:leading-relaxed prose-p:text-foreground/85 prose-li:text-foreground/85 prose-a:text-primary prose-a:underline-offset-4 hover:prose-a:decoration-primary prose-img:rounded-2xl prose-img:border prose-img:border-border/75 prose-img:shadow-[var(--shadow-sm)]">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  rehypePlugins={[rehypeRaw, rehypeSlug]}
                  components={{
                    img: ({ src, alt, ...imgProps }) => (
                      // biome-ignore lint/performance/noImgElement: Markdown body renders arbitrary remote/inline editorial images
                      <img
                        {...imgProps}
                        src={
                          typeof src === "string"
                            ? toStorageProxyPath(src)
                            : src
                        }
                        alt={alt || ""}
                        width={1200}
                        height={800}
                        className="w-full h-auto"
                        loading="lazy"
                        decoding="async"
                      />
                    ),
                  }}
                >
                  {post.translation.content}
                </ReactMarkdown>
              </div>

              {/* Author Bio */}
              <BlogAuthor
                author={post.author}
                siteSettings={settingsService.toPublicSettings(
                  settings,
                  locale,
                )}
                aboutUrl={`/${locale}/${pagesContentService.getCorePageSegment("about", locale) || "about"}`}
              />

              {/* Istanbul Travel-Date Lead Magnet (System 1) */}
              <div className="mt-10 section-contain-auto">
                <TravelGuideLeadMagnet contextSlug={`blog:${slug}`} />
              </div>

              {/* Categories & Tags */}
              {((post.categories && post.categories.length > 0) ||
                (post.tags && post.tags.length > 0)) && (
                <footer className="mt-10 pt-8 border-t border-border/60 section-contain-auto">
                  <div className="grid sm:grid-cols-2 gap-6">
                    {post.categories && post.categories.length > 0 && (
                      <div>
                        <h2 className="text-[11px] font-medium uppercase tracking-widest text-muted-foreground mb-3">
                          {t("categories")}
                        </h2>
                        <div className="flex flex-wrap gap-2">
                          {post.categories.map((cat) => (
                            <NextLink
                              key={cat.category.id}
                              href={`/${locale}/${canonicalParentSlug}/${getBlogTaxonomySegment("category", locale)}/${getLocalizedCategorySlug(cat.category)}`}
                              className="inline-flex items-center px-3.5 py-1.5 rounded-full text-xs font-medium bg-card hover:border-primary/40 hover:text-primary text-foreground border border-border/75 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                            >
                              {cat.category.translation?.name ||
                                cat.category.slug}
                            </NextLink>
                          ))}
                        </div>
                      </div>
                    )}

                    {post.tags && post.tags.length > 0 && (
                      <div>
                        <h2 className="text-[11px] font-medium uppercase tracking-widest text-muted-foreground mb-3">
                          {t("tags")}
                        </h2>
                        <div className="flex flex-wrap gap-2">
                          {post.tags.map((tag) => (
                            <NextLink
                              key={tag.tag.id}
                              href={`/${locale}/${canonicalParentSlug}/${getBlogTaxonomySegment("tag", locale)}/${getLocalizedTagSlug(tag.tag)}`}
                              className="inline-flex items-center px-3.5 py-1.5 border border-border/75 bg-card hover:border-primary/40 hover:text-primary rounded-full text-xs font-medium text-muted-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                            >
                              #{tag.tag.translation?.name || tag.tag.slug}
                            </NextLink>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </footer>
              )}
            </div>

            {/* Sticky Editorial Sidebar — Right 4 Cols (Desktop) */}
            <aside className="hidden lg:flex lg:col-span-4 lg:sticky lg:top-24 flex-col gap-6">
              <TableOfContents
                content={post.translation.content}
                title={t("table_of_contents")}
              />

              <div className="rounded-2xl border border-border/75 bg-card shadow-[var(--shadow-sm)] p-6 space-y-3">
                <p className="text-[11px] font-medium uppercase tracking-widest text-primary">
                  {(
                    {
                      en: "Istanbul Studio",
                      de: "Istanbul Studio",
                      fr: "Studio Istanbul",
                      es: "Estudio Estambul",
                      ru: "Студия в Стамбуле",
                      ro: "Studio Istanbul",
                    } as Record<string, string>
                  )[locale] || "Istanbul Studio"}
                </p>
                <h2 className="text-xl font-serif font-normal text-foreground leading-snug tracking-tight">
                  {tPackages("title")}
                </h2>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {tPackages("subtitle")}
                </p>
                <div className="pt-2">
                  <NextLink
                    href={`/${locale}/${packagesParentSegment}`}
                    className="group inline-flex items-center justify-center gap-2 w-full h-11 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-medium shadow-[var(--shadow-sm)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  >
                    <span>
                      {(
                        {
                          en: "Explore Packages",
                          de: "Pakete ansehen",
                          fr: "Voir les forfaits",
                          es: "Ver paquetes",
                          ru: "Смотреть пакеты",
                          ro: "Vezi pachetele",
                        } as Record<string, string>
                      )[locale] || "Explore Packages"}
                    </span>
                    <ArrowRight
                      aria-hidden="true"
                      className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none rtl:rotate-180"
                    />
                  </NextLink>
                  <NextLink
                    href={`/${locale}`}
                    className="group inline-flex items-center gap-1.5 pt-2 text-xs font-medium text-muted-foreground hover:text-primary transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  >
                    <span>
                      {(
                        {
                          en: "Book a local Istanbul photographer",
                          de: "Lokalen Fotograf in Istanbul buchen",
                          fr: "Réserver un photographe à Istanbul",
                          es: "Reservar fotógrafo en Estambul",
                          ru: "Забронировать фотографа в Стамбуле",
                          ro: "Rezervă un fotograf în Istanbul",
                        } as Record<string, string>
                      )[locale] || "Book a local Istanbul photographer"}
                    </span>
                    <ArrowRight
                      aria-hidden="true"
                      className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none rtl:rotate-180"
                    />
                  </NextLink>
                </div>
              </div>
            </aside>
          </div>
        </article>
      </div>

      {/* Contextual Internal Linking: Recommended Istanbul Photoshoot Packages (full container width) */}
      {recommendedPackages.length > 0 && (
        <div className="border-t border-border/60 bg-muted/15 section-contain-auto">
          <PackagesSection
            dbPackages={recommendedPackages}
            activeDiscounts={activeDiscounts}
            packageRatings={packageReviewStatsMap}
            parentSlug={packagesParentSegment}
            header={
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 mb-8 sm:mb-10 border-b border-border/60">
                <div className="space-y-2 max-w-3xl">
                  <p className="text-[11px] font-medium uppercase tracking-widest text-primary">
                    {(
                      {
                        en: "Curated Sessions",
                        de: "Ausgewählte Pakete",
                        fr: "Séances Sélectionnées",
                        es: "Sesiones Seleccionadas",
                        ru: "Популярные пакеты",
                        ro: "Ședințe Selectate",
                      } as Record<string, string>
                    )[locale] || "Curated Sessions"}
                  </p>
                  <h2 className="text-fluid-h2 font-serif font-normal text-foreground text-balance">
                    {tPackages("title")}
                  </h2>
                  <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-[60ch]">
                    {tPackages("subtitle")}
                  </p>
                </div>
                <NextLink
                  href={`/${locale}/${packagesParentSegment}`}
                  className="group inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline underline-offset-4 shrink-0 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <span>
                    {(
                      {
                        en: "View all packages",
                        de: "Alle Pakete ansehen",
                        fr: "Voir tous les forfaits",
                        es: "Ver todos los paquetes",
                        ru: "Смотреть все пакеты",
                        ro: "Vezi toate pachetele",
                      } as Record<string, string>
                    )[locale] || "View all packages"}
                  </span>
                  <ArrowRight
                    aria-hidden="true"
                    className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none rtl:rotate-180"
                  />
                </NextLink>
              </div>
            }
          />
        </div>
      )}

      {/* Related Posts (full container width) */}
      {relatedPosts.length > 0 && (
        <section className="py-14 sm:py-20 border-t border-border/60 bg-background section-contain-auto">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 mb-8 sm:mb-10 border-b border-border/60">
              <div className="space-y-2">
                <p className="text-[11px] font-medium uppercase tracking-widest text-primary">
                  {(
                    {
                      en: "Keep Reading",
                      de: "Weiterlesen",
                      fr: "À Lire Aussi",
                      es: "Seguir Leyendo",
                      ru: "Читайте также",
                      ro: "Continuă Lectura",
                    } as Record<string, string>
                  )[locale] || "Keep Reading"}
                </p>
                <h2 className="text-fluid-h2 font-serif font-normal text-foreground text-balance">
                  {t("related_posts")}
                </h2>
              </div>
              <NextLink
                href={`/${locale}/${canonicalParentSlug}`}
                className="group inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline underline-offset-4 shrink-0 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <span>
                  {(
                    {
                      en: "View all guides",
                      de: "Alle Artikel ansehen",
                      fr: "Voir tous les articles",
                      es: "Ver todas las guías",
                      ru: "Все статьи",
                      ro: "Vezi toate articolele",
                    } as Record<string, string>
                  )[locale] || "View all guides"}
                </span>
                <ArrowRight
                  aria-hidden="true"
                  className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none rtl:rotate-180"
                />
              </NextLink>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {relatedPosts.map((relatedPost) => (
                <BlogCard
                  key={relatedPost.id}
                  // biome-ignore lint/suspicious/noExplicitAny: Type mismatch
                  post={relatedPost as any}
                  locale={locale}
                  parentSegment={canonicalParentSlug}
                  headingLevel="h3"
                />
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
