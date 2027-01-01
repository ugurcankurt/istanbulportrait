import {
  ArrowRight,
  Banknote,
  BookOpen,
  Clock,
  Image as ImageIcon,
  MapPin,
  Tag,
  User2,
} from "lucide-react";
import NextLink from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { BreadcrumbNav } from "@/components/breadcrumb-nav";
import { PackageDetails } from "@/components/package-details";
import { PackagesSection } from "@/components/packages-section";
import { SchemaInjector } from "@/components/schema-injector";
import { addonsService } from "@/lib/addons-service";
import { getLocationsData } from "@/lib/locations-service";
import { getCachedPackageReviews } from "@/lib/package-reviews-service";
import { packagesService } from "@/lib/packages-service";
import {
  getCachedActiveDiscounts,
  getCachedActivePackages,
  getCachedTimeSurcharges,
} from "@/lib/public-cache";
import { reviewsService } from "@/lib/reviews-service";
import {
  buildFAQSchema,
  buildServiceSchema,
  generateSeoDescription,
  getBaseUrl,
  resolveSchemaImage,
} from "@/lib/seo-utils";

// Package Detail Modular Component
export async function PackageDetailPageContent({
  locale,
  slug,
  parentSlug,
}: {
  locale: string;
  slug: string;
  parentSlug: string;
}) {
  const pkg = await packagesService.getPackageBySlug(slug);

  if (!pkg?.is_active) {
    notFound();
  }

  const [
    activeDiscounts,
    timeSurcharges,
    availableAddons,
    firstPartyReviewsBundle,
    studioAggregateRating,
    studioReviewsResult,
    { settingsService },
    { pagesContentService },
    { resolveEntityLocalizedSlug },
    allPackages,
    allLocations,
    t,
  ] = await Promise.all([
    getCachedActiveDiscounts(),
    getCachedTimeSurcharges(),
    addonsService.getActiveAddonsForPackage(pkg.id),
    getCachedPackageReviews(pkg.slug, locale),
    reviewsService.getAggregateRating(),
    reviewsService.fetchGoogleReviews(locale),
    import("@/lib/settings-service"),
    import("@/lib/pages-content-service"),
    import("@/lib/slug-generator"),
    getCachedActivePackages(),
    getLocationsData(),
    getTranslations({ locale, namespace: "packages" }),
  ]);

  const hasFirstPartyReviews = firstPartyReviewsBundle.isFirstParty;
  const displayReviews = hasFirstPartyReviews
    ? firstPartyReviewsBundle.reviews
    : studioReviewsResult.reviews;
  const displayAggregateRating = hasFirstPartyReviews
    ? firstPartyReviewsBundle.aggregateRating
    : studioAggregateRating;
  const [settings, packagesPage, dynamicNavData] = await Promise.all([
    settingsService.getSettings(),
    pagesContentService.getPageBySlug("packages"),
    pagesContentService.getDynamicCoreNavData(locale),
  ]);

  const title = pkg.title?.[locale] || pkg.title?.en || pkg.slug;
  const desc = pkg.description?.[locale] || pkg.description?.en || "";
  const _feat = pkg.features?.[locale] || pkg.features?.en || [];
  const _dur = pkg.duration?.[locale] || pkg.duration?.en || "1 hour";
  const parentSegment =
    pagesContentService.getCorePageSegment(
      packagesPage || "packages",
      locale,
    ) || parentSlug;
  const canonicalPackageSegment = resolveEntityLocalizedSlug(pkg, locale);

  const now = new Date();
  now.setHours(12, 0, 0, 0);
  const validDiscounts = (activeDiscounts || [])
    .filter((d) => {
      if (!d.is_active) return false;
      if (d.start_date) {
        const s = new Date(d.start_date);
        s.setHours(0, 0, 0, 0);
        if (now.getTime() < s.getTime()) return false;
      }
      if (d.end_date) {
        const e = new Date(d.end_date);
        e.setHours(23, 59, 59, 999);
        if (now.getTime() > e.getTime()) return false;
      }
      return true;
    })
    .sort(
      (a, b) => Number(b.discount_percentage) - Number(a.discount_percentage),
    );
  const currentDiscount = validDiscounts.length > 0 ? validDiscounts[0] : null;

  const packageSchemaImages = Array.from(
    new Set(
      [
        pkg.cover_image,
        ...(Array.isArray(pkg.gallery_images) ? pkg.gallery_images : []),
      ].filter((img): img is string => Boolean(img)),
    ),
  ).slice(0, 5);

  const baseUrl = getBaseUrl(settings.app_base_url);
  const slugLower = pkg.slug.toLowerCase();
  const isRooftopPackage = slugLower.includes("rooftop");
  const isFlyingDressPackage = slugLower.includes("flying-dress");
  const isSwingPackage = slugLower.includes("swing");
  const isProposalPackage = slugLower.includes("proposal");
  const isFamilyPackage = slugLower.includes("family");
  const isSoloPackage = slugLower.includes("solo");
  const isFashionPackage =
    slugLower.includes("fashion") || slugLower.includes("street");
  const isEventPackage = slugLower.includes("event");
  const isOldTownPackage =
    slugLower.includes("old-town") || slugLower.includes("sultanahmet");
  const isCappadociaPackage = slugLower.includes("cappadocia");

  const packageSpecificFaqsEn: Array<{ question: string; answer: string }> =
    isSwingPackage
      ? [
          {
            question: "How does the rooftop swing and flying dress setup work?",
            answer:
              "Our private Süleymaniye terrace features a secured panoramic skyline swing facing the Bosphorus and historic domes. We provide your choice of satin flying dress color on-site, fit the adjustable wrap waist in our private changing room, and have an assistant toss the train while you pose safely on the swing.",
          },
          {
            question:
              "Are vertical Instagram Reels included with the swing session?",
            answer:
              "Yes, this package includes 2 edited vertical Reels captured alongside your 25 hand-retouched photos and all raw shots. We shoot slow-motion dress flips and skyline reveals sized directly for Instagram Reels and TikTok.",
          },
        ]
      : isFlyingDressPackage
        ? [
            {
              question:
                "Do I need to bring my own flying dress, and what sizes fit?",
              answer:
                "No—your satin flying dress is included at our private Süleymaniye studio with multiple jewel-tone colors (crimson, royal blue, emerald, gold, black, and white). Our convertible wrap-waist designs comfortably fit XS through 3XL, and an assistant handles every dress toss for wind-blown movement.",
            },
            {
              question:
                "Is the private Süleymaniye rooftop entrance fee included?",
              answer:
                "Yes, reserved terrace access and changing room use are included in your €" +
                `${currentDiscount ? Math.round(Number(pkg.price) * (1 - Number(currentDiscount.discount_percentage))) : Math.round(Number(pkg.price))} rate with zero door surcharges—unlike public rooftop cafes that charge extra cash per person at the entrance.`,
            },
          ]
        : isProposalPackage
          ? [
              {
                question:
                  "How do you keep a rooftop marriage proposal completely secret?",
                answer:
                  "Before your trip, we share a discreet WhatsApp arrival plan, exact pin, and subtle verbal cue so your partner believes you are visiting a scenic Bosphorus terrace. Our photographer stays in position with a bouquet of red roses ready, capturing the knee-drop, reaction, and celebratory portraits seamlessly.",
              },
              {
                question:
                  "Can we customize flowers, champagne, or sunset timing for the proposal?",
                answer:
                  "Yes. Standard rose styling and private rooftop access are built into the package, and you can add extra floral arrangements, champagne, or an extended Golden Horn walk during checkout or via WhatsApp before shoot day.",
              },
            ]
          : isFamilyPackage
            ? [
                {
                  question:
                    "Is the Ortaköy family route stroller-friendly for young children?",
                  answer:
                    "Yes. Ortaköy Square and the adjacent Bosphorus waterfront promenade are completely flat, paved, and easy to navigate with strollers. We pace the 30-minute session around short playful prompts so toddlers stay engaged without tiring.",
                },
                {
                  question:
                    "What if our kids feel shy or need a quick break during the shoot?",
                  answer:
                    "We never force stiff poses. Instead, we use candid walking games, seagull watching along the water, and natural parent-child interaction so genuine smiles come effortlessly even with shy toddlers.",
                },
              ]
            : isSoloPackage
              ? [
                  {
                    question:
                      "I'm traveling solo and feel shy on camera—will posing feel awkward?",
                    answer:
                      "Not at all. Most solo travelers we photograph have never done a professional shoot before. Your local photographer guides simple walking movements, hand placements, and framing step by step, and watches your bag while you pose freely around Sultanahmet.",
                  },
                  {
                    question:
                      "Can I bring a second outfit for my solo Sultanahmet session?",
                    answer:
                      "Yes, bringing one quick layer—such as a jacket, scarf, or hat—lets us create two distinct editorial looks between Hagia Sophia, the Blue Mosque gardens, and quiet stone alleys within a single 1-hour walk.",
                  },
                ]
              : isFashionPackage
                ? [
                    {
                      question:
                        "How many outfits and stops fit into the 1.5-hour fashion shoot?",
                      answer:
                        "Our Karaköy, Galata, and Umbrella Street route links 3 distinct urban textures within easy walking distance and allows 2–3 outfit changes at partner cafes along the way. We shoot both high-res editorial frames and vertical Reels clips.",
                    },
                    {
                      question:
                        "Do you offer direct-flash or twilight street-style photography?",
                      answer:
                        "Yes. Alongside crisp morning street light, we carry portable Godox lighting for twilight and evening editorial portraits in Galata and Karaköy when you want a magazine-style night aesthetic.",
                    },
                  ]
                : isOldTownPackage
                  ? [
                      {
                        question:
                          "Do we need headscarves or entrance tickets for Sultanahmet photos?",
                        answer:
                          "Our Old Town route shoots the iconic exterior plazas, stone archways, fountains, and gardens framing Hagia Sophia and the Blue Mosque—so no museum tickets are needed. If you plan to step inside a mosque after the shoot, bring a light scarf.",
                      },
                      {
                        question:
                          "How do we avoid heavy tourist crowds around Hagia Sophia?",
                        answer:
                          "Booking between 06:30 and 08:30 (or 08:00–09:30 in winter) beats the 09:30 tour buses, giving you unobstructed symmetrical backgrounds and soft golden light across the historic masonry.",
                      },
                    ]
                  : isEventPackage
                    ? [
                        {
                          question:
                            "What types of Istanbul events do you cover with hourly photography?",
                          answer:
                            "We photograph Bosphorus private yacht cruises, corporate conferences, milestone dinners, engagements, and intimate celebrations across Istanbul (2-hour minimum), delivering 50+ hand-edited high-resolution images per hour.",
                        },
                        {
                          question:
                            "Can you deliver same-day highlight photos for press or social media?",
                          answer:
                            "Yes. For corporate events and celebrations, we can send 10–15 curated highlight frames within hours of the event, followed by the full edited gallery within 48 hours.",
                        },
                      ]
                    : isCappadociaPackage
                      ? [
                          {
                            question:
                              "What happens if hot air balloons are cancelled due to wind in Cappadocia?",
                            answer:
                              "Civil aviation confirms Cappadocia balloon flights at dawn. If wind cancels flights on your morning, we either move your shoot to the next sunrise for free or capture dramatic golden-hour portraits across Love Valley and Göreme fairy chimneys.",
                          },
                          {
                            question:
                              "Is hotel transfer in Göreme included for the sunrise shoot?",
                            answer:
                              "Yes, pre-dawn pickup from your Göreme or Uçhisar hotel is coordinated so we reach the panoramic balloon ridge 20 minutes before first light.",
                          },
                        ]
                      : isRooftopPackage
                        ? [
                            {
                              question:
                                "How is your private Süleymaniye terrace different from public rooftop cafes?",
                              answer:
                                "Public cafes charge unpredictable door fees and crowd dozens of guests into the same frame. Our reserved Süleymaniye terrace is booked exclusively for your slot—with entry included in the package price, clean Bosphorus angles, and Turkish carpets/lanterns ready.",
                            },
                            {
                              question:
                                "Can we upgrade to a flying dress on the day of our rooftop shoot?",
                              answer:
                                "Yes, subject to dress availability on your time slot, or you can add a satin flying dress or Reels video add-on directly during online checkout so your preferred color is reserved in advance.",
                            },
                          ]
                        : [
                            {
                              question:
                                "How do we travel between Hagia Sophia and Ortaköy during a 2-location shoot?",
                              answer:
                                "We time the transition smoothly right after our sunrise Sultanahmet frames, using a quick taxi or tram transfer along the Bosphorus coast so you maximize shooting time at both landmarks without rushing.",
                            },
                            {
                              question:
                                "What outfits work best for romantic couple portraits in Istanbul?",
                              answer:
                                "Coordinated neutral or jewel tones—such as cream, beige, navy, emerald, or burgundy—complement both Sultanahmet's warm sandstone and Ortaköy's white neo-baroque waterfront cleanly.",
                            },
                          ];

  const effectivePrice = currentDiscount
    ? Math.round(
        Number(pkg.price) * (1 - Number(currentDiscount.discount_percentage)),
      )
    : Math.round(Number(pkg.price));
  const locationsCount = pkg.locations || 1;
  const isPerPerson = Boolean(pkg.is_per_person);

  const pkgFactsAndFaqByLocale: Record<
    string,
    {
      factsTitle: string;
      colDetail: string;
      colInfo: string;
      rowDuration: string;
      rowLocations: string;
      rowDelivery: string;
      rowPrice: string;
      rowDeposit: string;
      locationsVal: string;
      deliveryVal: string;
      priceVal: string;
      depositVal: string;
      faqTitle: string;
      faqs: Array<{ question: string; answer: string }>;
    }
  > = {
    en: {
      factsTitle: `${title}: Quick Facts`,
      colDetail: "Detail",
      colInfo: "Information",
      rowDuration: "Duration",
      rowLocations: "Locations",
      rowDelivery: "Delivery Time",
      rowPrice: "Price",
      rowDeposit: "Deposit",
      locationsVal: isRooftopPackage
        ? "Private Süleymaniye rooftop terrace with Bosphorus views (entry included)"
        : isCappadociaPackage
          ? `${locationsCount} iconic Cappadocia sunrise ${locationsCount === 1 ? "spot" : "spots"}`
          : `${locationsCount} iconic Istanbul ${locationsCount === 1 ? "spot" : "spots"}`,
      deliveryVal: "Within 48 hours via a private high-res online gallery",
      priceVal: `€${effectivePrice} (${isPerPerson ? "per person" : "flat session rate"}, zero hidden fees)`,
      depositVal: "€0 upfront deposit: reserve online, pay cash on shoot day",
      faqTitle: `Frequently Asked Questions About ${title}`,
      faqs: [
        ...packageSpecificFaqsEn,
        {
          question: `How much does the ${title} cost and is a deposit required?`,
          answer: `The ${title} costs €${effectivePrice} ${isPerPerson ? "per person" : "total per shoot"} with transparent EUR pricing and €0 upfront deposit for standard bookings. Reserve your date online and pay in cash on shoot day with zero hidden fees.`,
        },
        {
          question: `How fast will we receive our edited photos from ${title}?`,
          answer: `Your hand-edited, full-resolution gallery is delivered within 48 hours via a private watermark-free link so you can download and share your portraits while still in Turkey.`,
        },
        {
          question: "Can we reschedule if Istanbul weather changes?",
          answer: `Yes—we monitor hourly forecasts before every ${title}. If heavy rain or strong winds affect your slot, we reschedule to the next clear time window at no extra charge.`,
        },
      ],
    },
    de: {
      factsTitle: `${title} — Wichtige Fakten`,
      colDetail: "Detail",
      colInfo: "Information",
      rowDuration: "Dauer",
      rowLocations: "Locations",
      rowDelivery: "Lieferzeit",
      rowPrice: "Preis",
      rowDeposit: "Anzahlung",
      locationsVal: isRooftopPackage
        ? "Private Süleymaniye-Dachterrasse mit Bosporus-Blick (Zugang inklusive)"
        : isCappadociaPackage
          ? `${locationsCount} ikonische Sonnenaufgangs-${locationsCount === 1 ? "Location" : "Locations"} in Kappadokien`
          : `${locationsCount} ikonische ${locationsCount === 1 ? "Location" : "Locations"} in Istanbul`,
      deliveryVal:
        "Innerhalb von 48 Stunden per privater Online-Galerie (hohe Auflösung, bearbeitet)",
      priceVal: `€${effectivePrice} (${isPerPerson ? "pro Person" : "Pauschalpreis"}, keine versteckten Gebühren)`,
      depositVal:
        "€0 Anzahlung — online reservieren, am Tag des Shootings bezahlen",
      faqTitle: `Häufig gestellte Fragen zu ${title}`,
      faqs: [
        {
          question: `Wie viel kostet das Paket ${title}?`,
          answer: `Das Paket ${title} kostet €${effectivePrice} ${isPerPerson ? "pro Person" : "gesamt pro Shooting"} bei transparenten EUR-Preisen ohne versteckte Gebühren. Im Preis enthalten sind Posing-Anleitung, lokale Routenplanung und professionelle Farbbearbeitung. Außerdem ${isRooftopPackage ? "ist der Zugang zur privaten Süleymaniye-Dachterrasse bereits inklusive" : "gibt es vor Ort keine unerwarteten Zusatzkosten"}.`,
        },
        {
          question: `Was ist im Paket ${title} enthalten?`,
          answer: `Ihr ${title} dauert ${_dur} und umfasst ${locationsCount} ausgewählte ${locationsCount === 1 ? "Location" : "Locations"} mit einem erfahrenen lokalen Fotografen (seit 2011). Wir leiten jede Pose entspannt an, damit natürliche Aufnahmen entstehen. Anschließend erhalten Sie professionell bearbeitete Fotos in voller Auflösung zum einfachen Herunterladen.`,
        },
        {
          question: "Wie schnell erhalten wir unsere bearbeiteten Fotos?",
          answer: `Sie erhalten alle fertig bearbeiteten und farbkorrigierten Fotos innerhalb von 48 Stunden nach dem Shooting. Die Lieferung erfolgt über eine private Online-Galerie in voller Auflösung und ohne Wasserzeichen. Dadurch können Sie Ihre Erinnerungen noch während Ihrer Reise herunterladen und teilen.`,
        },
        {
          question: "Muss ich bei der Buchung eine Anzahlung leisten?",
          answer: `Für Standardbuchungen von ${title} ist keine Vorauszahlung erforderlich. Sie wählen einfach Ihr Wunschdatum und Ihre Uhrzeit online aus und sichern sich Ihren Termin sofort. Die Zahlung von €${effectivePrice} erfolgt bequem am Tag des Shootings vor Ort.`,
        },
        {
          question: `Was sollten wir für ${title} anziehen?`,
          answer: `Einfarbige Töne wie Creme, Weiß, Rot oder Smaragdgrün wirken vor ${isCappadociaPackage ? "den Tälern Kappadokiens" : "der Skyline Istanbuls und dem Bosporus"} besonders harmonisch. Vermeiden Sie große Logos oder unruhige Muster. Zudem empfehlen wir bequeme Schuhe für kurze Wege zwischen den Fotospots.`,
        },
        {
          question: "Können wir bei schlechtem Wetter kostenlos umbuchen?",
          answer: `Ja, wir beobachten die Wettervorhersage vor jedem Shooting sehr genau. Sollte starker Regen oder Wind das Licht beeinträchtigen, verschieben wir Ihren Termin kostenlos auf das nächste sonnige Zeitfenster. So bleiben Ihre Aufnahmen bei bestem Licht entspannt und hochwertig.`,
        },
      ],
    },
    fr: {
      factsTitle: `${title} — Informations Clés`,
      colDetail: "Détail",
      colInfo: "Information",
      rowDuration: "Durée",
      rowLocations: "Lieux",
      rowDelivery: "Délai de livraison",
      rowPrice: "Tarif",
      rowDeposit: "Acompte",
      locationsVal: isRooftopPackage
        ? "Terrasse rooftop privée à Süleymaniye avec vue sur le Bosphore (accès inclus)"
        : isCappadociaPackage
          ? `${locationsCount} ${locationsCount === 1 ? "lieu emblématique" : "lieux emblématiques"} en Cappadoce`
          : `${locationsCount} ${locationsCount === 1 ? "lieu emblématique" : "lieux emblématiques"} à Istanbul`,
      deliveryVal:
        "Sous 48 heures via une galerie en ligne privée (haute résolution, retouchée)",
      priceVal: `€${effectivePrice} (${isPerPerson ? "par personne" : "tarif forfaitaire"}, zéro frais cachés)`,
      depositVal:
        "€0 d'acompte — réservez en ligne, réglez le jour de la séance",
      faqTitle: `Questions fréquentes sur ${title}`,
      faqs: [
        {
          question: `Combien coûte le forfait ${title} ?`,
          answer: `Le forfait ${title} est proposé à €${effectivePrice} ${isPerPerson ? "par personne" : "par séance"} en EUR, en toute transparence et sans frais cachés. Ce tarif inclut le guidage des poses, l'itinéraire local et la retouche colorimétrique professionnelle. De plus, ${isRooftopPackage ? "l'accès à la terrasse privée de Süleymaniye est directement inclus" : "aucun supplément imprévu n'est facturé sur place"}.`,
        },
        {
          question: `Qu'est-ce qui est inclus dans ${title} ?`,
          answer: `Votre séance ${title} dure ${_dur} et couvre ${locationsCount} ${locationsCount === 1 ? "spot sélectionné" : "spots sélectionnés"} avec un photographe local expérimenté depuis 2011. Nous vous guidons naturellement pour des portraits authentiques et élégants. Ensuite, vos meilleures photos sont retouchées et livrées en haute définition.`,
        },
        {
          question: "Sous quel délai recevons-nous les photos retouchées ?",
          answer: `Vous recevez vos photos retouchées et étalonnées sous 48 heures après la séance. Chaque image est accessible dans une galerie en ligne privée en pleine résolution et sans filigrane. Ainsi, vous pouvez télécharger et partager vos portraits avant même la fin de votre séjour.`,
        },
        {
          question: "Faut-il verser un acompte lors de la réservation ?",
          answer: `Aucun acompte n'est demandé pour réserver ${title}. Il vous suffit de choisir votre date et votre créneau horaire en ligne pour confirmer votre séance. Vous réglez ensuite €${effectivePrice} directement le jour du shooting, en toute simplicité.`,
        },
        {
          question: `Quelle tenue choisir pour ${title} ?`,
          answer: `Les couleurs unies comme le blanc, le crème, le bordeaux ou le bleu profond ressortent magnifiquement face ${isCappadociaPackage ? "aux vallées de Cappadoce" : "au Bosphore et aux coupoles d'Istanbul"}. Évitez les logos voyants. Par ailleurs, prévoyez des chaussures confortables pour vous déplacer facilement entre les angles.`,
        },
        {
          question: "Pouvons-nous reporter la séance en cas de mauvais temps ?",
          answer: `Oui, nous suivons attentivement la météo avant chaque séance. En cas de forte pluie ou de vent important, nous déplaçons votre rendez-vous au prochain créneau dégagé sans aucun frais supplémentaire. Cela garantit une lumière idéale et une expérience agréable.`,
        },
      ],
    },
    es: {
      factsTitle: `${title} — Datos Clave`,
      colDetail: "Detalle",
      colInfo: "Información",
      rowDuration: "Duración",
      rowLocations: "Ubicaciones",
      rowDelivery: "Plazo de entrega",
      rowPrice: "Precio",
      rowDeposit: "Depósito",
      locationsVal: isRooftopPackage
        ? "Terraza privada en Süleymaniye con vistas al Bósforo (acceso incluido)"
        : isCappadociaPackage
          ? `${locationsCount} ${locationsCount === 1 ? "ubicación icónica" : "ubicaciones icónicas"} en Capadocia`
          : `${locationsCount} ${locationsCount === 1 ? "ubicación icónica" : "ubicaciones icónicas"} en Estambul`,
      deliveryVal:
        "En 48 horas mediante galería privada online (alta resolución, editadas)",
      priceVal: `€${effectivePrice} (${isPerPerson ? "por persona" : "tarifa fija"}, sin cargos ocultos)`,
      depositVal:
        "€0 de depósito inicial — reserva online y paga el día de la sesión",
      faqTitle: `Preguntas frecuentes sobre ${title}`,
      faqs: [
        {
          question: `¿Cuánto cuesta el paquete ${title}?`,
          answer: `El paquete ${title} cuesta €${effectivePrice} ${isPerPerson ? "por persona" : "por sesión"} con precios transparentes en EUR y sin cargos ocultos. Incluye dirección de poses, planificación de ruta local y edición profesional de color. Además, ${isRooftopPackage ? "el acceso a la terraza privada en Süleymaniye está incluido" : "no hay sorpresas ni recargos el día del rodaje"}.`,
        },
        {
          question: `¿Qué incluye esta sesión de ${title}?`,
          answer: `Tu sesión de ${title} dura ${_dur} e incluye ${locationsCount} ${locationsCount === 1 ? "escenario seleccionado" : "escenarios seleccionados"} junto a un fotógrafo local con experiencia desde 2011. Te guiamos en cada pose para lograr retratos naturales. Después, editamos tus mejores tomas y las entregamos en máxima resolución.`,
        },
        {
          question: "¿En cuánto tiempo recibimos las fotos editadas?",
          answer: `Recibirás todas tus fotos editadas y corregidas de color en un plazo máximo de 48 horas tras la sesión. Se entregan en una galería privada online en alta resolución y sin marcas de agua. Por lo tanto, podrás descargarlas y compartirlas antes de volver a casa.`,
        },
        {
          question: "¿Necesito pagar un depósito por adelantado para reservar?",
          answer: `No se requiere ningún depósito inicial para reservas estándar de ${title}. Solo tienes que elegir tu fecha y hora online para confirmar tu cita al instante. Luego pagas €${effectivePrice} directamente el día de la sesión de fotos.`,
        },
        {
          question: `¿Qué ropa recomiendan llevar para ${title}?`,
          answer: `Los tonos lisos como blanco, crema, rojo o esmeralda destacan muchísimo frente a ${isCappadociaPackage ? "los valles de Capadocia" : "las cúpulas históricas y el Bósforo de Estambul"}. Evita logotipos grandes o estampados recargados. Asimismo, lleva calzado cómodo para caminar entre puntos fotográficos.`,
        },
        {
          question: "¿Podemos reprogramar si cambia el clima?",
          answer: `Sí, revisamos el pronóstico meteorológico antes de cada sesión. Si llueve intensamente o hay viento fuerte, movemos tu cita al siguiente horario despejado sin coste adicional. De este modo aseguramos una luz limpia y una experiencia cómoda.`,
        },
      ],
    },
    ru: {
      factsTitle: `${title} — Краткая информация`,
      colDetail: "Параметр",
      colInfo: "Информация",
      rowDuration: "Длительность",
      rowLocations: "Локации",
      rowDelivery: "Срок готовности",
      rowPrice: "Стоимость",
      rowDeposit: "Предоплата",
      locationsVal: isRooftopPackage
        ? "Частная терраса Сулеймание с видом на Босфор (вход включён)"
        : isCappadociaPackage
          ? `${locationsCount} знаковые локации Каппадокии`
          : `${locationsCount} знаковые локации Стамбула`,
      deliveryVal:
        "В течение 48 часов в закрытой онлайн-галерее (высокое разрешение, цветокоррекция)",
      priceVal: `€${effectivePrice} (${isPerPerson ? "за человека" : "фиксированная цена"}, без скрытых доплат)`,
      depositVal:
        "€0 предоплаты — бронируйте онлайн, оплачивайте в день съёмки",
      faqTitle: `Частые вопросы о пакете ${title}`,
      faqs: [
        {
          question: `Сколько стоит пакет ${title}?`,
          answer: `Стоимость пакета ${title} составляет €${effectivePrice} ${isPerPerson ? "за человека" : "за всю съёмку"} в евро без скрытых доплат. В цену входят помощь с позированием, продуманный маршрут и профессиональная цветокоррекция. Кроме того, ${isRooftopPackage ? "вход на частную террасу Сулеймание уже включён в пакет" : "на месте не возникает неожиданных расходов"}.`,
        },
        {
          question: `Что входит в фотосессию ${title}?`,
          answer: `Фотосессия ${title} длится ${_dur} и проходит в ${locationsCount} тщательно выбранных точках с местным фотографом, работающим с 2011 года. Мы подсказываем естественные позы, чтобы вы чувствовали себя свободно. После съёмки лучшие кадры проходят авторскую обработку и передаются в полном качестве.`,
        },
        {
          question: "Как быстро мы получим готовые фотографии?",
          answer: `Все обработанные фотографии с цветокоррекцией будут готовы в течение 48 часов после съёмки. Вы получите ссылку на приватную онлайн-галерею с файлами в высоком разрешении и без водяных знаков. Поэтому вы сможете скачать и опубликовать снимки ещё до окончания поездки.`,
        },
        {
          question: "Нужна ли предоплата для бронирования?",
          answer: `Для стандартного бронирования пакета ${title} предоплата не требуется. Просто выберите удобную дату и время на сайте, чтобы закрепить слот. Оплату в размере €${effectivePrice} вы вносите напрямую наличными в день фотосессии.`,
        },
        {
          question: `Что лучше надеть на фотосессию ${title}?`,
          answer: `Однотонные наряды глубоких оттенков, белый или кремовый цвет отлично смотрятся на фоне ${isCappadociaPackage ? "долин и шаров Каппадокии" : "Босфора и архитектуры Стамбула"}. Избегайте крупных логотипов. Также советуем взять удобную обувь для переходов между ракурсами.`,
        },
        {
          question: "Можно ли перенести съёмку из-за плохой погоды?",
          answer: `Да, мы заранее отслеживаем прогноз погоды перед каждой встречей. Если сильный дождь или ветер мешают съёмке, мы бесплатно переносим время на ближайший ясный слот. Это позволяет сохранить мягкий свет и комфортную атмосферу.`,
        },
      ],
    },
    ro: {
      factsTitle: `${title} — Informații Rapide`,
      colDetail: "Detaliu",
      colInfo: "Informație",
      rowDuration: "Durată",
      rowLocations: "Locații",
      rowDelivery: "Timp de livrare",
      rowPrice: "Preț",
      rowDeposit: "Avans",
      locationsVal: isRooftopPackage
        ? "Terasă privată în Süleymaniye cu vedere la Bosfor (acces inclus)"
        : isCappadociaPackage
          ? `${locationsCount} ${locationsCount === 1 ? "locație iconică" : "locații iconice"} în Cappadocia`
          : `${locationsCount} ${locationsCount === 1 ? "locație iconică" : "locații iconice"} în Istanbul`,
      deliveryVal:
        "În 48 de ore prin galerie online privată (rezoluție maximă, editate)",
      priceVal: `€${effectivePrice} (${isPerPerson ? "de persoană" : "tarif fix"}, fără taxe ascunse)`,
      depositVal: "€0 avans — rezervi online și plătești în ziua ședinței foto",
      faqTitle: `Întrebări frecvente despre ${title}`,
      faqs: [
        {
          question: `Cât costă pachetul ${title}?`,
          answer: `Pachetul ${title} costă €${effectivePrice} ${isPerPerson ? "de persoană" : "per sesiune"}, cu preț transparent în EUR și fără taxe ascunse. Tariful acoperă ghidarea pozițiilor, planificarea traseului local și editarea profesională de culoare. În plus, ${isRooftopPackage ? "accesul pe terasa privată din Süleymaniye este inclus" : "nu există costuri suplimentare neprevăzute la fața locului"}.`,
        },
        {
          question: `Ce este inclus în pachetul ${title}?`,
          answer: `Sesiunea ${title} durează ${_dur} și acoperă ${locationsCount} ${locationsCount === 1 ? "locație atent aleasă" : "locații atent alese"} alături de un fotograf local cu experiență din 2011. Te ghidăm natural la fiecare cadru pentru portrete relaxate. Ulterior, edităm cele mai bune fotografii și le livrăm la rezoluție maximă.`,
        },
        {
          question: "Cât de repede primim fotografiile editate?",
          answer: `Primești toate fotografiile editate și colorizate în cel mult 48 de ore de la ședința foto. Imaginile sunt livrate într-o galerie online privată, la rezoluție completă și fără watermark. Astfel, le poți descărca și distribui chiar înainte de finalul vacanței.`,
        },
        {
          question: "Trebuie să plătesc avans pentru a rezerva?",
          answer: `Nu este necesar niciun avans pentru rezervările standard ale pachetului ${title}. Alege pur și simplu data și ora dorite online pentru confirmare imediată. Apoi achiți €${effectivePrice} direct în ziua ședinței foto.`,
        },
        {
          question: `Ce ținută este recomandată pentru ${title}?`,
          answer: `Culorile uni precum alb, crem, roșu sau verde smarald arată excelent pe fundalul ${isCappadociaPackage ? "văilor din Cappadocia" : "Bosforului și cupolelor din Istanbul"}. Evită imprimeurile încărcate sau logo-urile mari. De asemenea, încălțămintea comodă te ajută între cadre.`,
        },
        {
          question: "Putem reprograma dacă vremea nu este favorabilă?",
          answer: `Da, urmărim atent prognoza meteo înainte de fiecare ședință foto. Dacă ploaia puternică sau vântul afectează lumina, reprogramăm gratuit pentru cel mai apropiat interval senin. În acest fel obținem cadre clare și o experiență plăcută.`,
        },
      ],
    },
  };
  const pkgFactsAndFaq =
    pkgFactsAndFaqByLocale[locale] || pkgFactsAndFaqByLocale.en;
  const faqSchema = buildFAQSchema(pkgFactsAndFaq.faqs);

  const serviceType = isRooftopPackage
    ? "Istanbul Rooftop & Portrait Photography"
    : pkg.slug.toLowerCase().includes("proposal")
      ? "Marriage Proposal & Engagement Photography"
      : pkg.slug.toLowerCase().includes("couple")
        ? "Couple & Honeymoon Portrait Photography"
        : pkg.slug.toLowerCase().includes("family")
          ? "Family Portrait Photography"
          : pkg.slug.toLowerCase().includes("fashion")
            ? "Fashion & Street Style Photography"
            : pkg.slug.toLowerCase().includes("event")
              ? "Event & Corporate Photography"
              : "Portrait Photography";

  const serviceSchema = buildServiceSchema({
    name: title,
    sku: pkg.slug,
    serviceType,
    description: generateSeoDescription(desc, 155, locale),
    image:
      packageSchemaImages.length > 0
        ? packageSchemaImages
        : settings.default_og_image_url || "",
    price: pkg.price,
    currency: "EUR",
    // Only emit Product/Service AggregateRating + Review JSON-LD from verified first-party per-package reviews
    aggregateRating: hasFirstPartyReviews
      ? firstPartyReviewsBundle.aggregateRating.average
      : undefined,
    reviewCount: hasFirstPartyReviews
      ? firstPartyReviewsBundle.aggregateRating.count
      : undefined,
    reviews: hasFirstPartyReviews ? firstPartyReviewsBundle.reviews : undefined,
    locale,
    providerName: settings.organization_name || settings.site_name,
    providerUrl: baseUrl,
    discount: currentDiscount,
    url: encodeURI(
      `${baseUrl}/${locale}/${parentSegment}/${canonicalPackageSegment}`,
    ),
  });

  const videoSchema = (() => {
    if (!pkg.video_url) return null;
    const thumbnailUrl = resolveSchemaImage(
      pkg.gallery_images?.[0] ||
        pkg.cover_image ||
        settings.default_og_image_url ||
        "",
    );
    if (!thumbnailUrl) return null;

    const ytMatch = pkg.video_url.match(
      /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/))([\w-]{11})/,
    );
    const embedUrl = ytMatch?.[1]
      ? `https://www.youtube.com/embed/${ytMatch[1]}`
      : undefined;
    const contentUrl = !embedUrl
      ? resolveSchemaImage(pkg.video_url)
      : undefined;

    return {
      "@context": "https://schema.org",
      "@type": "VideoObject",
      name: `${title} - Video`,
      description: generateSeoDescription(desc, 155, locale) || title,
      thumbnailUrl,
      uploadDate: new Date(
        pkg.created_at || pkg.updated_at || "2025-01-01T00:00:00.000Z",
      ).toISOString(),
      width: 1080,
      height: 1920,
      ...(embedUrl ? { embedUrl } : {}),
      ...(contentUrl ? { contentUrl } : {}),
    };
  })();

  // Slim RSC payloads to active locale + en fallback so 8 unused languages are not serialized into HTML
  const slimPackage = {
    ...pkg,
    title: {
      en: pkg.title?.en || pkg.slug,
      ...(pkg.title?.[locale] ? { [locale]: pkg.title[locale] } : {}),
    },
    description: {
      en: pkg.description?.en || "",
      ...(pkg.description?.[locale]
        ? { [locale]: pkg.description[locale] }
        : {}),
    },
    meta_description: {
      en: pkg.meta_description?.en || "",
      ...(pkg.meta_description?.[locale]
        ? { [locale]: pkg.meta_description[locale] }
        : {}),
    },
    duration: {
      en: pkg.duration?.en || "",
      ...(pkg.duration?.[locale] ? { [locale]: pkg.duration[locale] } : {}),
    },
    features: {
      en: pkg.features?.en || [],
      ...(pkg.features?.[locale] ? { [locale]: pkg.features[locale] } : {}),
    },
    meta_keywords: { en: [] as string[] },
  };

  const slimAddons = (availableAddons || []).map((addon) => ({
    ...addon,
    title: {
      en: addon.title?.en || addon.slug,
      ...(addon.title?.[locale] ? { [locale]: addon.title[locale] } : {}),
    },
    description: {
      en: addon.description?.en || "",
      ...(addon.description?.[locale]
        ? { [locale]: addon.description[locale] }
        : {}),
    },
  }));

  const relatedPackages = allPackages
    .filter((p) => p.id !== pkg.id)
    .map((p) => ({
      ...p,
      title: {
        en: p.title?.en || p.slug,
        ...(p.title?.[locale] ? { [locale]: p.title[locale] } : {}),
      },
      description: { en: "" },
      meta_description: { en: "" },
      duration: {
        en: p.duration?.en || "",
        ...(p.duration?.[locale] ? { [locale]: p.duration[locale] } : {}),
      },
      features: {
        en: p.features?.en || [],
        ...(p.features?.[locale] ? { [locale]: p.features[locale] } : {}),
      },
      meta_keywords: { en: [] as string[] },
      gallery_images: [] as string[],
      video_url: null,
    }));

  const locationsSegment = dynamicNavData.locations?.path || "locations";
  const blogSegment = dynamicNavData.blog?.path || "blog";
  const aboutSegment = dynamicNavData.about?.path || "about";

  // Resolve exact localized slugs for internal cross-links (0 internal 308 redirect hops across all locales)
  const suleymaniyeLoc = allLocations.find(
    (l) => l.slug === "suleymaniye-rooftop",
  );
  const suleymaniyeSeg = suleymaniyeLoc
    ? resolveEntityLocalizedSlug(suleymaniyeLoc, locale)
    : "suleymaniye-rooftop-terraces";

  const rooftopPkg = allPackages.find(
    (p) => p.slug === "private-rooftop-photoshoot-with-bosphorus-views",
  );
  const rooftopPkgSeg = rooftopPkg
    ? resolveEntityLocalizedSlug(rooftopPkg, locale)
    : "istanbul-rooftop-photoshoot";

  const guideCopyByLocale: Record<
    string,
    {
      heading: string;
      suleymaniye: string;
      rooftopGuide: string;
      flyingDressGuide: string;
      pricesGuide: string;
      exploreLocations: string;
      rooftopPackages: string;
      planningGuide: string;
      meetPhotographer: string;
    }
  > = {
    en: {
      heading: "Plan Your Istanbul Photoshoot: Locations & Local Guides",
      suleymaniye: "Suleymaniye Private Rooftop Terrace Location",
      rooftopGuide: "Istanbul Rooftop Photoshoot Guide: Hours & Dress Tips",
      flyingDressGuide: "Istanbul Flying Dress Photoshoot: What to Expect",
      pricesGuide: "2026 Istanbul Photographer Prices & Cost Guide",
      exploreLocations: "View 15 Best Photoshoot Locations in Istanbul",
      rooftopPackages: "Istanbul Rooftop Photoshoot Packages",
      planningGuide: "Istanbul Photographer Prices & Planning Guide (2026)",
      meetPhotographer: "Meet Your Local Istanbul Photographer (Since 2011)",
    },
    de: {
      heading: "Planen Sie Ihr Istanbul-Fotoshooting: Locations & Guides",
      suleymaniye: "Süleymaniye Private Dachterrasse Location",
      rooftopGuide: "Istanbul Fotoshooting-Blog & Tipps",
      flyingDressGuide: "Flying-Dress-Tipps & Vorbereitung",
      pricesGuide: "Alle Istanbul Fotoshooting-Pakete entdecken",
      exploreLocations: "Die 15 besten Fotospots in Istanbul entdecken",
      rooftopPackages: "Istanbul Rooftop-Fotoshooting Pakete",
      planningGuide: "Istanbul Fotografie-Guide & Lokale Tipps",
      meetPhotographer: "Ihr lokaler Fotograf in Istanbul (seit 2011)",
    },
    fr: {
      heading: "Préparez Votre Séance Photo à Istanbul : Lieux & Guides",
      suleymaniye: "Terrasse Rooftop Privée de Süleymaniye",
      rooftopGuide: "Guide & Conseils Photo à Istanbul",
      flyingDressGuide: "Conseils pour Séance Photo Robe Volante",
      pricesGuide: "Voir Tous les Forfaits Photo à Istanbul",
      exploreLocations: "Découvrir les 15 Meilleurs Lieux Photo à Istanbul",
      rooftopPackages: "Forfaits Séance Photo Rooftop à Istanbul",
      planningGuide: "Guide Photographe & Conseils à Istanbul",
      meetPhotographer: "Votre Photographe Local à Istanbul (Depuis 2011)",
    },
    es: {
      heading: "Planifica Tu Sesión de Fotos en Estambul: Lugares y Guías",
      suleymaniye: "Terraza Privada de Süleymaniye en Estambul",
      rooftopGuide: "Guía y Consejos de Fotografía en Estambul",
      flyingDressGuide: "Consejos para Sesión de Vestido Volador",
      pricesGuide: "Explorar Todos los Paquetes de Fotos en Estambul",
      exploreLocations: "Explorar los 15 Mejores Lugares para Fotos",
      rooftopPackages: "Paquetes de Sesión de Fotos en Azotea",
      planningGuide: "Blog de Fotografía y Consejos en Estambul",
      meetPhotographer: "Conoce a Tu Fotógrafo Local en Estambul (Desde 2011)",
    },
    ru: {
      heading: "Спланируйте фотосессию в Стамбуле: локации и советы",
      suleymaniye: "Частная терраса Сулеймание с видом на Босфор",
      rooftopGuide: "Гид по фотосессиям в Стамбуле",
      flyingDressGuide: "Советы по съёмке в летящем платье",
      pricesGuide: "Все пакеты фотосессий в Стамбуле",
      exploreLocations: "15 лучших локаций для фотосессий в Стамбуле",
      rooftopPackages: "Фотосессии на крыше в Стамбуле",
      planningGuide: "Блог и советы фотографа в Стамбуле",
      meetPhotographer: "Ваш фотограф в Стамбуле (с 2011 года)",
    },
    ro: {
      heading: "Planifică Ședința Foto în Istanbul: Locații & Ghiduri",
      suleymaniye: "Terasă Privată Süleymaniye din Istanbul",
      rooftopGuide: "Ghid & Sfaturi pentru Ședințe Foto în Istanbul",
      flyingDressGuide: "Sfaturi pentru Ședința Foto Flying Dress",
      pricesGuide: "Vezi Toate Pachetele Foto din Istanbul",
      exploreLocations: "Descoperă 15 Locații de Top pentru Foto în Istanbul",
      rooftopPackages: "Pachete Ședință Foto pe Acoperiș în Istanbul",
      planningGuide: "Blog de Fotografie și Ghid Local Istanbul",
      meetPhotographer: "Fotograful Tău Local din Istanbul (Din 2011)",
    },
  };
  const copy = guideCopyByLocale[locale] || guideCopyByLocale.en;

  const planLabelsByLocale: Record<
    string,
    {
      eyebrow: string;
      kindLocation: string;
      kindGuide: string;
      kindPackages: string;
      kindStudio: string;
      actionExplore: string;
      actionRead: string;
      relatedEyebrow: string;
      viewAllPackages: string;
    }
  > = {
    en: {
      eyebrow: "Local Planning",
      kindLocation: "Location",
      kindGuide: "Guide",
      kindPackages: "Packages",
      kindStudio: "Studio",
      actionExplore: "View Details",
      actionRead: "Read guide",
      relatedEyebrow: "More Sessions",
      viewAllPackages: "View all packages",
    },
    de: {
      eyebrow: "Reiseplanung",
      kindLocation: "Location",
      kindGuide: "Guide",
      kindPackages: "Pakete",
      kindStudio: "Studio",
      actionExplore: "Entdecken",
      actionRead: "Guide lesen",
      relatedEyebrow: "Weitere Shootings",
      viewAllPackages: "Alle Pakete ansehen",
    },
    fr: {
      eyebrow: "Préparation",
      kindLocation: "Lieu",
      kindGuide: "Guide",
      kindPackages: "Forfaits",
      kindStudio: "Studio",
      actionExplore: "Découvrir",
      actionRead: "Lire le guide",
      relatedEyebrow: "Autres Séances",
      viewAllPackages: "Voir tous les forfaits",
    },
    es: {
      eyebrow: "Planificación",
      kindLocation: "Ubicación",
      kindGuide: "Guía",
      kindPackages: "Paquetes",
      kindStudio: "Estudio",
      actionExplore: "Explorar",
      actionRead: "Leer guía",
      relatedEyebrow: "Más Sesiones",
      viewAllPackages: "Ver todos los paquetes",
    },
    ru: {
      eyebrow: "Планирование",
      kindLocation: "Локация",
      kindGuide: "Гид",
      kindPackages: "Пакеты",
      kindStudio: "Студия",
      actionExplore: "Смотреть",
      actionRead: "Читать гид",
      relatedEyebrow: "Другие съёмки",
      viewAllPackages: "Смотреть все пакеты",
    },
    ro: {
      eyebrow: "Planificare",
      kindLocation: "Locație",
      kindGuide: "Ghid",
      kindPackages: "Pachete",
      kindStudio: "Studio",
      actionExplore: "Explorează",
      actionRead: "Citește ghidul",
      relatedEyebrow: "Alte Ședințe",
      viewAllPackages: "Vezi toate pachetele",
    },
  };
  const planLabels = planLabelsByLocale[locale] || planLabelsByLocale.en;

  const contextualLinks = isRooftopPackage
    ? [
        {
          href: `/${locale}/${locationsSegment}/${suleymaniyeSeg}`,
          label: copy.suleymaniye,
          kind: planLabels.kindLocation,
          action: planLabels.actionExplore,
          icon: MapPin,
        },
        {
          href:
            locale === "en"
              ? `/${locale}/${blogSegment}/istanbul-rooftop-photoshoot-guide`
              : `/${locale}/${blogSegment}`,
          label: copy.rooftopGuide,
          kind: planLabels.kindGuide,
          action: planLabels.actionRead,
          icon: BookOpen,
        },
        {
          href:
            locale === "en"
              ? `/${locale}/${blogSegment}/istanbul-flying-dress-photoshoot`
              : `/${locale}/${blogSegment}`,
          label: copy.flyingDressGuide,
          kind: planLabels.kindGuide,
          action: planLabels.actionRead,
          icon: BookOpen,
        },
        {
          href:
            locale === "en"
              ? `/${locale}/${blogSegment}/istanbul-photographer-prices-guide`
              : `/${locale}/${parentSegment}`,
          label: copy.pricesGuide,
          kind: planLabels.kindPackages,
          action: planLabels.actionExplore,
          icon: Tag,
        },
      ]
    : [
        {
          href: `/${locale}/${locationsSegment}`,
          label: copy.exploreLocations,
          kind: planLabels.kindLocation,
          action: planLabels.actionExplore,
          icon: MapPin,
        },
        {
          href: `/${locale}/${parentSegment}/${rooftopPkgSeg}`,
          label: copy.rooftopPackages,
          kind: planLabels.kindPackages,
          action: planLabels.actionExplore,
          icon: Tag,
        },
        {
          href:
            locale === "en"
              ? `/${locale}/${blogSegment}/istanbul-photographer-prices-guide`
              : `/${locale}/${blogSegment}`,
          label: copy.planningGuide,
          kind: planLabels.kindGuide,
          action: planLabels.actionRead,
          icon: BookOpen,
        },
        {
          href: `/${locale}/${aboutSegment}`,
          label: copy.meetPhotographer,
          kind: planLabels.kindStudio,
          action: planLabels.actionExplore,
          icon: User2,
        },
      ];

  return (
    <div>
      <SchemaInjector schema={serviceSchema} />
      {videoSchema && <SchemaInjector schema={videoSchema} />}
      {faqSchema && <SchemaInjector schema={faqSchema} />}
      <BreadcrumbNav
        customLastLabel={title}
        customParentLabel={
          dynamicNavData.packages?.navTitle ||
          packagesPage?.content?.nav_title?.[locale] ||
          undefined
        }
        customParentHref={`/${locale}/${parentSegment}`}
        baseUrl={baseUrl}
      />
      <PackageDetails
        packageData={slimPackage}
        aggregateRating={displayAggregateRating}
        reviews={displayReviews}
        isFirstPartyReviews={hasFirstPartyReviews}
        activeDiscounts={activeDiscounts}
        timeSurcharges={timeSurcharges}
        availableAddons={slimAddons}
        whatsappNumber={settings.whatsapp_number}
      />

      {/* Structured Package Quick Facts Sheet + SSR FAQ Ledger (matches FAQPage JSON-LD) */}
      <section className="py-14 sm:py-20 border-t border-border/60 bg-muted/15 section-contain-auto">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 space-y-14 sm:space-y-20">
          {/* Quick Facts — 4/8 Asymmetric Editorial Specification Sheet */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            <div className="lg:col-span-4 lg:sticky lg:top-28 space-y-2.5">
              <p className="text-[11px] font-medium uppercase tracking-widest text-primary">
                {pkgFactsAndFaq.colDetail}
              </p>
              <h2 className="text-fluid-h2 font-serif font-normal text-foreground text-balance">
                {pkgFactsAndFaq.factsTitle}
              </h2>
            </div>

            <div className="lg:col-span-8">
              <div className="overflow-hidden rounded-2xl border border-border/75 bg-card shadow-[var(--shadow-sm)]">
                <table className="w-full text-left border-collapse">
                  <thead className="sr-only">
                    <tr>
                      <th scope="col">{pkgFactsAndFaq.colDetail}</th>
                      <th scope="col">{pkgFactsAndFaq.colInfo}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {[
                      {
                        icon: Clock,
                        label: pkgFactsAndFaq.rowDuration,
                        value: _dur,
                      },
                      {
                        icon: MapPin,
                        label: pkgFactsAndFaq.rowLocations,
                        value: pkgFactsAndFaq.locationsVal,
                      },
                      {
                        icon: ImageIcon,
                        label: pkgFactsAndFaq.rowDelivery,
                        value: pkgFactsAndFaq.deliveryVal,
                      },
                      {
                        icon: Tag,
                        label: pkgFactsAndFaq.rowPrice,
                        value: pkgFactsAndFaq.priceVal,
                        emphasize: true,
                      },
                      {
                        icon: Banknote,
                        label: pkgFactsAndFaq.rowDeposit,
                        value: pkgFactsAndFaq.depositVal,
                      },
                    ].map((row) => (
                      <tr
                        key={row.label}
                        className="flex flex-col sm:table-row transition-colors hover:bg-muted/25"
                      >
                        <th
                          scope="row"
                          className="block sm:table-cell w-full sm:w-[36%] px-4 pt-3.5 pb-1 sm:px-7 sm:py-4.5 text-xs font-medium uppercase tracking-wider text-muted-foreground align-middle"
                        >
                          <span className="inline-flex items-center gap-2.5">
                            <row.icon
                              aria-hidden="true"
                              className="w-4 h-4 text-primary/75 shrink-0"
                            />
                            <span>{row.label}</span>
                          </span>
                        </th>
                        <td
                          className={`block sm:table-cell w-full px-4 pt-0 pb-3.5 sm:px-7 sm:py-4.5 text-sm sm:text-base tabular-nums align-middle ${
                            row.emphasize
                              ? "font-serif font-medium text-foreground text-base sm:text-lg"
                              : "font-medium text-foreground/90"
                          }`}
                        >
                          {row.value}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Package FAQ — 4/8 Asymmetric Editorial Hairline Ledger */}
          <div className="pt-14 sm:pt-16 border-t border-border/60 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            <div className="lg:col-span-4 lg:sticky lg:top-28 space-y-2.5">
              <p className="text-[11px] font-medium uppercase tracking-widest text-primary">
                FAQ
              </p>
              <h2 className="text-fluid-h2 font-serif font-normal text-foreground text-balance">
                {pkgFactsAndFaq.faqTitle}
              </h2>
            </div>

            <div className="lg:col-span-8">
              <div className="rounded-2xl border border-border/75 bg-card shadow-[var(--shadow-sm)] divide-y divide-border/60 overflow-hidden">
                {pkgFactsAndFaq.faqs.map((faq, idx) => (
                  <div
                    key={faq.question}
                    className="p-4 sm:p-7 transition-colors hover:bg-muted/20"
                  >
                    <div className="flex items-baseline gap-3 sm:gap-4">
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

      <section className="py-14 sm:py-20 border-t border-border/60 bg-background section-contain-auto">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            <div className="lg:col-span-4 lg:sticky lg:top-28 space-y-3">
              <p className="text-[11px] font-medium uppercase tracking-widest text-primary">
                {planLabels.eyebrow}
              </p>
              <h2 className="text-fluid-h2 font-serif font-normal text-foreground text-balance">
                {copy.heading}
              </h2>
              <NextLink
                href={`/${locale}`}
                className="group inline-flex items-center gap-1.5 pt-1 text-sm font-medium text-primary hover:underline underline-offset-4 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <span>
                  {(
                    {
                      en: "Compare Istanbul photographer packages & pricing",
                      de: "Fotograf in Istanbul & Fotoshooting entdecken",
                      fr: "Découvrir notre photographe à Istanbul",
                      es: "Conocer a tu fotógrafo en Estambul",
                      ru: "Фотограф в Стамбуле и все фотосессии",
                      ro: "Descoperă fotograf în Istanbul & ședințe foto",
                    } as Record<string, string>
                  )[locale] ||
                    "Compare Istanbul photographer packages & pricing"}
                </span>
                <ArrowRight
                  aria-hidden="true"
                  className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none rtl:rotate-180"
                />
              </NextLink>
            </div>

            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
              {contextualLinks.map((item, idx) => (
                <NextLink
                  key={item.href + item.label}
                  href={item.href}
                  className="group flex flex-col justify-between rounded-2xl border border-border/75 bg-card hover:border-primary/35 shadow-[var(--shadow-sm)] hover:shadow-[var(--shadow-md)] motion-safe:hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0 p-5 sm:p-6 transition-[border-color,box-shadow,transform] duration-300 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-widest text-muted-foreground tabular-nums">
                        <span aria-hidden="true" className="text-primary/75">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <span aria-hidden="true" className="text-border">
                          ·
                        </span>
                        <span>{item.kind}</span>
                      </span>
                      <item.icon
                        aria-hidden="true"
                        className="h-4 w-4 text-primary/75 shrink-0"
                      />
                    </div>
                    <h3 className="text-lg sm:text-xl font-serif font-normal text-foreground group-hover:text-primary transition-colors leading-snug tracking-tight mb-5">
                      {item.label}
                    </h3>
                  </div>

                  <div className="pt-3 border-t border-border/60 group-hover:border-primary/25 transition-colors flex items-center justify-between text-xs font-medium text-muted-foreground group-hover:text-foreground">
                    <span>{item.action}</span>
                    <ArrowRight
                      aria-hidden="true"
                      className="h-4 w-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 shrink-0 transition-[transform,color] duration-200 motion-reduce:transition-none rtl:rotate-180"
                    />
                  </div>
                </NextLink>
              ))}
            </div>
          </div>
        </div>
      </section>
      {relatedPackages.length > 0 && (
        <div className="border-t border-border/60 bg-muted/15 section-contain-auto">
          <PackagesSection
            dbPackages={relatedPackages}
            activeDiscounts={activeDiscounts}
            aggregateRating={studioAggregateRating}
            parentSlug={parentSegment}
            header={
              <div
                key="related-packages-header"
                className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 mb-8 sm:mb-10 border-b border-border/60"
              >
                <div className="space-y-2">
                  <p className="text-[11px] font-medium uppercase tracking-widest text-primary">
                    {planLabels.relatedEyebrow}
                  </p>
                  <h2 className="text-fluid-h2 font-serif font-normal text-foreground text-balance">
                    {t("related_packages")}
                  </h2>
                </div>
                <NextLink
                  href={`/${locale}/${parentSegment}`}
                  className="group inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline underline-offset-4 shrink-0 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <span>{planLabels.viewAllPackages}</span>
                  <ArrowRight
                    aria-hidden="true"
                    className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none rtl:rotate-180"
                  />
                </NextLink>
              </div>
            }
          />
        </div>
      )}
    </div>
  );
}
