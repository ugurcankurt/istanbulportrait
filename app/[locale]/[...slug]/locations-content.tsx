import { ArrowRight, Clock, ExternalLink } from "lucide-react";
import NextLink from "next/link";
import { getTranslations } from "next-intl/server";
import { BreadcrumbNav } from "@/components/breadcrumb-nav";
import { LocationCard } from "@/components/location-card";
import { PageHeroSection } from "@/components/page-hero-section";
import { SchemaInjector } from "@/components/schema-injector";
import { SeoEditorialSection } from "@/components/seo-editorial-section";
import { getLocationsData } from "@/lib/locations-service";
import { pagesContentService } from "@/lib/pages-content-service";
import {
  buildCollectionPageSchema,
  buildFAQSchema,
  enrichSeoDescription,
  generateSeoDescription,
  getBaseUrl,
  normalizeSchemaUrl,
} from "@/lib/seo-utils";
import { settingsService } from "@/lib/settings-service";
import { generateNativeSlug } from "@/lib/slug-generator";

export async function LocationsPageContent({
  params,
}: {
  params:
    | Promise<{ locale: string; slug: string }>
    | { locale: string; slug: string };
}) {
  const { locale, slug: parentSlug } = await params;
  const [dbPage, dbLocations, settings, dynamicNavData, tHub] =
    await Promise.all([
      pagesContentService.getPageBySlug("locations"),
      getLocationsData(),
      settingsService.getSettings(),
      pagesContentService.getDynamicCoreNavData(locale),
      getTranslations({ locale, namespace: "seo_hub" }),
    ]);
  const parentSegment =
    pagesContentService.getCorePageSegment(dbPage || "locations", locale) ||
    parentSlug;
  const dynamicTitle = dbPage?.title?.[locale] || dbPage?.title?.en || "";
  const dynamicSubtitle =
    dbPage?.subtitle?.[locale] || dbPage?.subtitle?.en || "";
  const baseUrl = getBaseUrl(settings.app_base_url);

  const collectionSchema = buildCollectionPageSchema({
    name: dynamicTitle,
    description: enrichSeoDescription(dynamicSubtitle, "locations", locale),
    url: normalizeSchemaUrl(`${baseUrl}/${locale}/${parentSegment}`),
    inLanguage: locale,
    items: dbLocations.map((location) => {
      const locTitleLoc = location.title?.[locale];
      const locSeg = locTitleLoc
        ? generateNativeSlug(locTitleLoc) || location.slug
        : location.slug;
      return {
        name: location.title?.[locale] || location.title?.en || location.slug,
        description:
          location.description?.[locale] || location.description?.en
            ? generateSeoDescription(
                location.description?.[locale] ||
                  location.description?.en ||
                  "",
              )
            : undefined,
        url: normalizeSchemaUrl(
          `${baseUrl}/${locale}/${parentSegment}/${locSeg}`,
        ),
        image: location.cover_image || undefined,
      };
    }),
  });

  const slimLocations = dbLocations.map((loc) => ({
    ...loc,
    title: {
      en: loc.title?.en || loc.slug,
      ...(loc.title?.[locale] ? { [locale]: loc.title[locale] } : {}),
    },
    description: {
      en: generateSeoDescription(loc.description?.en, 150, "en") || "",
      ...(loc.description?.[locale]
        ? {
            [locale]:
              generateSeoDescription(loc.description[locale], 150, locale) ||
              "",
          }
        : {}),
    },
    best_time: {
      en: loc.best_time?.en || "",
      ...(loc.best_time?.[locale] ? { [locale]: loc.best_time[locale] } : {}),
    },
    gallery_images: [] as string[],
    photography_tips: {},
    nearby_locations: [] as string[],
  }));

  const locationGuideCopyByLocale: Record<
    string,
    {
      tableTitle: string;
      tableSubtitle: string;
      colLocation: string;
      colBestTime: string;
      colStyle: string;
      faqTitle: string;
      faqSubtitle: string;
      sourcesLabel: string;
      faqs: Array<{ question: string; answer: string }>;
    }
  > = {
    en: {
      tableTitle: "Best Times for Top Istanbul Photoshoot Locations",
      tableSubtitle:
        "Use this quick timing guide to pick the best light and avoid crowds at each spot.",
      colLocation: "Location",
      colBestTime: "Best Time to Shoot",
      colStyle: "Setting / Vibe",
      faqTitle:
        "Frequently Asked Questions About Istanbul Photoshoot Locations",
      faqSubtitle:
        "Practical answers on timing, crowds, travel between spots, and rooftop access.",
      sourcesLabel: "Helpful Official Istanbul Visitor Guides",
      faqs: [
        {
          question:
            "What are the best Istanbul photoshoot locations for sunrise?",
          answer:
            "Sultanahmet Square, Hagia Sophia, the Blue Mosque, and Ortaköy Mosque are ideal at sunrise. Streets stay nearly empty between 06:30 and 08:00. Therefore, you get soft golden light and clean backgrounds with zero tourist crowds.",
        },
        {
          question:
            "How many Istanbul photoshoot locations fit in one session?",
          answer:
            "A 1-hour shoot covers one neighborhood comfortably. In contrast, a 2-to-3 hour session fits two or three iconic spots, such as a private Süleymaniye rooftop paired with Galata Tower or Balat streets.",
        },
        {
          question:
            "Which Istanbul photoshoot locations have the best Bosphorus views?",
          answer:
            "Ortaköy Mosque, private Süleymaniye terraces, Karaköy piers, and Kuzguncuk offer classic Bosphorus panoramas. For example, Ortaköy frames the Bosphorus Bridge directly behind the mosque, while rooftops reveal the full Golden Horn skyline.",
        },
        {
          question:
            "Do I need permits for rooftop photoshoot locations in Istanbul?",
          answer:
            "Public streets are generally open for portrait photography without special paperwork. However, private rooftop terraces require advance reservation and entrance fees. We arrange access ahead of time so your shoot starts smoothly.",
        },
        {
          question: "How do we travel between different photoshoot locations?",
          answer:
            "Neighboring spots like Galata and Karaköy are an easy 10-minute walk apart. For farther pairs such as Sultanahmet and Ortaköy, we travel by quick taxi, tram, or Bosphorus ferry to save time and energy.",
        },
        {
          question:
            "What are the quietest months for outdoor photos in Istanbul?",
          answer:
            "April to May and September to October offer mild weather and pleasant light. Meanwhile, winter mornings are quietest across major landmarks and rooftops. Regardless of season, starting right after sunrise keeps every location calm.",
        },
      ],
    },
    de: {
      tableTitle: "Beste Uhrzeiten für Istanbul-Fotoshooting-Locations",
      tableSubtitle:
        "Kompakte Übersicht für optimales Licht und wenig Besucher pro Location.",
      colLocation: "Location",
      colBestTime: "Beste Uhrzeit",
      colStyle: "Stil / Atmosphäre",
      faqTitle: "Häufige Fragen zu Fotoshooting-Locations in Istanbul",
      faqSubtitle:
        "Praktische Tipps zu Zeiten, Menschenmassen, Transfers und Dachterrassen.",
      sourcesLabel: "Offizielle Istanbul-Reiseführer",
      faqs: [
        {
          question: "Welche Locations sind zum Sonnenaufgang am besten?",
          answer:
            "Sultanahmet, Hagia Sophia, die Blaue Moschee und Ortaköy sind zwischen 06:30 und 08:00 Uhr fast menschenleer und bieten weiches Morgenlicht.",
        },
        {
          question: "Wie viele Locations passen in ein Shooting?",
          answer:
            "Eine Stunde reicht ideal für ein Viertel. Bei 2–3 Stunden lassen sich zwei bis drei Spots wie eine private Terrasse und Galata problemlos kombinieren.",
        },
        {
          question: "Braucht man Genehmigungen für Rooftop-Terrassen?",
          answer:
            "Öffentliche Straßen sind frei zugänglich. Private Terrassen reservieren wir vorab inklusive Zugang, damit keine Zeit verloren geht.",
        },
        {
          question: "Wie bewegen wir uns zwischen den Spots?",
          answer:
            "Nahe Orte wie Galata und Karaköy liegen nur 10 Minuten zu Fuß auseinander; weitere Strecken fahren wir schnell mit Taxi, Straßenbahn oder Fähre.",
        },
      ],
    },
    fr: {
      tableTitle: "Meilleurs horaires pour vos lieux photo à Istanbul",
      tableSubtitle:
        "Guide rapide pour profiter de la meilleure lumière sans la foule.",
      colLocation: "Lieu",
      colBestTime: "Meilleur horaire",
      colStyle: "Ambiance",
      faqTitle: "Questions fréquentes sur les lieux photo à Istanbul",
      faqSubtitle:
        "Conseils pratiques sur les horaires, la foule, les déplacements et les rooftops.",
      sourcesLabel: "Guides officiels d'Istanbul",
      faqs: [
        {
          question: "Quels lieux privilégier au lever du soleil ?",
          answer:
            "Sultanahmet, Sainte-Sophie, la Mosquée Bleue et Ortaköy sont très calmes entre 06h30 et 08h00 avec une lumière douce.",
        },
        {
          question: "Combien de lieux peut-on visiter en une séance ?",
          answer:
            "Une séance d'une heure couvre un quartier. En 2 à 3 heures, vous pouvez combiner deux ou trois lieux emblématiques.",
        },
        {
          question: "Faut-il une autorisation pour les rooftops ?",
          answer:
            "Les terrasses privées nécessitent une réservation préalable, que nous gérons entièrement avant votre arrivée.",
        },
        {
          question: "Comment se déplacer entre les lieux ?",
          answer:
            "Galata et Karaköy se font à pied en 10 minutes. Pour des distances plus longues, nous utilisons taxi, tram ou ferry.",
        },
      ],
    },
    es: {
      tableTitle: "Mejores horarios para ubicaciones de fotos en Estambul",
      tableSubtitle:
        "Guía rápida para elegir la mejor luz y evitar multitudes en cada punto.",
      colLocation: "Ubicación",
      colBestTime: "Mejor horario",
      colStyle: "Estilo / Ambiente",
      faqTitle: "Preguntas frecuentes sobre lugares para fotos en Estambul",
      faqSubtitle:
        "Respuestas prácticas sobre horarios, multitudes, traslados y terrazas.",
      sourcesLabel: "Guías oficiales de Estambul",
      faqs: [
        {
          question: "¿Cuáles son los mejores lugares al amanecer?",
          answer:
            "Sultanahmet, Santa Sofía, la Mezquita Azul y Ortaköy están casi vacíos entre las 06:30 y las 08:00 con luz dorada.",
        },
        {
          question: "¿Cuántas ubicaciones entran en una sesión?",
          answer:
            "Una sesión de 1 hora cubre un barrio. En 2 a 3 horas puedes combinar dos o tres lugares icónicos.",
        },
        {
          question: "¿Se necesitan permisos para las azoteas privadas?",
          answer:
            "Sí, las terrazas privadas requieren reserva previa; nosotros gestionamos el acceso antes de tu sesión.",
        },
        {
          question: "¿Cómo nos desplazamos entre ubicaciones?",
          answer:
            "Gálata y Karaköy están a 10 minutos a pie. Para trayectos largos usamos taxi, tranvía o ferry del Bósforo.",
        },
      ],
    },
    ru: {
      tableTitle: "Лучшее время для фотолокаций в Стамбуле",
      tableSubtitle:
        "Короткий гид по свету и загрузке популярных мест для съёмки.",
      colLocation: "Локация",
      colBestTime: "Лучшее время",
      colStyle: "Атмосфера",
      faqTitle: "Частые вопросы о локациях для фотосессий в Стамбуле",
      faqSubtitle:
        "Практические ответы о времени, туристах, перемещении и доступе на крыши.",
      sourcesLabel: "Официальные гиды по Стамбулу",
      faqs: [
        {
          question: "Какие локации лучше всего подходят для рассвета?",
          answer:
            "Султанахмет, Айя-София, Голубая мечеть и Ортакёй практически пусты с 06:30 до 08:00 утра.",
        },
        {
          question: "Сколько локаций можно успеть за одну съёмку?",
          answer:
            "За 1 час комфортно снять один район. За 2–3 часа мы легко объединяем 2–3 знаковые локации.",
        },
        {
          question: "Нужно ли разрешение для частных крыш?",
          answer:
            "Частные террасы требуют предварительного бронирования — мы организуем доступ заранее.",
        },
        {
          question: "Как мы передвигаемся между точками?",
          answer:
            "Галата и Каракёй находятся в 10 минутах пешком. Для дальних пар используем такси, трамвай или паром.",
        },
      ],
    },
    ro: {
      tableTitle: "Cele mai bune ore pentru locațiile foto din Istanbul",
      tableSubtitle:
        "Ghid rapid pentru lumină ideală și evitarea aglomerației.",
      colLocation: "Locație",
      colBestTime: "Cel mai bun interval",
      colStyle: "Atmosferă",
      faqTitle: "Întrebări frecvente despre locațiile foto din Istanbul",
      faqSubtitle:
        "Răspunsuri practice despre ore, aglomerație, deplasare și terase.",
      sourcesLabel: "Ghiduri oficiale Istanbul",
      faqs: [
        {
          question: "Care locații sunt cele mai bune la răsărit?",
          answer:
            "Sultanahmet, Hagia Sophia, Moscheea Albastră și Ortaköy sunt foarte liniștite între 06:30 și 08:00.",
        },
        {
          question: "Câte locații intră într-o ședință foto?",
          answer:
            "Într-o oră acoperim un cartier. În 2–3 ore combinăm ușor 2–3 locații emblematice.",
        },
        {
          question: "Este nevoie de permise pentru terasele private?",
          answer:
            "Terasele private necesită rezervare prealabilă, pe care o gestionăm noi înainte de ședință.",
        },
        {
          question: "Cum ne deplasăm între locații?",
          answer:
            "Galata și Karaköy sunt la 10 minute de mers pe jos. Pentru distanțe mai mari folosim taxi, tramvai sau feribot.",
        },
      ],
    },
  };

  const locGuide =
    locationGuideCopyByLocale[locale] || locationGuideCopyByLocale.en;
  const faqSchema = buildFAQSchema(locGuide.faqs);

  const officialSources = [
    {
      label: "GoTürkiye — Official Istanbul Guide",
      href: "https://goturkiye.com/istanbul",
    },
    {
      label: "UNESCO — Historic Areas of Istanbul",
      href: "https://whc.unesco.org/en/list/356/",
    },
  ];

  return (
    <div>
      <SchemaInjector schema={collectionSchema} />
      {faqSchema && <SchemaInjector schema={faqSchema} />}
      <BreadcrumbNav customLastLabel={dynamicTitle || undefined} />
      <PageHeroSection title={dynamicTitle} subtitle={dynamicSubtitle} />
      {/* Locations Grid */}
      <section className="py-12 sm:py-16 section-contain-auto">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5 lg:gap-6">
            {slimLocations.map((location, index) => (
              <LocationCard
                key={location.slug}
                location={location}
                index={index}
                parentSlug={parentSegment}
                headingLevel="h2"
              />
            ))}
          </div>
        </div>
      </section>
      <SeoEditorialSection
        id="istanbul-location-planning"
        eyebrow={
          (
            {
              en: "Location Guide",
              de: "Location-Guide",
              fr: "Guide des Lieux",
              es: "Guía de Lugares",
              ru: "Гид по локациям",
              ro: "Ghid Locații",
            } as Record<string, string>
          )[locale] || "Location Guide"
        }
        title={tHub("locations.title")}
        subtitle={tHub("locations.subtitle")}
        items={[
          {
            title: tHub("locations.item1_title"),
            description: tHub("locations.item1_desc"),
          },
          {
            title: tHub("locations.item2_title"),
            description: tHub("locations.item2_desc"),
          },
          {
            title: tHub("locations.item3_title"),
            description: tHub("locations.item3_desc"),
          },
        ]}
        links={[
          {
            href: `/${locale}/${dynamicNavData.packages?.path || "packages"}`,
            label: tHub("locations.link_packages"),
          },
          {
            href: `/${locale}/${dynamicNavData.blog?.path || "blog"}`,
            label: tHub("locations.link_blog"),
          },
          {
            href: `/${locale}/${dynamicNavData.contact?.path || "contact"}`,
            label: tHub("locations.link_contact"),
          },
        ]}
      />

      {/* Structured Best-Time Comparison Table (from live Supabase locations) */}
      {slimLocations.length > 0 && (
        <section
          id="locations-timing-table"
          className="py-14 sm:py-20 border-t border-border/60 bg-background section-contain-auto"
        >
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl pb-6 mb-8 sm:mb-10 border-b border-border/60 space-y-2">
              <p className="text-[11px] font-medium uppercase tracking-widest text-primary">
                {(
                  {
                    en: "Timing Guide",
                    de: "Licht & Zeiten",
                    fr: "Horaires & Lumière",
                    es: "Guía de Horarios",
                    ru: "Лучшее время",
                    ro: "Ghid Orar",
                  } as Record<string, string>
                )[locale] || "Timing Guide"}
              </p>
              <h2 className="text-fluid-h2 font-serif font-normal text-foreground text-balance">
                {locGuide.tableTitle}
              </h2>
              <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-[60ch]">
                {locGuide.tableSubtitle}
              </p>
            </div>
            <div className="overflow-x-auto rounded-2xl border border-border/75 bg-card shadow-[var(--shadow-sm)]">
              <table className="w-full text-left border-collapse text-sm">
                <thead className="border-b border-border/60 bg-muted/25 text-[11px] uppercase tracking-widest text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-5 sm:px-6 py-3.5 font-medium">
                      {locGuide.colLocation}
                    </th>
                    <th scope="col" className="px-5 sm:px-6 py-3.5 font-medium">
                      {locGuide.colBestTime}
                    </th>
                    <th scope="col" className="px-5 sm:px-6 py-3.5 font-medium">
                      {locGuide.colStyle}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60 tabular-nums">
                  {slimLocations.slice(0, 12).map((loc) => {
                    const locName =
                      (loc.title as Record<string, string>)[locale] ||
                      loc.title.en;
                    const locSlug = locName
                      ? generateNativeSlug(locName) || loc.slug
                      : loc.slug;
                    const cleanStyles = (loc.tags || [])
                      .flatMap((tagStr) =>
                        tagStr
                          .split(",")
                          .map((s) => s.trim())
                          .filter(Boolean),
                      )
                      .slice(0, 2)
                      .map((tag) => tag.replace(/-/g, " "));

                    return (
                      <tr
                        key={loc.slug}
                        className="group hover:bg-muted/20 transition-colors"
                      >
                        <td className="px-5 sm:px-6 py-4">
                          <NextLink
                            href={`/${locale}/${parentSegment}/${locSlug}`}
                            className="inline-flex items-center gap-2 font-serif text-base sm:text-lg font-normal text-foreground group-hover:text-primary transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                          >
                            <span>{locName}</span>
                            <ArrowRight
                              aria-hidden="true"
                              className="w-3.5 h-3.5 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-[opacity,transform] duration-200 text-primary shrink-0 rtl:rotate-180"
                            />
                          </NextLink>
                        </td>
                        <td className="px-5 sm:px-6 py-4 text-muted-foreground whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5">
                            <Clock
                              aria-hidden="true"
                              className="w-3.5 h-3.5 text-primary/75 shrink-0"
                            />
                            <span>
                              {(loc.best_time as Record<string, string>)[
                                locale
                              ] ||
                                loc.best_time.en ||
                                "Sunrise"}
                            </span>
                          </span>
                        </td>
                        <td className="px-5 sm:px-6 py-4 text-xs uppercase tracking-wider text-muted-foreground">
                          {cleanStyles.length > 0
                            ? cleanStyles.join(" · ")
                            : "Historic"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* SSR-visible FAQ Section — 4/8 Asymmetric Editorial Hairline Ledger */}
      <section
        id="locations-faq"
        className="py-14 sm:py-20 border-t border-border/60 bg-muted/15 section-contain-auto"
      >
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            <div className="lg:col-span-4 lg:sticky lg:top-28 space-y-5">
              <div className="space-y-2.5">
                <p className="text-[11px] font-medium uppercase tracking-widest text-primary">
                  FAQ
                </p>
                <h2 className="text-fluid-h2 font-serif font-normal text-foreground text-balance">
                  {locGuide.faqTitle}
                </h2>
                <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                  {locGuide.faqSubtitle}
                </p>
              </div>

              <div className="pt-5 border-t border-border/60 space-y-3">
                <p className="text-[11px] font-medium uppercase tracking-widest text-muted-foreground">
                  {locGuide.sourcesLabel}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {officialSources.map((src) => (
                    <a
                      key={src.href}
                      href={src.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full border border-border/75 bg-card px-3.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    >
                      <span>{src.label}</span>
                      <ExternalLink
                        aria-hidden="true"
                        className="w-3 h-3 opacity-75"
                      />
                    </a>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-8">
              <div className="rounded-2xl border border-border/75 bg-card shadow-[var(--shadow-sm)] divide-y divide-border/60 overflow-hidden">
                {locGuide.faqs.map((faq, idx) => (
                  <div
                    key={faq.question}
                    className="p-5 sm:p-7 transition-colors hover:bg-muted/20"
                  >
                    <div className="flex items-baseline gap-3.5 sm:gap-4">
                      <span
                        aria-hidden="true"
                        className="text-xs font-medium tracking-widest text-primary/75 tabular-nums shrink-0"
                      >
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <div className="space-y-2 min-w-0">
                        <h3 className="text-lg sm:text-xl font-serif font-normal text-foreground leading-snug tracking-tight">
                          {faq.question}
                        </h3>
                        <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-[65ch]">
                          {faq.answer}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
