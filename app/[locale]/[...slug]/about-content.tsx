import { ExternalLink } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { AboutSection } from "@/components/about-section";
import { BreadcrumbNav } from "@/components/breadcrumb-nav";
import { PageHeroSection } from "@/components/page-hero-section";
import { SchemaInjector } from "@/components/schema-injector";
import { SeoEditorialSection } from "@/components/seo-editorial-section";
import { pagesContentService } from "@/lib/pages-content-service";
import { getCachedCompletedBookingsCount } from "@/lib/public-cache";
import {
  BRAND_PRESS_FEATURES,
  buildAboutPageSchema,
  enrichSeoDescription,
  getBaseUrl,
  normalizeSchemaUrl,
} from "@/lib/seo-utils";
import { settingsService } from "@/lib/settings-service";

export async function AboutPageContent({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;

  const [
    dbPage,
    settings,
    tAboutHighlights,
    tAboutCta,
    tHub,
    dynamicNavData,
    completedSessionsCount,
  ] = await Promise.all([
    pagesContentService.getPageBySlug("about"),
    settingsService.getSettings(),
    getTranslations({ locale, namespace: "about_highlights" }),
    getTranslations({ locale, namespace: "about_cta" }),
    getTranslations({ locale, namespace: "seo_hub" }),
    pagesContentService.getDynamicCoreNavData(locale),
    getCachedCompletedBookingsCount(),
  ]);

  const canonicalSegment =
    pagesContentService.getCorePageSegment(dbPage || "about", locale) || slug;

  const dynamicTitle = dbPage?.title?.[locale] || dbPage?.title?.en || "";
  const dynamicSubtitle =
    dbPage?.subtitle?.[locale] || dbPage?.subtitle?.en || "";

  const jobTitleByLocale: Record<string, string> = {
    en: "Portrait Photographer in Istanbul",
    de: "Porträtfotograf in Istanbul",
    fr: "Photographe Portraitiste à Istanbul",
    es: "Fotógrafo de Retratos en Estambul",
    ru: "Портретный фотограф в Стамбуле",
    ro: "Fotograf de Portret în Istanbul",
  };

  const baseUrl = getBaseUrl(settings.app_base_url);
  const aboutSchema = buildAboutPageSchema({
    name: dynamicTitle,
    description: enrichSeoDescription(dynamicSubtitle, "about", locale),
    url: normalizeSchemaUrl(`${baseUrl}/${locale}/${canonicalSegment}`),
    founderPerson: settings.founder_name
      ? {
          name: settings.founder_name,
          image: settings.founder_image_url || undefined,
          jobTitle: jobTitleByLocale[locale] || jobTitleByLocale.en,
        }
      : undefined,
  });

  const pressLabelsByLocale: Record<
    string,
    { label: string; photographer: string; director: string }
  > = {
    en: {
      label: "Featured In & Credits",
      photographer: "Credited as local photographer",
      director: "Directed by Uğur Cankurt",
    },
    de: {
      label: "Bekannt aus & Referenzen",
      photographer: "Genannt als lokaler Fotograf",
      director: "Regie: Uğur Cankurt",
    },
    fr: {
      label: "Vu dans & Crédits",
      photographer: "Crédité comme photographe local",
      director: "Réalisé par Uğur Cankurt",
    },
    es: {
      label: "Publicado en & Créditos",
      photographer: "Acreditado como fotógrafo local",
      director: "Dirigido por Uğur Cankurt",
    },
    ru: {
      label: "Упоминания в прессе и проекты",
      photographer: "Указан как местный фотограф",
      director: "Режиссёр: Угур Джанкурт",
    },
    ro: {
      label: "Menționat în & Proiecte",
      photographer: "Menționat ca fotograf local",
      director: "Regizat de Uğur Cankurt",
    },
  };
  const pressLabels = pressLabelsByLocale[locale] || pressLabelsByLocale.en;

  return (
    <div>
      <SchemaInjector schema={aboutSchema} />

      <BreadcrumbNav customLastLabel={dynamicTitle || undefined} />
      <div className="section-contain-auto">
        <PageHeroSection title={dynamicTitle} subtitle={dynamicSubtitle} />
      </div>

      <div className="section-contain-auto">
        <AboutSection
          // biome-ignore lint/suspicious/noExplicitAny: Type mismatch
          dbPage={dbPage as any}
          locale={locale}
          founderImageUrl={settings.founder_image_url}
          packagesHref={`/${dynamicNavData.packages?.path || "packages"}`}
          locationsHref={`/${dynamicNavData.locations?.path || "locations"}`}
          completedSessionsCount={completedSessionsCount}
          highlightsHeader={
            <h2
              key="highlights-header"
              className="text-3xl sm:text-4xl lg:text-5xl font-serif font-normal tracking-tight leading-tight text-center mb-8 sm:mb-10 lg:mb-12"
            >
              {tAboutHighlights("title")}
            </h2>
          }
          ctaHeader={
            <div key="cta-header">
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-serif font-normal tracking-tight leading-tight mb-4 sm:mb-6">
                {tAboutCta("title")}
              </h2>
              <p className="text-muted-foreground font-light mb-6 sm:mb-8 text-base sm:text-lg lg:text-xl px-2 max-w-2xl mx-auto leading-relaxed">
                {tAboutCta("description")}
              </p>
            </div>
          }
        />
      </div>

      {/* Verified Editorial Press Mentions (matches JSON-LD subjectOf) */}
      <section className="py-10 sm:py-12 border-t border-border/40">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-4xl">
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground text-center mb-5">
            {pressLabels.label}
          </p>
          <div className="grid grid-cols-1 gap-4">
            {BRAND_PRESS_FEATURES.map((feature) => (
              <a
                key={feature.url}
                href={feature.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-border/50 bg-background/60 px-6 py-5 transition-colors hover:border-primary/40 hover:bg-muted/30"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span className="font-semibold text-foreground">
                      {feature.publisherName}
                    </span>
                    <span>·</span>
                    <span>
                      {feature.role === "director"
                        ? pressLabels.director
                        : pressLabels.photographer}
                    </span>
                  </div>
                  <p className="text-sm sm:text-base font-serif text-foreground group-hover:text-primary transition-colors">
                    {feature.headline}
                  </p>
                </div>
                <ExternalLink className="w-4 h-4 text-muted-foreground group-hover:text-primary shrink-0 transition-colors" />
              </a>
            ))}
          </div>
        </div>
      </section>

      <SeoEditorialSection
        id="photographer-credentials"
        title={tHub("about.title")}
        subtitle={tHub("about.subtitle")}
        items={[
          {
            title: tHub("about.item1_title"),
            description: tHub("about.item1_desc"),
          },
          {
            title: tHub("about.item2_title"),
            description: tHub("about.item2_desc"),
          },
          {
            title: tHub("about.item3_title", { count: completedSessionsCount }),
            description: tHub("about.item3_desc"),
          },
        ]}
        links={[
          {
            href: `/${locale}/${dynamicNavData.packages?.path || "packages"}`,
            label: tHub("about.link_packages"),
          },
          {
            href: `/${locale}/${dynamicNavData.locations?.path || "locations"}`,
            label: tHub("about.link_locations"),
          },
          {
            href: `/${locale}/${dynamicNavData.blog?.path || "blog"}`,
            label: tHub("about.link_blog"),
          },
        ]}
      />
    </div>
  );
}
