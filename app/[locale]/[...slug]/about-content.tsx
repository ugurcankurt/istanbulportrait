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

  const aboutEyebrowsByLocale: Record<
    string,
    {
      approach: string;
      cta: string;
      press: string;
      credentials: string;
    }
  > = {
    en: {
      approach: "The Approach",
      cta: "Book a Session",
      press: "Press & Credits",
      credentials: "Studio Credentials",
    },
    de: {
      approach: "Unser Ansatz",
      cta: "Shooting buchen",
      press: "Presse & Referenzen",
      credentials: "Studio-Profil",
    },
    fr: {
      approach: "Notre Approche",
      cta: "Réserver une Séance",
      press: "Presse & Crédits",
      credentials: "Références Studio",
    },
    es: {
      approach: "Nuestro Enfoque",
      cta: "Reserva Tu Sesión",
      press: "Prensa y Créditos",
      credentials: "Credenciales",
    },
    ru: {
      approach: "Наш подход",
      cta: "Забронировать съёмку",
      press: "Пресса и проекты",
      credentials: "О студии",
    },
    ro: {
      approach: "Abordarea Noastră",
      cta: "Rezervă o Ședință",
      press: "Presă & Credite",
      credentials: "Experiență Studio",
    },
  };
  const aboutEyebrows =
    aboutEyebrowsByLocale[locale] || aboutEyebrowsByLocale.en;

  return (
    <div>
      <SchemaInjector schema={aboutSchema} />

      <BreadcrumbNav
        customLastLabel={dbPage?.content?.nav_title?.[locale] || undefined}
        baseUrl={baseUrl}
      />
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
            <div
              key="highlights-header"
              className="pb-6 mb-8 sm:mb-10 border-b border-border/60 space-y-2 max-w-3xl"
            >
              <p className="text-[11px] font-medium uppercase tracking-widest text-primary">
                {aboutEyebrows.approach}
              </p>
              <h2 className="text-fluid-h2 font-serif font-normal text-foreground text-balance">
                {tAboutHighlights("title")}
              </h2>
            </div>
          }
          ctaHeader={
            <div key="cta-header" className="space-y-3 mb-7 sm:mb-8">
              <p className="text-[11px] font-medium uppercase tracking-widest text-primary">
                {aboutEyebrows.cta}
              </p>
              <h2 className="text-fluid-h2 font-serif font-normal text-foreground text-balance">
                {tAboutCta("title")}
              </h2>
              <p className="text-muted-foreground text-base sm:text-lg max-w-[56ch] mx-auto leading-relaxed">
                {tAboutCta("description")}
              </p>
            </div>
          }
        />
      </div>

      {/* Verified Editorial Press Mentions — 4/8 Asymmetric Hairline Ledger (matches JSON-LD subjectOf) */}
      <section className="py-14 sm:py-20 border-t border-border/60 bg-background section-contain-auto">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            <div className="lg:col-span-4 lg:sticky lg:top-28 space-y-2.5">
              <p className="text-[11px] font-medium uppercase tracking-widest text-primary">
                {aboutEyebrows.press}
              </p>
              <h2 className="text-fluid-h2 font-serif font-normal text-foreground text-balance">
                {pressLabels.label}
              </h2>
            </div>

            <div className="lg:col-span-8">
              <div className="rounded-2xl border border-border/75 bg-card shadow-[var(--shadow-sm)] divide-y divide-border/60 overflow-hidden">
                {BRAND_PRESS_FEATURES.map((feature, idx) => (
                  <a
                    key={feature.url}
                    href={feature.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-start sm:items-center justify-between gap-4 p-5 sm:p-7 transition-colors hover:bg-muted/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                  >
                    <div className="flex items-baseline gap-3.5 sm:gap-4 min-w-0">
                      <span
                        aria-hidden="true"
                        className="text-xs font-medium tracking-widest text-primary/75 tabular-nums shrink-0"
                      >
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          <span className="font-medium uppercase tracking-wider text-foreground">
                            {feature.publisherName}
                          </span>
                          <span aria-hidden="true" className="text-border">
                            ·
                          </span>
                          <span>
                            {feature.role === "director"
                              ? pressLabels.director
                              : pressLabels.photographer}
                          </span>
                        </div>
                        <p className="text-base sm:text-lg font-serif font-normal text-foreground group-hover:text-primary transition-colors leading-snug">
                          {feature.headline}
                        </p>
                      </div>
                    </div>
                    <ExternalLink
                      aria-hidden="true"
                      className="w-4 h-4 text-muted-foreground group-hover:text-primary shrink-0 mt-1 sm:mt-0 transition-colors"
                    />
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <SeoEditorialSection
        id="photographer-credentials"
        eyebrow={aboutEyebrows.credentials}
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
