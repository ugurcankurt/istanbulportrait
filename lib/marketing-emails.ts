import { Resend } from "resend";
import { signUnsubscribeToken } from "@/lib/booking-token";
import { getLocalizedPaths } from "@/lib/localized-url";
import {
  getEmailBaseUrl,
  getEmailColors,
  renderEmailLayout,
} from "@/lib/resend";
import type { SiteSettings } from "@/lib/settings-service";

export type MarketingCampaignKey =
  | "travel_welcome"
  | "travel_nodate_3d"
  | "travel_14d"
  | "travel_3d"
  | "recovery_1h"
  | "recovery_24h"
  | "recovery_72h";

const SUPPORTED_SITE_LOCALES = new Set(["en", "ru", "es", "fr", "de", "ro"]);

function resolveLocale(raw?: string | null): string {
  const clean = (raw || "en").trim().toLowerCase().slice(0, 2);
  if (SUPPORTED_SITE_LOCALES.has(clean)) return clean;
  if (clean === "tr") return "tr";
  return "en";
}

function resolveUrlLocale(locale: string): string {
  return SUPPORTED_SITE_LOCALES.has(locale) ? locale : "en";
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildUnsubscribeUrl(
  email: string,
  locale: string,
  settings: SiteSettings,
): string {
  const baseUrl = getEmailBaseUrl(settings);
  const token = signUnsubscribeToken(email);
  return `${baseUrl}/api/marketing/unsubscribe?email=${encodeURIComponent(email.trim().toLowerCase())}&token=${encodeURIComponent(token)}&locale=${encodeURIComponent(resolveUrlLocale(locale))}`;
}

interface MarketingCopy {
  unsubscribeText: string;
  unsubscribeLink: string;
  whatsappCta: string;
  packagesCta: string;
  promoLabel: string;
  travelWelcome: {
    subject: string;
    heading: string;
    intro: string;
    guideTitle: string;
    spots: string[];
    cta: string;
  };
  travelNoDate3d: {
    subject: string;
    heading: string;
    intro: string;
    highlightTitle: string;
    highlightBody: string;
    replyHint: string;
    cta: string;
  };
  travel14d: {
    subject: string;
    heading: string;
    intro: string;
    highlightTitle: string;
    highlightBody: string;
    cta: string;
  };
  travel3d: {
    subject: string;
    heading: string;
    intro: string;
    highlightTitle: string;
    highlightBody: string;
    cta: string;
  };
  recovery1h: {
    subject: string;
    heading: string;
    intro: string;
    calloutTitle: string;
    calloutBody: string;
    cta: string;
  };
  recovery24h: {
    subject: string;
    heading: string;
    intro: string;
    trustTitle: string;
    trustPoints: string[];
    cta: string;
  };
  recovery72h: {
    subject: string;
    heading: string;
    intro: string;
    calloutTitle: string;
    calloutBody: string;
    cta: string;
  };
}

const COPY: Record<string, MarketingCopy> = {
  en: {
    unsubscribeText:
      "No longer planning this trip or prefer not to hear from us?",
    unsubscribeLink: "Unsubscribe in one click",
    whatsappCta: "Chat on WhatsApp",
    packagesCta: "Explore Packages & Availability",
    promoLabel: "Your Exclusive Discount Code",
    travelWelcome: {
      subject: "Your Free Istanbul Photo Spots Guide + Exclusive Discount",
      heading: "Hi {name}, welcome to Istanbul!",
      intro:
        "Thank you for downloading our insider Istanbul Photo Spots & Sunrise Timing Guide. Here are our photographers' top light windows for crowd-free iconic shots:",
      guideTitle: "Top 5 Golden-Hour Locations in Istanbul",
      spots: [
        "06:30 – 07:45 · Sultanahmet & Hagia Sophia Courtyard — Soft warm light with zero crowds.",
        "07:45 – 09:00 · Historic Rooftop Terraces — Panoramic Bosphorus views, flying dress & seagulls.",
        "09:00 – 10:30 · Galata Tower & Cobblestone Alleys — Classic European-meets-Ottoman street frames.",
        "15:30 – 17:00 · Balat Colorful Houses — Vibrant pastel facades and café corners.",
        "17:00 – Sunset · Ortaköy Mosque & Bosphorus Bridge — Iconic waterfront twilight glow.",
      ],
      cta: "View Photoshoot Packages",
    },
    travelNoDate3d: {
      subject: "When are you visiting Istanbul? Let's plan your golden hour",
      heading: "Quick question about your Istanbul trip, {name}",
      intro:
        "Hope our Istanbul Photo Spots Guide helped spark some ideas! We noticed you haven't added your planned arrival date yet. If you already have rough dates in mind — or want advice on the best season, outfits, or sunrise spots — just hit reply or add your date below.",
      highlightTitle: "Why Share Your Travel Date?",
      highlightBody:
        "Once we know when you're arriving, we can send you the exact sunrise light window for your week, check live rooftop availability, and hold your preferred slot with €0 upfront deposit.",
      replyHint:
        "Not sure about exact dates yet? Simply reply to this email or message us on WhatsApp and tell us what you have in mind — we're real local photographers in Istanbul and love helping plan!",
      cta: "Add My Istanbul Travel Date",
    },
    travel14d: {
      subject: "2 weeks until Istanbul — reserve your sunrise photo slot",
      heading: "Your Istanbul trip is 2 weeks away, {name}!",
      intro:
        "Morning golden-hour slots (06:30 – 09:30) fill up fastest because they offer the cleanest light and empty iconic landmarks. Lock in your preferred date before it books out.",
      highlightTitle: "What's Included in Every Session",
      highlightBody:
        "Local pro photographer, posing & outfit guidance, 100+ raw shots plus professionally retouched high-res photos delivered in your private online gallery within 48 hours.",
      cta: "Check Live Availability",
    },
    travel3d: {
      subject: "Ready for Istanbul? Last-minute photo slots this week",
      heading: "Almost time for Istanbul, {name}!",
      intro:
        "We still have a few morning and sunset openings around your arrival date. Book online in 2 minutes or message us directly on WhatsApp for instant slot confirmation.",
      highlightTitle: "Flexible Weather & Schedule Guarantee",
      highlightBody:
        "Plans shift while traveling — we offer hassle-free time adjustments in case of rain or flight delays.",
      cta: "Book Your Session Now",
    },
    recovery1h: {
      subject: "Still planning your Istanbul photoshoot?",
      heading: "Hi {name}, we saved your spot details",
      intro:
        "We noticed you started booking {package} for {date} but didn't finish checkout. If you had a question about locations, outfits, or timing, our team is happy to help right away.",
      calloutTitle: "Need a Custom Time or Multiple Locations?",
      calloutBody:
        "Simply reply to this email or message us on WhatsApp — we can tailor the route around your hotel and itinerary.",
      cta: "Complete Your Booking",
    },
    recovery24h: {
      subject: "Why travelers rate Istanbul Portrait 5.0★",
      heading: "Make your Istanbul memories effortless, {name}",
      intro:
        "Whether you're visiting as a couple, solo traveler, or planning a rooftop surprise proposal, our photographers guide every pose naturally so you look and feel amazing.",
      trustTitle: "Why Guests Love Shooting With Us",
      trustPoints: [
        "100+ unedited originals + hand-retouched editorial photos in 48 hours.",
        "Private online gallery with one-click favorites selection & full-res downloads.",
        "Only a small online deposit secures your date — pay the rest in person.",
      ],
      cta: "Reserve Your Preferred Date",
    },
    recovery72h: {
      subject: "A little gift for your Istanbul photoshoot",
      heading: "Still thinking about {package}, {name}?",
      intro:
        "Before your preferred date fills up, here is an exclusive promo code you can apply directly at checkout.",
      calloutTitle: "Quick 2-Minute Booking",
      calloutBody:
        "Apply the code below on our checkout page to unlock instant savings on your session.",
      cta: "Claim Your Discount & Book",
    },
  },
  ru: {
    unsubscribeText:
      "Больше не планируете поездку или не хотите получать письма?",
    unsubscribeLink: "Отписаться в один клик",
    whatsappCta: "Написать в WhatsApp",
    packagesCta: "Смотреть пакеты и свободные даты",
    promoLabel: "Ваш персональный промокод",
    travelWelcome: {
      subject: "Ваш бесплатный гид по фотолокациям Стамбула + скидка",
      heading: "Привет, {name}! Добро пожаловать в Стамбул!",
      intro:
        "Спасибо за запрос нашего гида по лучшим фотолокациям и рассветному свету в Стамбуле. Вот идеальное расписание без толп туристов:",
      guideTitle: "Топ-5 локаций Стамбула в золотой час",
      spots: [
        "06:30 – 07:45 · Султанахмет и Айя-София — мягкий свет и пустые площади.",
        "07:45 – 09:00 · Панорамные крыши — вид на Босфор, летящие платья и чайки.",
        "09:00 – 10:30 · Галатская башня и уютные улочки — европейская атмосфера.",
        "15:30 – 17:00 · Разноцветный Балат — яркие домики и винтажные кафе.",
        "17:00 – Закат · Мечеть Ортакёй и мост через Босфор — волшебный закат у воды.",
      ],
      cta: "Выбрать пакет фотосессии",
    },
    travelNoDate3d: {
      subject: "Когда вы летите в Стамбул? Поможем спланировать съёмку",
      heading: "Короткий вопрос о вашей поездке в Стамбул, {name}",
      intro:
        "Надеемся, наш гид по фотолокациям Стамбула уже вдохновил вас! Мы заметили, что вы ещё не указали дату прилёта. Если примерные даты уже известны или нужен совет по локациям и образам — просто ответьте на это письмо или добавьте дату по кнопке ниже.",
      highlightTitle: "Зачем указывать дату поездки?",
      highlightBody:
        "Зная даты вашего визита, мы пришлём точное время золотого часа, проверим свободные слоты на крышах и сможем заранее забронировать удобный час без предоплаты.",
      replyHint:
        "Даты ещё не точные? Просто ответьте на это письмо или напишите нам в WhatsApp — мы местные фотографы в Стамбуле и с радостью поможем всё спланировать.",
      cta: "Указать дату поездки в Стамбул",
    },
    travel14d: {
      subject: "До Стамбула 2 недели — успейте забронировать рассвет",
      heading: "До вашей поездки в Стамбул осталось 2 недели, {name}!",
      intro:
        "Утренние слоты (06:30 – 09:30) разбирают быстрее всего благодаря мягкому свету и отсутствию очередей. Забронируйте удобную дату заранее.",
      highlightTitle: "Что входит в каждую съёмку",
      highlightBody:
        "Опытный фотограф, помощь с позированием, 100+ исходников и профессиональная ретушь в личной онлайн-галерее за 48 часов.",
      cta: "Проверить свободные даты",
    },
    travel3d: {
      subject: "Готовы к Стамбулу? Свободные слоты на эту неделю",
      heading: "Скоро в Стамбул, {name}!",
      intro:
        "На даты вашего прилёта ещё есть несколько свободных утренних и закатных часов. Забронируйте онлайн за 2 минуты или напишите нам в WhatsApp.",
      highlightTitle: "Гибкий перенос при непогоде",
      highlightBody:
        "Если пойдёт дождь или задержится рейс, мы бесплатно подберём другое удобное время.",
      cta: "Забронировать съёмку",
    },
    recovery1h: {
      subject: "Вы ещё планируете фотосессию в Стамбуле?",
      heading: "Привет, {name}, мы сохранили детали вашего запроса",
      intro:
        "Мы заметили, что вы начали бронировать {package} на {date}, но не завершили оформление. Если у вас есть вопросы по локациям или платьям — просто ответьте на это письмо.",
      calloutTitle: "Нужен индивидуальный маршрут?",
      calloutBody:
        "Напишите нам в WhatsApp — мы подберём идеальное время и локации рядом с вашим отелем.",
      cta: "Завершить бронирование",
    },
    recovery24h: {
      subject: "Почему гости оценивают Istanbul Portrait на 5.0★",
      heading: "Лёгкая и красивая фотосессия в Стамбуле, {name}",
      intro:
        "Независимо от того, путешествуете ли вы вдвоём, в одиночку или планируете предложение руки и сердца, фотограф подскажет лучшие ракурсы и позы.",
      trustTitle: "Почему выбирают нас",
      trustPoints: [
        "100+ оригиналов + профессиональная ретушь уже через 48 часов.",
        "Удобная личная галерея для выбора любимых кадров и скачивания в высоком качестве.",
        "Для брони нужен лишь небольшой депозит онлайн, остаток — в день съёмки.",
      ],
      cta: "Забронировать дату",
    },
    recovery72h: {
      subject: "Небольшой подарок на вашу фотосессию в Стамбуле",
      heading: "Всё ещё думаете о {package}, {name}?",
      intro:
        "Пока ваша дата ещё свободна, воспользуйтесь персональным промокодом при оформлении на сайте.",
      calloutTitle: "Бронирование за 2 минуты",
      calloutBody:
        "Введите промокод ниже на странице оформления, чтобы сразу получить скидку.",
      cta: "Применить скидку и забронировать",
    },
  },
  de: {
    unsubscribeText: "Keine Lust mehr auf E-Mails zu Ihrer Istanbul-Reise?",
    unsubscribeLink: "Mit einem Klick abmelden",
    whatsappCta: "Auf WhatsApp schreiben",
    packagesCta: "Pakete & Termine ansehen",
    promoLabel: "Ihr persönlicher Rabattcode",
    travelWelcome: {
      subject: "Ihr kostenloser Istanbul Fotospot-Guide + Rabattcode",
      heading: "Hallo {name}, willkommen in Istanbul!",
      intro:
        "Vielen Dank für Ihren Download unseres Istanbul Fotospot- & Sonnenaufgangs-Guides. Hier sind die besten Lichtzeiten ohne Menschenmassen:",
      guideTitle: "Top 5 Golden-Hour-Spots in Istanbul",
      spots: [
        "06:30 – 07:45 · Sultanahmet & Hagia Sophia — Weiches Morgenlicht ohne Trubel.",
        "07:45 – 09:00 · Historische Dachterrassen — Bosporus-Panorama, Flying Dress & Möwen.",
        "09:00 – 10:30 · Galataturm & Gassen — Zeitloser europäisch-osmanischer Charme.",
        "15:30 – 17:00 · Bunte Häuser in Balat — Farbenfrohe Fassaden & Cafés.",
        "17:00 – Sonnenuntergang · Ortaköy-Moschee & Bosporusbrücke — Magisches Abendlicht.",
      ],
      cta: "Fotoshooting-Pakete ansehen",
    },
    travelNoDate3d: {
      subject: "Wann geht es nach Istanbul? Wir helfen Ihnen beim Planen",
      heading: "Kurze Frage zu Ihrer Istanbul-Reise, {name}",
      intro:
        "Wir hoffen, unser Istanbul Foto-Guide hat Sie inspiriert! Uns ist aufgefallen, dass Sie noch kein geplantes Reisedatum hinterlegt haben. Wenn Sie schon grobe Daten haben — oder Tipps zu Licht, Outfits oder Locations möchten — antworten Sie einfach oder tragen Sie Ihr Datum unten ein.",
      highlightTitle: "Warum lohnt sich die Angabe Ihres Reisedatums?",
      highlightBody:
        "Mit Ihrem Ankunftsdatum senden wir Ihnen die idealen Sonnenaufgangszeiten für Ihre Reisewoche, prüfen freie Dachterrassen-Termine und sichern Ihren Wunschtermin mit 0 € Anzahlung.",
      replyHint:
        "Noch unsicher beim genauen Datum? Antworten Sie einfach direkt auf diese E-Mail oder schreiben Sie uns auf WhatsApp — wir helfen Ihnen persönlich weiter!",
      cta: "Mein Istanbul-Reisedatum eintragen",
    },
    travel14d: {
      subject: "Noch 2 Wochen bis Istanbul — jetzt Wunschtermin sichern",
      heading: "Ihre Istanbul-Reise startet in 2 Wochen, {name}!",
      intro:
        "Morgendliche Golden-Hour-Termine (06:30 – 09:30) sind am schnellsten ausgebucht. Sichern Sie sich jetzt Ihren Wunschtermin.",
      highlightTitle: "In jedem Shooting enthalten",
      highlightBody:
        "Professioneller Fotograf vor Ort, Posing-Hilfe, 100+ Rohbilder sowie professionell retuschierte Fotos in 48 Stunden in Ihrer Online-Galerie.",
      cta: "Live-Verfügbarkeit prüfen",
    },
    travel3d: {
      subject: "Bereit für Istanbul? Last-Minute-Termine diese Woche",
      heading: "Bald geht es nach Istanbul, {name}!",
      intro:
        "Für Ihre Reisetage haben wir noch wenige Morgen- und Sonnenuntergangs-Termine frei. Buchen Sie in 2 Minuten online oder schreiben Sie uns auf WhatsApp.",
      highlightTitle: "Flexible Wetter-Garantie",
      highlightBody:
        "Bei Regen oder Flugverspätung passen wir die Uhrzeit unkompliziert für Sie an.",
      cta: "Jetzt Termin sichern",
    },
    recovery1h: {
      subject: "Planen Sie noch Ihr Fotoshooting in Istanbul?",
      heading: "Hallo {name}, wir haben Ihre Auswahl gespeichert",
      intro:
        "Sie haben begonnen, {package} für den {date} zu buchen. Falls Sie Fragen zu Locations, Outfits oder Uhrzeiten haben, helfen wir Ihnen gerne sofort weiter.",
      calloutTitle: "Individuelle Wünsche?",
      calloutBody:
        "Antworten Sie einfach auf diese E-Mail oder schreiben Sie uns direkt per WhatsApp.",
      cta: "Buchung abschließen",
    },
    recovery24h: {
      subject: "Warum Reisende Istanbul Portrait mit 5,0★ bewerten",
      heading: "Unvergessliche Istanbul-Fotos ganz entspannt, {name}",
      intro:
        "Ob als Paar, Alleinreisende oder für einen Heiratsantrag auf der Dachterrasse — wir leiten jede Pose ganz natürlich an.",
      trustTitle: "Ihre Vorteile bei uns",
      trustPoints: [
        "100+ Originalfotos + professionell retuschierte Bilder innerhalb von 48 Stunden.",
        "Private Online-Galerie mit Favoritenauswahl und Download in voller Auflösung.",
        "Kleine Online-Anzahlung genügt — der Rest wird vor Ort bezahlt.",
      ],
      cta: "Wunschtermin reservieren",
    },
    recovery72h: {
      subject: "Ein kleines Geschenk für Ihr Istanbul-Fotoshooting",
      heading: "Denken Sie noch an {package}, {name}?",
      intro:
        "Bevor Ihr Wunschtermin vergeben ist, schenken wir Ihnen diesen exklusiven Rabattcode für den Checkout.",
      calloutTitle: "In 2 Minuten gebucht",
      calloutBody:
        "Einfach den Code unten beim Checkout eingeben und sofort sparen.",
      cta: "Rabatt einlösen & buchen",
    },
  },
  fr: {
    unsubscribeText: "Vous ne souhaitez plus recevoir nos e-mails ?",
    unsubscribeLink: "Se désinscrire en un clic",
    whatsappCta: "Écrire sur WhatsApp",
    packagesCta: "Voir les forfaits & disponibilités",
    promoLabel: "Votre code promo exclusif",
    travelWelcome: {
      subject: "Votre guide gratuit des spots photo d'Istanbul + code promo",
      heading: "Bonjour {name}, bienvenue à Istanbul !",
      intro:
        "Merci d'avoir téléchargé notre guide des meilleurs spots photo et horaires de lever du soleil à Istanbul :",
      guideTitle: "Top 5 des lieux à l'heure dorée",
      spots: [
        "06:30 – 07:45 · Sultanahmet & Sainte-Sophie — Lumière douce sans foule.",
        "07:45 – 09:00 · Terrasses panoramiques — Vue Bosphore, robe volante et mouettes.",
        "09:00 – 10:30 · Tour de Galata & ruelles — Charme européen et ottoman.",
        "15:30 – 17:00 · Maisons colorées de Balat — Façades pastel et cafés.",
        "17:00 – Coucher de soleil · Mosquée d'Ortaköy & Bosphore — Lueur magique au bord de l'eau.",
      ],
      cta: "Découvrir nos forfaits",
    },
    travelNoDate3d: {
      subject: "Quand venez-vous à Istanbul ? Planifions votre séance",
      heading: "Une petite question sur votre voyage à Istanbul, {name}",
      intro:
        "Nous espérons que notre guide photo d'Istanbul vous a inspiré(e) ! Nous avons vu que vous n'avez pas encore indiqué votre date d'arrivée. Si vous avez déjà une idée de vos dates — ou des questions sur les lieux et tenues — répondez-nous simplement ou ajoutez votre date ci-dessous.",
      highlightTitle: "Pourquoi partager votre date de voyage ?",
      highlightBody:
        "En connaissant votre semaine d'arrivée, nous vous partageons les meilleurs horaires de lever du soleil, vérifions les créneaux rooftop disponibles et bloquons votre date sans acompte.",
      replyHint:
        "Vos dates ne sont pas encore fixées ? Répondez directement à cet e-mail ou écrivez-nous sur WhatsApp — notre équipe de photographes locaux à Istanbul sera ravie de vous conseiller.",
      cta: "Ajouter ma date de voyage",
    },
    travel14d: {
      subject: "Istanbul dans 2 semaines — réservez votre créneau sunrise",
      heading: "Votre voyage à Istanbul approche, {name} !",
      intro:
        "Les créneaux du matin (06:30 – 09:30) partent le plus vite pour leur lumière douce et l'absence de foule. Réservez votre date dès maintenant.",
      highlightTitle: "Inclus dans chaque séance",
      highlightBody:
        "Photographe pro local, conseils de poses, 100+ photos brutes et retouches professionnelles livrées en 48h dans votre galerie privée.",
      cta: "Vérifier les disponibilités",
    },
    travel3d: {
      subject: "Prêt(e) pour Istanbul ? Créneaux de dernière minute",
      heading: "Bientôt à Istanbul, {name} !",
      intro:
        "Il nous reste quelques créneaux autour de votre arrivée. Réservez en 2 minutes en ligne ou écrivez-nous sur WhatsApp.",
      highlightTitle: "Garantie météo flexible",
      highlightBody:
        "En cas de pluie ou de vol retardé, nous ajustons votre horaire sans frais.",
      cta: "Réserver ma séance",
    },
    recovery1h: {
      subject: "Toujours partant(e) pour votre shooting à Istanbul ?",
      heading: "Bonjour {name}, nous avons gardé votre sélection",
      intro:
        "Vous avez commencé à réserver {package} pour le {date}. Une question sur les lieux ou tenues ? Répondez simplement à cet e-mail.",
      calloutTitle: "Besoin d'un horaire sur mesure ?",
      calloutBody:
        "Contactez-nous sur WhatsApp et nous adaptons l'itinéraire autour de votre hôtel.",
      cta: "Finaliser ma réservation",
    },
    recovery24h: {
      subject: "Pourquoi les voyageurs notent Istanbul Portrait 5,0★",
      heading: "Des souvenirs d'Istanbul sans effort, {name}",
      intro:
        "En couple, en solo ou pour une demande en mariage sur un rooftop, notre équipe vous guide naturellement à chaque pose.",
      trustTitle: "Pourquoi nos clients nous adorent",
      trustPoints: [
        "100+ photos originales + retouches éditoriales livrées en 48 heures.",
        "Galerie privée en ligne avec sélection facile et téléchargement HD.",
        "Un petit acompte en ligne suffit — solde réglé sur place.",
      ],
      cta: "Réserver votre date",
    },
    recovery72h: {
      subject: "Un petit cadeau pour votre shooting à Istanbul",
      heading: "Toujours intéressé(e) par {package}, {name} ?",
      intro:
        "Avant que votre date ne soit complète, profitez de ce code promo exclusif directement lors du paiement.",
      calloutTitle: "Réservation rapide en 2 minutes",
      calloutBody:
        "Appliquez le code ci-dessous au moment du paiement pour profiter de votre remise.",
      cta: "Profiter de la remise",
    },
  },
  es: {
    unsubscribeText: "¿Prefieres no recibir más correos de nuestra parte?",
    unsubscribeLink: "Darse de baja en un clic",
    whatsappCta: "Escribir por WhatsApp",
    packagesCta: "Ver paquetes y disponibilidad",
    promoLabel: "Tu código de descuento exclusivo",
    travelWelcome: {
      subject: "Tu guía gratis de fotos en Estambul + código de descuento",
      heading: "¡Hola {name}, bienvenido/a a Estambul!",
      intro:
        "Gracias por solicitar nuestra guía de mejores lugares y horarios de amanecer para fotos en Estambul sin multitudes:",
      guideTitle: "Top 5 lugares en Estambul durante la hora dorada",
      spots: [
        "06:30 – 07:45 · Sultanahmet y Santa Sofía — Luz cálida y plazas vacías.",
        "07:45 – 09:00 · Terrazas panorámicas — Vistas al Bósforo, vestido volador y gaviotas.",
        "09:00 – 10:30 · Torre de Gálata y callejuelas — Encanto europeo y otomano.",
        "15:30 – 17:00 · Casas de colores en Balat — Fachadas vibrantes y cafés.",
        "17:00 – Atardecer · Mezquita de Ortaköy y Bósforo — Brillo mágico frente al mar.",
      ],
      cta: "Ver paquetes de fotos",
    },
    travelNoDate3d: {
      subject: "¿Cuándo viajas a Estambul? Planeemos tu hora dorada",
      heading: "Una pregunta rápida sobre tu viaje a Estambul, {name}",
      intro:
        "¡Esperamos que nuestra guía de fotos en Estambul te haya dado buenas ideas! Notamos que todavía no agregaste tu fecha estimada de llegada. Si ya tienes fechas aproximadas o quieres consejos sobre ubicaciones y vestuario, responde a este correo o añade tu fecha abajo.",
      highlightTitle: "¿Por qué añadir tu fecha de viaje?",
      highlightBody:
        "Conociendo tu semana de llegada, te enviamos la mejor ventana de luz al amanecer, revisamos disponibilidad real en terrazas y apartamos tu horario sin depósito inicial.",
      replyHint:
        "¿Aún no tienes fecha exacta? Responde a este correo o escríbenos por WhatsApp — somos fotógrafos locales en Estambul y estaremos encantados de ayudarte.",
      cta: "Añadir mi fecha de viaje",
    },
    travel14d: {
      subject: "Faltan 2 semanas para Estambul — asegura tu amanecer",
      heading: "¡Tu viaje a Estambul está a 2 semanas, {name}!",
      intro:
        "Los horarios de mañana (06:30 – 09:30) se agotan primero por su luz limpia y cero multitudes. Reserva tu fecha preferida hoy.",
      highlightTitle: "Qué incluye cada sesión",
      highlightBody:
        "Fotógrafo profesional local, guía de poses, 100+ fotos originales y fotos editadas en tu galería privada en 48 horas.",
      cta: "Ver disponibilidad en vivo",
    },
    travel3d: {
      subject: "¿Listo/a para Estambul? Horarios disponibles esta semana",
      heading: "¡Ya casi llegas a Estambul, {name}!",
      intro:
        "Aún tenemos algunos huecos al amanecer y atardecer para tus fechas. Reserva en 2 minutos o escríbenos por WhatsApp.",
      highlightTitle: "Garantía flexible por clima",
      highlightBody:
        "Si llueve o se retrasa tu vuelo, ajustamos el horario sin complicaciones.",
      cta: "Reservar mi sesión ahora",
    },
    recovery1h: {
      subject: "¿Sigues planeando tu sesión de fotos en Estambul?",
      heading: "Hola {name}, guardamos los detalles de tu sesión",
      intro:
        "Vimos que empezaste a reservar {package} para el {date}. Si tienes dudas sobre ubicaciones o vestuario, responde a este correo y te ayudamos al instante.",
      calloutTitle: "¿Necesitas un horario a medida?",
      calloutBody:
        "Escríbenos por WhatsApp y adaptamos la ruta cerca de tu hotel.",
      cta: "Completar mi reserva",
    },
    recovery24h: {
      subject: "Por qué los viajeros califican Istanbul Portrait con 5.0★",
      heading: "Recuerdos inolvidables en Estambul sin estrés, {name}",
      intro:
        "Ya sea en pareja, viajando solo/a o planeando una pedida de mano en terraza, te guiamos naturalmente en cada pose.",
      trustTitle: "Por qué nos eligen",
      trustPoints: [
        "100+ fotos originales + edición profesional entregada en 48 horas.",
        "Galería privada online para elegir tus favoritas y descargar en alta resolución.",
        "Solo un pequeño depósito online asegura tu fecha — el resto en persona.",
      ],
      cta: "Reservar tu fecha",
    },
    recovery72h: {
      subject: "Un regalo especial para tu sesión de fotos en Estambul",
      heading: "¿Todavía pensando en {package}, {name}?",
      intro:
        "Antes de que se ocupe tu fecha preferida, aquí tienes un código promocional exclusivo para aplicar en el pago.",
      calloutTitle: "Reserva rápida en 2 minutos",
      calloutBody:
        "Introduce el código de abajo al finalizar la reserva para obtener tu descuento inmediato.",
      cta: "Aplicar descuento y reservar",
    },
  },
  ro: {
    unsubscribeText: "Nu mai dorești să primești e-mailuri promoționale?",
    unsubscribeLink: "Dezabonează-te cu un click",
    whatsappCta: "Scrie pe WhatsApp",
    packagesCta: "Vezi pachetele & disponibilitatea",
    promoLabel: "Codul tău exclusiv de reducere",
    travelWelcome: {
      subject: "Ghidul tău gratuit de locații foto în Istanbul + reducere",
      heading: "Salut {name}, bun venit în Istanbul!",
      intro:
        "Îți mulțumim că ai descărcat ghidul nostru cu cele mai bune locuri și ore de răsărit din Istanbul fără aglomerație:",
      guideTitle: "Top 5 locații Golden Hour în Istanbul",
      spots: [
        "06:30 – 07:45 · Sultanahmet & Hagia Sophia — Lumină caldă, zero aglomerație.",
        "07:45 – 09:00 · Terase panoramice — Vedere la Bosfor, rochie lungă și pescăruși.",
        "09:00 – 10:30 · Turnul Galata & străduțe pietruite — Farmec european-otoman.",
        "15:30 – 17:00 · Casele colorate din Balat — Fațade pastelate și cafenele.",
        "17:00 – Apus · Moscheea Ortaköy & Bosfor — Lumină magică la malul apei.",
      ],
      cta: "Vezi pachetele foto",
    },
    travelNoDate3d: {
      subject: "Când ajungi la Istanbul? Hai să planificăm ședința foto",
      heading: "O scurtă întrebare despre călătoria ta la Istanbul, {name}",
      intro:
        "Sperăm că ghidul nostru foto pentru Istanbul ți-a oferit idei grozave! Am observat că nu ai adăugat încă data estimată de sosire. Dacă ai deja o perioadă în minte sau vrei recomandări despre locații și ținute, răspunde-ne direct sau adaugă data mai jos.",
      highlightTitle: "De ce merită să adaugi data călătoriei?",
      highlightBody:
        "Cunoscând săptămâna în care vii, îți trimitem exact orele ideale de răsărit, verificăm disponibilitatea pe terase și putem rezerva slotul dorit fără avans.",
      replyHint:
        "Nu ai încă datele exacte? Răspunde pur și simplu la acest e-mail sau scrie-ne pe WhatsApp — echipa noastră locală din Istanbul te ajută cu drag.",
      cta: "Adaugă data călătoriei mele",
    },
    travel14d: {
      subject: "2 săptămâni până la Istanbul — rezervă ora de răsărit",
      heading: "Călătoria ta la Istanbul e peste 2 săptămâni, {name}!",
      intro:
        "Intervalele de dimineață (06:30 – 09:30) se ocupă primele datorită luminii perfecte și lipsei mulțimii. Rezervă-ți data preferată acum.",
      highlightTitle: "Ce include fiecare ședință",
      highlightBody:
        "Fotograf profesionist local, ghidare la poze, 100+ fotografii brute și fotografii editate în galeria ta privată în 48 de ore.",
      cta: "Verifică disponibilitatea live",
    },
    travel3d: {
      subject: "Gata de Istanbul? Locuri libere săptămâna aceasta",
      heading: "Aproape ai ajuns la Istanbul, {name}!",
      intro:
        "Mai avem câteva intervale libere la răsărit și apus în perioada sosirii tale. Rezervă online în 2 minute sau scrie-ne pe WhatsApp.",
      highlightTitle: "Garanție flexibilă pentru vreme",
      highlightBody:
        "În caz de ploaie sau întârziere de zbor, reprogramăm fără costuri.",
      cta: "Rezervă ședința acum",
    },
    recovery1h: {
      subject: "Încă plănuiești ședința foto în Istanbul?",
      heading: "Salut {name}, ți-am păstrat detaliile",
      intro:
        "Am observat că ai început rezervarea pentru {package} pe data de {date}. Dacă ai întrebări despre locații sau ținute, răspunde la acest e-mail.",
      calloutTitle: "Vrei un program personalizat?",
      calloutBody:
        "Scrie-ne pe WhatsApp și adaptăm traseul în funcție de hotelul tău.",
      cta: "Finalizează rezervarea",
    },
    recovery24h: {
      subject: "De ce turiștii oferă 5.0★ lui Istanbul Portrait",
      heading: "Amintiri de neuitat din Istanbul fără griji, {name}",
      intro:
        "Fie că sunteți un cuplu, călătorești solo sau pregătești o cerere în căsătorie pe terasă, te ghidăm natural la fiecare cadru.",
      trustTitle: "De ce ne aleg clienții",
      trustPoints: [
        "100+ poze originale + fotografii retușate profesional în 48 de ore.",
        "Galerie privată online cu selecție rapidă și descărcare full-res.",
        "Doar un mic avans online blochează data — restul se achită la întâlnire.",
      ],
      cta: "Rezervă data preferată",
    },
    recovery72h: {
      subject: "Un mic cadou pentru ședința ta foto din Istanbul",
      heading: "Te mai gândești la {package}, {name}?",
      intro:
        "Înainte să se ocupe data dorită, folosește acest cod promoțional exclusiv direct la checkout.",
      calloutTitle: "Rezervare în 2 minute",
      calloutBody:
        "Aplică codul de mai jos pe pagina de checkout pentru reducere instantă.",
      cta: "Folosește reducerea & rezervă",
    },
  },
  tr: {
    unsubscribeText: "Artık pazarlama e-postaları almak istemiyor musunuz?",
    unsubscribeLink: "Tek tıkla abonelikten çık",
    whatsappCta: "WhatsApp'tan Yazın",
    packagesCta: "Paketleri & Müsaitliği İncele",
    promoLabel: "Size Özel İndirim Kodunuz",
    travelWelcome: {
      subject: "Ücretsiz İstanbul Fotoğraf Rehberiniz + Özel İndirim Kodu",
      heading: "Merhaba {name}, İstanbul'a hoş geldiniz!",
      intro:
        "İstanbul'un en iyi fotoğraf noktaları ve kalabalıksız gün doğumu saatleri rehberimizi indirdiğiniz için teşekkürler:",
      guideTitle: "İstanbul'da En İyi 5 Altın Saat Lokasyonu",
      spots: [
        "06:30 – 07:45 · Sultanahmet & Ayasofya — Kalabalıksız ve yumuşak sabah ışığı.",
        "07:45 – 09:00 · Tarihi Teraslar — Boğaz manzarası, uçuşan elbise ve martılar.",
        "09:00 – 10:30 · Galata Kulesi & Sokakları — Zamansız tarihi kareler.",
        "15:30 – 17:00 · Balat Renkli Evler — Canlı pastel sokaklar ve kafeler.",
        "17:00 – Gün Batımı · Ortaköy Camii & Boğaz Köprüsü — Büyülü gün batımı.",
      ],
      cta: "Çekim Paketlerini İncele",
    },
    travelNoDate3d: {
      subject: "İstanbul seyahatiniz ne zaman? Birlikte planlayalım",
      heading: "İstanbul planınız hakkında kısa bir soru, {name}",
      intro:
        "İstanbul Fotoğraf Rehberimizin size ilham verdiğini umuyoruz! Henüz seyahat tarihinizi sisteme eklemediğinizi fark ettik. Aklınızda yaklaşık tarihler varsa ya da lokasyon, kıyafet ve ışık saatleri hakkında danışmak isterseniz bu maile yanıt verebilir veya tarihinizi aşağıdan kolayca ekleyebilirsiniz.",
      highlightTitle: "Seyahat Tarihinizi Neden Paylaşmalısınız?",
      highlightBody:
        "Geliş haftanızı bildiğimizde size o dönemin en ideal gün doğumu saatlerini paylaşabilir, teras müsaitliğini kontrol edebilir ve 0€ ön ödeme ile yerinizi önceden ayırabiliriz.",
      replyHint:
        "Tarihleriniz henüz kesinleşmedi mi? Hiç sorun değil — bu e-postayı yanıtlayın veya WhatsApp'tan bize yazın, İstanbul'daki fotoğrafçı ekibimizle birlikte planlayalım.",
      cta: "Seyahat Tarihimi Ekle",
    },
    travel14d: {
      subject:
        "İstanbul seyahatinize 2 hafta kaldı — gün doğumu saatinizi ayırtın",
      heading: "İstanbul seyahatinize 2 hafta kaldı, {name}!",
      intro:
        "Sabah altın saat aralıkları (06:30 – 09:30) kalabalıksız olduğu için en hızlı dolan saatlerdir. İstediğiniz tarihi şimdiden sabitleyin.",
      highlightTitle: "Her Çekimde Neler Dahil?",
      highlightBody:
        "Profesyonel yerel fotoğrafçı, poz yönlendirmesi, 100+ ham fotoğraf ve 48 saat içinde özel online galerinizde teslim edilen profesyonel retouch kareler.",
      cta: "Canlı Müsaitliği Kontrol Et",
    },
    travel3d: {
      subject: "İstanbul'a hazır mısınız? Bu hafta son dakika çekim saatleri",
      heading: "İstanbul'a çok az kaldı, {name}!",
      intro:
        "Geliş tarihiniz civarında birkaç sabah ve gün batımı saatimiz hâlâ müsait. 2 dakikada online rezervasyon yapabilir veya WhatsApp'tan anında teyit alabilirsiniz.",
      highlightTitle: "Esnek Hava Durumu Garantisi",
      highlightBody:
        "Yağmur veya uçuş gecikmesi durumunda çekim saatinizi ücretsiz olarak yeniden planlıyoruz.",
      cta: "Çekiminizi Şimdi Ayırtın",
    },
    recovery1h: {
      subject: "İstanbul fotoğraf çekiminizi hâlâ planlıyor musunuz?",
      heading: "Merhaba {name}, seçiminizi sizin için sakladık",
      intro:
        "{date} tarihi için {package} rezervasyonuna başladığınızı ancak tamamlamadığınızı fark ettik. Lokasyon, kıyafet veya saat konusunda sorunuz varsa bu maile yanıt verebilirsiniz.",
      calloutTitle: "Özel Saat veya Rota mı İstiyorsunuz?",
      calloutBody:
        "WhatsApp'tan yazın; otelinize ve programınıza göre rotayı birlikte planlayalım.",
      cta: "Rezervasyonu Tamamla",
    },
    recovery24h: {
      subject: "Misafirler neden Istanbul Portrait'e 5.0★ veriyor?",
      heading: "İstanbul anılarınızı zahmetsizce ölümsüzleştirin, {name}",
      intro:
        "Çift, solo ya da sürpriz evlilik teklifi çekimi — fotoğrafçılarımız her pozda sizi doğal şekilde yönlendirir.",
      trustTitle: "Neden Bizi Tercih Ediyorlar?",
      trustPoints: [
        "100+ orijinal fotoğraf + 48 saat içinde profesyonel retouch teslimi.",
        "Özel online galeri ile tek tıkla favori seçimi ve tam çözünürlüklü indirme.",
        "Sadece küçük bir online kapora ile tarihiniz kesinleşir, kalanı çekim günü ödenir.",
      ],
      cta: "Tarihinizi Ayırtın",
    },
    recovery72h: {
      subject: "İstanbul fotoğraf çekiminiz için küçük bir hediye",
      heading: "{package} paketini hâlâ düşünüyor musunuz, {name}?",
      intro:
        "Tercih ettiğiniz tarih dolmadan önce ödeme ekranında anında kullanabileceğiniz özel indirim kodunuz aşağıda.",
      calloutTitle: "2 Dakikada Hızlı Rezervasyon",
      calloutBody:
        "Ödeme sayfasında aşağıdaki kodu girerek çekiminizde anında indirim kazanın.",
      cta: "İndirimi Kullan & Rezervasyon Yap",
    },
  },
};

export interface SendMarketingDripParams {
  email: string;
  firstName?: string | null;
  locale?: string | null;
  campaignKey: MarketingCampaignKey;
  settings: SiteSettings;
  packageName?: string | null;
  targetDate?: string | null;
  promoCode?: string | null;
  promoPercentage?: number | null;
}

export async function sendMarketingDripEmail(
  params: SendMarketingDripParams,
): Promise<{ emailId: string | null; subject: string }> {
  const {
    email,
    firstName,
    campaignKey,
    settings,
    packageName,
    targetDate,
    promoCode,
    promoPercentage,
  } = params;

  const apiKey = settings.resend_api_key || process.env.RESEND_API_KEY;
  if (!apiKey || apiKey === "demo-resend-key") {
    throw new Error("Resend API key is not configured");
  }

  const locale = resolveLocale(params.locale);
  const urlLocale = resolveUrlLocale(locale);
  const copy = COPY[locale] || COPY.en;
  const colors = getEmailColors(settings);
  const detailsBg = settings.color_mode === "dark" ? "#1e1e24" : "#fafafa";
  const baseUrl = getEmailBaseUrl(settings);
  const packagesUrl = getLocalizedPaths("/packages", baseUrl).canonical(
    urlLocale,
  );
  const addDateParams = new URLSearchParams({
    email: email.trim().toLowerCase(),
    set_date: "1",
  });
  if (firstName?.trim()) {
    addDateParams.set("name", firstName.trim());
  }
  const addDateUrl = `${baseUrl}/${urlLocale}/istanbul-photo-guide?${addDateParams.toString()}#guide-form`;
  const whatsappClean = (settings.whatsapp_number || "+905367093724").replace(
    /[^\d]/g,
    "",
  );
  const unsubscribeUrl = buildUnsubscribeUrl(email, locale, settings);

  const safeName = escapeHtml(
    firstName?.trim() || (locale === "tr" ? "Değerli Misafirimiz" : "Traveler"),
  );
  const safePackage = escapeHtml(
    packageName?.trim() || "your Istanbul photoshoot",
  );
  const safeDate = escapeHtml(targetDate?.trim() || "your upcoming trip");

  const interpolate = (str: string) =>
    str
      .replace(/\{name\}/g, safeName)
      .replace(/\{package\}/g, safePackage)
      .replace(/\{date\}/g, safeDate);

  const promoBlock =
    promoCode && promoPercentage
      ? `
      <div style="background-color: ${colors.background}; border: 1px dashed ${colors.primary}; padding: 22px; border-radius: 12px; margin: 26px 0; text-align: center;">
        <p style="font-size: 13px; text-transform: uppercase; letter-spacing: 0.08em; color: ${colors.textMuted}; margin: 0 0 8px 0;">${copy.promoLabel}</p>
        <div style="font-size: 30px; font-weight: bold; color: ${colors.primary}; letter-spacing: 2px;">${escapeHtml(promoCode)}</div>
        <p style="font-size: 14px; color: #16a34a; margin: 8px 0 0 0; font-weight: 600;">-${promoPercentage}% OFF</p>
      </div>
    `
      : "";

  let subject = "";
  let bodyContent = "";
  let ctaLabel = copy.packagesCta;
  let primaryCtaUrl = packagesUrl;

  if (campaignKey === "travel_welcome") {
    const c = copy.travelWelcome;
    subject = c.subject;
    ctaLabel = c.cta;
    const rows = c.spots
      .map(
        (spot, idx) => `
      <tr>
        <td style="padding: 10px 0; ${idx < c.spots.length - 1 ? `border-bottom: 1px solid ${colors.border};` : ""} font-size: 14px; line-height: 1.55; color: ${colors.text};">
          <span style="color: ${colors.primary}; font-weight: bold; margin-right: 8px;">•</span>${escapeHtml(spot)}
        </td>
      </tr>`,
      )
      .join("");
    bodyContent = `
      <h2 style="color: ${colors.text}; margin-top: 0; font-size: 24px;">${interpolate(c.heading)}</h2>
      <p style="font-size: 16px; line-height: 1.65; color: ${colors.textMuted};">${interpolate(c.intro)}</p>
      <div style="border: 1px solid ${colors.border}; padding: 20px 24px; border-radius: 12px; margin: 24px 0; background-color: ${detailsBg};">
        <h3 style="color: ${colors.primary}; margin: 0 0 12px 0; font-size: 15px; text-transform: uppercase; letter-spacing: 0.04em;">${escapeHtml(c.guideTitle)}</h3>
        <table width="100%" border="0" cellspacing="0" cellpadding="0">${rows}</table>
      </div>
      ${promoBlock}
    `;
  } else if (campaignKey === "travel_nodate_3d") {
    const c = copy.travelNoDate3d;
    subject = c.subject;
    ctaLabel = c.cta;
    primaryCtaUrl = addDateUrl;
    bodyContent = `
      <h2 style="color: ${colors.text}; margin-top: 0; font-size: 24px;">${interpolate(c.heading)}</h2>
      <p style="font-size: 16px; line-height: 1.65; color: ${colors.textMuted};">${interpolate(c.intro)}</p>
      <div style="background: ${colors.background}; padding: 20px 24px; border-radius: 12px; margin: 24px 0; border-left: 4px solid ${colors.primary};">
        <h4 style="color: ${colors.primary}; margin: 0 0 6px 0; font-size: 16px;">${escapeHtml(c.highlightTitle)}</h4>
        <p style="margin: 0; color: ${colors.textMuted}; font-size: 14px; line-height: 1.55;">${escapeHtml(c.highlightBody)}</p>
      </div>
      <p style="font-size: 14px; line-height: 1.6; color: ${colors.textMuted}; margin: 16px 0 0 0;">${escapeHtml(c.replyHint)}</p>
    `;
  } else if (campaignKey === "travel_14d") {
    const c = copy.travel14d;
    subject = c.subject;
    ctaLabel = c.cta;
    bodyContent = `
      <h2 style="color: ${colors.text}; margin-top: 0; font-size: 24px;">${interpolate(c.heading)}</h2>
      <p style="font-size: 16px; line-height: 1.65; color: ${colors.textMuted};">${interpolate(c.intro)}</p>
      <div style="background: ${colors.background}; padding: 20px 24px; border-radius: 12px; margin: 26px 0; border-left: 4px solid ${colors.primary};">
        <h4 style="color: ${colors.primary}; margin: 0 0 6px 0; font-size: 16px;">${escapeHtml(c.highlightTitle)}</h4>
        <p style="margin: 0; color: ${colors.textMuted}; font-size: 14px; line-height: 1.55;">${escapeHtml(c.highlightBody)}</p>
      </div>
      ${promoBlock}
    `;
  } else if (campaignKey === "travel_3d") {
    const c = copy.travel3d;
    subject = c.subject;
    ctaLabel = c.cta;
    bodyContent = `
      <h2 style="color: ${colors.text}; margin-top: 0; font-size: 24px;">${interpolate(c.heading)}</h2>
      <p style="font-size: 16px; line-height: 1.65; color: ${colors.textMuted};">${interpolate(c.intro)}</p>
      <div style="background: ${colors.background}; padding: 20px 24px; border-radius: 12px; margin: 26px 0; border-left: 4px solid ${colors.primary};">
        <h4 style="color: ${colors.primary}; margin: 0 0 6px 0; font-size: 16px;">${escapeHtml(c.highlightTitle)}</h4>
        <p style="margin: 0; color: ${colors.textMuted}; font-size: 14px; line-height: 1.55;">${escapeHtml(c.highlightBody)}</p>
      </div>
      ${promoBlock}
    `;
  } else if (campaignKey === "recovery_1h") {
    const c = copy.recovery1h;
    subject = c.subject;
    ctaLabel = c.cta;
    bodyContent = `
      <h2 style="color: ${colors.text}; margin-top: 0; font-size: 24px;">${interpolate(c.heading)}</h2>
      <p style="font-size: 16px; line-height: 1.65; color: ${colors.textMuted};">${interpolate(c.intro)}</p>
      <div style="background: ${colors.background}; padding: 20px 24px; border-radius: 12px; margin: 26px 0; border-left: 4px solid ${colors.primary};">
        <h4 style="color: ${colors.primary}; margin: 0 0 6px 0; font-size: 16px;">${escapeHtml(c.calloutTitle)}</h4>
        <p style="margin: 0; color: ${colors.textMuted}; font-size: 14px; line-height: 1.55;">${escapeHtml(c.calloutBody)}</p>
      </div>
    `;
  } else if (campaignKey === "recovery_24h") {
    const c = copy.recovery24h;
    subject = c.subject;
    ctaLabel = c.cta;
    const rows = c.trustPoints
      .map(
        (point, idx) => `
      <tr>
        <td style="padding: 10px 0; ${idx < c.trustPoints.length - 1 ? `border-bottom: 1px solid ${colors.border};` : ""} font-size: 14px; line-height: 1.55; color: ${colors.text};">
          <span style="color: ${colors.primary}; font-weight: bold; margin-right: 8px;">✓</span>${escapeHtml(point)}
        </td>
      </tr>`,
      )
      .join("");
    bodyContent = `
      <h2 style="color: ${colors.text}; margin-top: 0; font-size: 24px;">${interpolate(c.heading)}</h2>
      <p style="font-size: 16px; line-height: 1.65; color: ${colors.textMuted};">${interpolate(c.intro)}</p>
      <div style="border: 1px solid ${colors.border}; padding: 20px 24px; border-radius: 12px; margin: 24px 0; background-color: ${detailsBg};">
        <h3 style="color: ${colors.primary}; margin: 0 0 12px 0; font-size: 15px; text-transform: uppercase; letter-spacing: 0.04em;">${escapeHtml(c.trustTitle)}</h3>
        <table width="100%" border="0" cellspacing="0" cellpadding="0">${rows}</table>
      </div>
    `;
  } else {
    const c = copy.recovery72h;
    subject = c.subject;
    ctaLabel = c.cta;
    bodyContent = `
      <h2 style="color: ${colors.text}; margin-top: 0; font-size: 24px;">${interpolate(c.heading)}</h2>
      <p style="font-size: 16px; line-height: 1.65; color: ${colors.textMuted};">${interpolate(c.intro)}</p>
      ${promoBlock}
      <div style="background: ${colors.background}; padding: 20px 24px; border-radius: 12px; margin: 24px 0; border-left: 4px solid ${colors.primary};">
        <h4 style="color: ${colors.primary}; margin: 0 0 6px 0; font-size: 16px;">${escapeHtml(c.calloutTitle)}</h4>
        <p style="margin: 0; color: ${colors.textMuted}; font-size: 14px; line-height: 1.55;">${escapeHtml(c.calloutBody)}</p>
      </div>
    `;
  }

  const fullContent = `
    ${bodyContent}
    <div style="text-align: center; margin: 32px 0;">
      <a href="${primaryCtaUrl}" style="display: inline-block; background-color: ${colors.primary}; color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 15px; margin: 4px 6px;">
        ${escapeHtml(ctaLabel)}
      </a>
      <a href="https://wa.me/${whatsappClean}" style="display: inline-block; background-color: ${detailsBg}; color: ${colors.text}; border: 1px solid ${colors.border}; padding: 13px 22px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 15px; margin: 4px 6px;">
        ${escapeHtml(copy.whatsappCta)}
      </a>
    </div>
    <div style="text-align: center; margin-top: 30px; padding-top: 18px; border-top: 1px solid ${colors.border};">
      <p style="color: ${colors.textMuted}; font-size: 12px; margin: 0;">
        ${escapeHtml(copy.unsubscribeText)}
        <a href="${unsubscribeUrl}" style="color: ${colors.primary}; text-decoration: underline; margin-left: 4px;">${escapeHtml(copy.unsubscribeLink)}</a>
      </p>
    </div>
  `;

  const html = renderEmailLayout(fullContent, subject, urlLocale, settings);
  const resend = new Resend(apiKey);
  const fromEmail = settings.contact_email || "info@istanbulportrait.com";
  const fromName = settings.site_name || "Istanbul Portrait";

  const { data, error } = await resend.emails.send({
    from: `${fromName} <${fromEmail}>`,
    to: [email.trim().toLowerCase()],
    replyTo: fromEmail,
    subject,
    html,
    headers: {
      "List-Unsubscribe": `<${unsubscribeUrl}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      "X-IstanbulPortrait-Auto": `marketing-${campaignKey}`,
    },
  });

  if (error) {
    throw new Error(`Resend marketing email failed: ${error.message}`);
  }

  return {
    emailId: data?.id || null,
    subject,
  };
}
