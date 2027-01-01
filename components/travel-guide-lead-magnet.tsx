"use client";

import {
  ArrowRight,
  CalendarCheck2,
  CheckCircle2,
  Compass,
  Loader2,
  Mail,
} from "lucide-react";
import { useLocale } from "next-intl";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { TravelDatePicker } from "@/components/travel-date-picker";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

const GUIDE_COPY: Record<
  string,
  {
    badge: string;
    title: string;
    subtitle: string;
    setDateTitle: string;
    setDateSubtitle: string;
    setDateCta: string;
    firstName: string;
    emailPlaceholder: string;
    travelDateLabel: string;
    travelDatePlaceholder: string;
    clearDateLabel: string;
    consentLabel: string;
    cta: string;
    successTitle: string;
    successDesc: string;
    dateUpdatedTitle: string;
    dateUpdatedDesc: string;
  }
> = {
  en: {
    badge: "Free Istanbul Photo Guide + Discount",
    title: "Planning Your Trip to Istanbul?",
    subtitle:
      "Get our photographers' Top 5 Crowd-Free Sunrise Spots & Golden-Hour Timing Guide plus an instant discount code — tailored to your arrival date.",
    setDateTitle: "Add Your Istanbul Arrival Date",
    setDateSubtitle:
      "Pick your planned arrival date below so we can send you tailored sunrise timing tips and check live rooftop availability before your trip.",
    setDateCta: "Save My Travel Date",
    firstName: "First name",
    emailPlaceholder: "Your email address",
    travelDateLabel: "Arrival date (optional)",
    travelDatePlaceholder: "Select arrival date",
    clearDateLabel: "Clear travel date",
    consentLabel:
      "Yes, send me the free guide, discount code, and helpful reminders before my Istanbul trip (unsubscribe anytime).",
    cta: "Send My Free Guide",
    successTitle: "Your Istanbul Photo Guide is on its way!",
    successDesc:
      "Check your inbox for the top sunrise spots and your exclusive promo code.",
    dateUpdatedTitle: "Your Istanbul travel date is saved!",
    dateUpdatedDesc:
      "We'll send you tailored golden-hour tips and availability alerts right before your trip.",
  },
  ru: {
    badge: "Бесплатный фотогид по Стамбулу + скидка",
    title: "Планируете поездку в Стамбул?",
    subtitle:
      "Получите гид наших фотографов по 5 лучшим локациям без толп на рассвете и персональный промокод к дате вашего прилёта.",
    setDateTitle: "Укажите дату прилёта в Стамбул",
    setDateSubtitle:
      "Выберите планируемую дату ниже — мы пришлём идеальные часы рассвета и проверим свободные слоты перед поездкой.",
    setDateCta: "Сохранить дату поездки",
    firstName: "Имя",
    emailPlaceholder: "Ваш e-mail",
    travelDateLabel: "Дата прилёта (необязательно)",
    travelDatePlaceholder: "Выберите дату прилёта",
    clearDateLabel: "Очистить дату",
    consentLabel:
      "Да, отправьте мне бесплатный гид, промокод и полезные напоминания перед поездкой (отписка в 1 клик).",
    cta: "Получить гид бесплатно",
    successTitle: "Ваш фотогид уже в пути!",
    successDesc:
      "Проверьте почту — там лучшие локации Стамбула и ваш промокод.",
    dateUpdatedTitle: "Дата поездки в Стамбул сохранена!",
    dateUpdatedDesc:
      "Перед поездкой мы пришлём вам лучшие часы золотого часа и свободные слоты.",
  },
  de: {
    badge: "Kostenloser Istanbul Foto-Guide + Rabatt",
    title: "Planen Sie Ihre Reise nach Istanbul?",
    subtitle:
      "Erhalten Sie unseren Top-5-Sonnenaufgangs-Guide ohne Menschenmassen plus einen exklusiven Rabattcode — passend zu Ihrem Reisedatum.",
    setDateTitle: "Ihr Istanbul-Ankunftsdatum eintragen",
    setDateSubtitle:
      "Wählen Sie Ihr geplantes Datum, damit wir Ihnen vor Ihrer Reise passende Sonnenaufgangszeiten und freie Termine senden können.",
    setDateCta: "Reisedatum speichern",
    firstName: "Vorname",
    emailPlaceholder: "Ihre E-Mail-Adresse",
    travelDateLabel: "Ankunftsdatum (optional)",
    travelDatePlaceholder: "Ankunftsdatum wählen",
    clearDateLabel: "Datum löschen",
    consentLabel:
      "Ja, senden Sie mir den kostenlosen Guide, den Rabattcode und Tipps vor meiner Reise (jederzeit abmeldbar).",
    cta: "Kostenlosen Guide senden",
    successTitle: "Ihr Istanbul Foto-Guide ist unterwegs!",
    successDesc:
      "Schauen Sie in Ihr Postfach für die besten Spots und Ihren Rabattcode.",
    dateUpdatedTitle: "Ihr Istanbul-Reisedatum wurde gespeichert!",
    dateUpdatedDesc:
      "Vor Ihrer Reise senden wir Ihnen passende Golden-Hour-Tipps und Termininfos.",
  },
  fr: {
    badge: "Guide Photo Istanbul Gratuit + Remise",
    title: "Vous préparez votre voyage à Istanbul ?",
    subtitle:
      "Recevez le guide de nos photographes (Top 5 des spots sans foule au lever du soleil) + un code promo adapté à votre date d'arrivée.",
    setDateTitle: "Ajoutez votre date d'arrivée à Istanbul",
    setDateSubtitle:
      "Sélectionnez votre date ci-dessous pour recevoir nos meilleurs créneaux au lever du soleil et vérifier les disponibilités avant votre départ.",
    setDateCta: "Enregistrer ma date",
    firstName: "Prénom",
    emailPlaceholder: "Votre adresse e-mail",
    travelDateLabel: "Date d'arrivée (optionnel)",
    travelDatePlaceholder: "Choisir une date",
    clearDateLabel: "Effacer la date",
    consentLabel:
      "Oui, envoyez-moi le guide gratuit, mon code promo et des rappels utiles avant mon voyage (désinscription en 1 clic).",
    cta: "Recevoir mon guide gratuit",
    successTitle: "Votre guide photo Istanbul arrive !",
    successDesc:
      "Vérifiez votre boîte de réception pour les meilleurs spots et votre code promo.",
    dateUpdatedTitle: "Votre date de voyage est enregistrée !",
    dateUpdatedDesc:
      "Nous vous enverrons des conseils d'heure dorée et nos disponibilités juste avant votre arrivée.",
  },
  es: {
    badge: "Guía Gratis de Fotos en Estambul + Descuento",
    title: "¿Planeas tu viaje a Estambul?",
    subtitle:
      "Recibe la guía de nuestros fotógrafos con los 5 mejores lugares sin multitudes al amanecer + un código de descuento para tu fecha de viaje.",
    setDateTitle: "Añade tu fecha de llegada a Estambul",
    setDateSubtitle:
      "Elige tu fecha prevista abajo para enviarte horarios ideales al amanecer y disponibilidad real antes de tu viaje.",
    setDateCta: "Guardar mi fecha de viaje",
    firstName: "Nombre",
    emailPlaceholder: "Tu correo electrónico",
    travelDateLabel: "Fecha de llegada (opcional)",
    travelDatePlaceholder: "Elegir fecha de llegada",
    clearDateLabel: "Borrar fecha",
    consentLabel:
      "Sí, envíame la guía gratuita, el código de descuento y recordatorios útiles antes de mi viaje (baja en 1 clic).",
    cta: "Enviar mi guía gratis",
    successTitle: "¡Tu guía de fotos en Estambul va en camino!",
    successDesc:
      "Revisa tu correo para ver los mejores lugares y tu código de descuento.",
    dateUpdatedTitle: "¡Tu fecha de viaje a Estambul está guardada!",
    dateUpdatedDesc:
      "Te enviaremos consejos de hora dorada y disponibilidad justo antes de tu llegada.",
  },
  ro: {
    badge: "Ghid Foto Istanbul Gratuit + Reducere",
    title: "Îți planifici călătoria la Istanbul?",
    subtitle:
      "Primește ghidul fotografilor noștri cu Top 5 locații fără aglomerație la răsărit + un cod de reducere adaptat datei tale de sosire.",
    setDateTitle: "Adaugă data sosirii în Istanbul",
    setDateSubtitle:
      "Selectează data estimată mai jos pentru a primi orele ideale de răsărit și disponibilitatea live înainte de călătorie.",
    setDateCta: "Salvează data călătoriei",
    firstName: "Prenume",
    emailPlaceholder: "Adresa ta de e-mail",
    travelDateLabel: "Data sosirii (opțional)",
    travelDatePlaceholder: "Alege data sosirii",
    clearDateLabel: "Șterge data",
    consentLabel:
      "Da, trimite-mi ghidul gratuit, codul de reducere și sfaturi utile înainte de călătorie (dezabonare cu 1 click).",
    cta: "Trimite ghidul gratuit",
    successTitle: "Ghidul tău foto pentru Istanbul este pe drum!",
    successDesc:
      "Verifică inbox-ul pentru cele mai bune locații și codul tău promoțional.",
    dateUpdatedTitle: "Data călătoriei tale a fost salvată!",
    dateUpdatedDesc:
      "Îți vom trimite recomandări de răsărit și disponibilitatea chiar înainte de sosire.",
  },
};

export function TravelGuideLeadMagnet({
  contextSlug,
  className = "",
  headingLevel = "h3",
}: {
  contextSlug?: string;
  className?: string;
  headingLevel?: "h2" | "h3";
}) {
  const HeadingTag = headingLevel;
  const locale = useLocale();
  const copy = GUIDE_COPY[locale] || GUIDE_COPY.en;

  const [firstName, setFirstName] = useState("");
  const [email, setEmail] = useState("");
  const [travelDate, setTravelDate] = useState("");
  const [consent, setConsent] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [wasDateUpdated, setWasDateUpdated] = useState(false);
  const [isSetDateMode, setIsSetDateMode] = useState(false);

  // Safely read deep-link query params on mount (ISR-safe, no useSearchParams bailout)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const prefillEmail = params.get("email")?.trim() || "";
    const prefillName = params.get("name")?.trim() || "";
    const setDateFlag = params.get("set_date") === "1";

    if (prefillEmail) setEmail(prefillEmail);
    if (prefillName) setFirstName(prefillName);
    if (setDateFlag) setIsSetDateMode(true);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !consent) return;

    setIsLoading(true);
    try {
      const res = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName,
          email,
          locale,
          travelDate,
          leadSource: "travel_guide",
          marketingConsent: consent,
          contextSlug,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to send guide");
      }

      if (!data.dateUpdated) {
        import("@/lib/analytics").then(
          ({ saveUserDataForAdvancedMatching, trackLead }) => {
            saveUserDataForAdvancedMatching({ email, firstName });
            trackLead(
              "travel_guide",
              "Istanbul Travel Guide Lead Magnet",
              0,
              "EUR",
              undefined,
              "travel_guide",
            );
          },
        );
      }

      setWasDateUpdated(Boolean(data.dateUpdated));
      setIsSuccess(true);
      toast.success(
        data.dateUpdated ? copy.dateUpdatedTitle : copy.successTitle,
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "An error occurred. Please retry.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card
      id="guide-form"
      className={`overflow-hidden rounded-2xl border-border/70 bg-card shadow-[var(--shadow-sm)] scroll-mt-24 ${className}`}
    >
      <CardContent className="p-6 sm:p-8">
        {isSuccess ? (
          <div className="flex flex-col items-center justify-center py-6 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-primary/15 flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6 text-primary" />
            </div>
            <HeadingTag className="text-xl font-serif font-normal text-foreground">
              {wasDateUpdated ? copy.dateUpdatedTitle : copy.successTitle}
            </HeadingTag>
            <p className="text-sm text-muted-foreground max-w-md">
              {wasDateUpdated ? copy.dateUpdatedDesc : copy.successDesc}
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="space-y-2">
              <p className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-widest text-primary">
                {isSetDateMode ? (
                  <CalendarCheck2 className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{copy.badge}</span>
              </p>
              <HeadingTag className="text-2xl font-serif font-normal text-foreground tracking-tight">
                {isSetDateMode ? copy.setDateTitle : copy.title}
              </HeadingTag>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-2xl">
                {isSetDateMode ? copy.setDateSubtitle : copy.subtitle}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 items-start">
                <Field className="gap-1.5">
                  <FieldLabel
                    htmlFor="guide-first-name"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    {copy.firstName}
                  </FieldLabel>
                  <Input
                    id="guide-first-name"
                    type="text"
                    autoComplete="given-name"
                    placeholder={copy.firstName}
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    disabled={isLoading}
                    className="h-11 bg-background"
                  />
                </Field>

                <Field className="gap-1.5">
                  <FieldLabel
                    htmlFor="guide-email"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    {copy.emailPlaceholder}
                  </FieldLabel>
                  <div className="relative">
                    <Input
                      id="guide-email"
                      type="email"
                      autoComplete="email"
                      required
                      placeholder={copy.emailPlaceholder}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      disabled={isLoading}
                      className="h-11 pl-10 bg-background"
                    />
                    <Mail
                      aria-hidden="true"
                      className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    />
                  </div>
                </Field>

                <Field className="gap-1.5">
                  <FieldLabel
                    htmlFor="guide-travel-date"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    {copy.travelDateLabel}
                  </FieldLabel>
                  <TravelDatePicker
                    id="guide-travel-date"
                    value={travelDate}
                    onChange={setTravelDate}
                    placeholder={copy.travelDatePlaceholder}
                    ariaLabel={copy.travelDateLabel}
                    clearLabel={copy.clearDateLabel}
                    disabled={isLoading}
                    defaultOpen={isSetDateMode}
                    className={
                      isSetDateMode && !travelDate
                        ? "h-11 border-primary ring-2 ring-primary/20"
                        : "h-11"
                    }
                  />
                </Field>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 pt-1">
                <div className="flex items-start gap-2.5 max-w-xl">
                  <Checkbox
                    id="guide-consent"
                    checked={consent}
                    onCheckedChange={(checked) => setConsent(Boolean(checked))}
                    className="mt-0.5"
                  />
                  <label
                    htmlFor="guide-consent"
                    className="text-xs text-muted-foreground cursor-pointer select-none leading-relaxed"
                  >
                    {copy.consentLabel}
                  </label>
                </div>

                <Button
                  type="submit"
                  disabled={
                    isLoading ||
                    !email ||
                    !consent ||
                    (isSetDateMode && !travelDate)
                  }
                  className="rounded-full h-11 px-6 shrink-0"
                >
                  {isLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      {isSetDateMode ? copy.setDateCta : copy.cta}
                      <ArrowRight className="w-4 h-4 ml-1.5" />
                    </>
                  )}
                </Button>
              </div>
            </form>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
