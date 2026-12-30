"use client";

import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Compass,
  Loader2,
  Mail,
} from "lucide-react";
import { useLocale } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const GUIDE_COPY: Record<
  string,
  {
    badge: string;
    title: string;
    subtitle: string;
    firstName: string;
    emailPlaceholder: string;
    travelDateLabel: string;
    consentLabel: string;
    cta: string;
    successTitle: string;
    successDesc: string;
  }
> = {
  en: {
    badge: "Free Istanbul Photo Guide + Discount",
    title: "Planning Your Trip to Istanbul?",
    subtitle:
      "Get our photographers' Top 5 Crowd-Free Sunrise Spots & Golden-Hour Timing Guide plus an instant discount code — tailored to your arrival date.",
    firstName: "First name",
    emailPlaceholder: "Your email address",
    travelDateLabel: "Planned Istanbul arrival date (optional)",
    consentLabel:
      "Yes, send me the free guide, discount code, and helpful reminders before my Istanbul trip (unsubscribe anytime).",
    cta: "Send My Free Guide",
    successTitle: "Your Istanbul Photo Guide is on its way!",
    successDesc:
      "Check your inbox for the top sunrise spots and your exclusive promo code.",
  },
  ru: {
    badge: "Бесплатный фотогид по Стамбулу + скидка",
    title: "Планируете поездку в Стамбул?",
    subtitle:
      "Получите гид наших фотографов по 5 лучшим локациям без толп на рассвете и персональный промокод к дате вашего прилёта.",
    firstName: "Имя",
    emailPlaceholder: "Ваш e-mail",
    travelDateLabel: "Дата прилёта в Стамбул (необязательно)",
    consentLabel:
      "Да, отправьте мне бесплатный гид, промокод и полезные напоминания перед поездкой (отписка в 1 клик).",
    cta: "Получить гид бесплатно",
    successTitle: "Ваш фотогид уже в пути!",
    successDesc:
      "Проверьте почту — там лучшие локации Стамбула и ваш промокод.",
  },
  de: {
    badge: "Kostenloser Istanbul Foto-Guide + Rabatt",
    title: "Planen Sie Ihre Reise nach Istanbul?",
    subtitle:
      "Erhalten Sie unseren Top-5-Sonnenaufgangs-Guide ohne Menschenmassen plus einen exklusiven Rabattcode — passend zu Ihrem Reisedatum.",
    firstName: "Vorname",
    emailPlaceholder: "Ihre E-Mail-Adresse",
    travelDateLabel: "Geplantes Ankunftsdatum in Istanbul (optional)",
    consentLabel:
      "Ja, senden Sie mir den kostenlosen Guide, den Rabattcode und Tipps vor meiner Reise (jederzeit abmeldbar).",
    cta: "Kostenlosen Guide senden",
    successTitle: "Ihr Istanbul Foto-Guide ist unterwegs!",
    successDesc:
      "Schauen Sie in Ihr Postfach für die besten Spots und Ihren Rabattcode.",
  },
  fr: {
    badge: "Guide Photo Istanbul Gratuit + Remise",
    title: "Vous préparez votre voyage à Istanbul ?",
    subtitle:
      "Recevez le guide de nos photographes (Top 5 des spots sans foule au lever du soleil) + un code promo adapté à votre date d'arrivée.",
    firstName: "Prénom",
    emailPlaceholder: "Votre adresse e-mail",
    travelDateLabel: "Date d'arrivée prévue à Istanbul (optionnel)",
    consentLabel:
      "Oui, envoyez-moi le guide gratuit, mon code promo et des rappels utiles avant mon voyage (désinscription en 1 clic).",
    cta: "Recevoir mon guide gratuit",
    successTitle: "Votre guide photo Istanbul arrive !",
    successDesc:
      "Vérifiez votre boîte de réception pour les meilleurs spots et votre code promo.",
  },
  es: {
    badge: "Guía Gratis de Fotos en Estambul + Descuento",
    title: "¿Planeas tu viaje a Estambul?",
    subtitle:
      "Recibe la guía de nuestros fotógrafos con los 5 mejores lugares sin multitudes al amanecer + un código de descuento para tu fecha de viaje.",
    firstName: "Nombre",
    emailPlaceholder: "Tu correo electrónico",
    travelDateLabel: "Fecha prevista de llegada a Estambul (opcional)",
    consentLabel:
      "Sí, envíame la guía gratuita, el código de descuento y recordatorios útiles antes de mi viaje (baja en 1 clic).",
    cta: "Enviar mi guía gratis",
    successTitle: "¡Tu guía de fotos en Estambul va en camino!",
    successDesc:
      "Revisa tu correo para ver los mejores lugares y tu código de descuento.",
  },
  ro: {
    badge: "Ghid Foto Istanbul Gratuit + Reducere",
    title: "Îți planifici călătoria la Istanbul?",
    subtitle:
      "Primește ghidul fotografilor noștri cu Top 5 locații fără aglomerație la răsărit + un cod de reducere adaptat datei tale de sosire.",
    firstName: "Prenume",
    emailPlaceholder: "Adresa ta de e-mail",
    travelDateLabel: "Data estimată de sosire în Istanbul (opțional)",
    consentLabel:
      "Da, trimite-mi ghidul gratuit, codul de reducere și sfaturi utile înainte de călătorie (dezabonare cu 1 click).",
    cta: "Trimite ghidul gratuit",
    successTitle: "Ghidul tău foto pentru Istanbul este pe drum!",
    successDesc:
      "Verifică inbox-ul pentru cele mai bune locații și codul tău promoțional.",
  },
};

export function TravelGuideLeadMagnet({
  contextSlug,
  className = "",
}: {
  contextSlug?: string;
  className?: string;
}) {
  const locale = useLocale();
  const copy = GUIDE_COPY[locale] || GUIDE_COPY.en;

  const [firstName, setFirstName] = useState("");
  const [email, setEmail] = useState("");
  const [travelDate, setTravelDate] = useState("");
  const [consent, setConsent] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const todayIso = new Date().toISOString().slice(0, 10);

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

      setIsSuccess(true);
      toast.success(copy.successTitle);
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
      className={`overflow-hidden rounded-2xl border-border/70 bg-card shadow-[var(--shadow-sm)] ${className}`}
    >
      <CardContent className="p-6 sm:p-8">
        {isSuccess ? (
          <div className="flex flex-col items-center justify-center py-6 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-primary/15 flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6 text-primary" />
            </div>
            <h3 className="text-xl font-serif font-normal text-foreground">
              {copy.successTitle}
            </h3>
            <p className="text-sm text-muted-foreground max-w-md">
              {copy.successDesc}
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="space-y-2">
              <p className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-widest text-primary">
                <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{copy.badge}</span>
              </p>
              <h3 className="text-2xl font-serif font-normal text-foreground tracking-tight">
                {copy.title}
              </h3>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-2xl">
                {copy.subtitle}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <div className="space-y-1">
                  <span className="block text-[11px] font-medium text-muted-foreground sm:sr-only">
                    {copy.firstName}
                  </span>
                  <Input
                    type="text"
                    autoComplete="given-name"
                    placeholder={copy.firstName}
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    disabled={isLoading}
                    className="h-11 bg-background"
                  />
                </div>
                <div className="space-y-1">
                  <span className="block text-[11px] font-medium text-muted-foreground sm:sr-only">
                    {copy.emailPlaceholder}
                  </span>
                  <div className="relative">
                    <Input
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
                      className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <span className="block text-[11px] font-medium text-muted-foreground truncate">
                    {copy.travelDateLabel}
                  </span>
                  <div className="relative">
                    <Input
                      type="date"
                      min={todayIso}
                      aria-label={copy.travelDateLabel}
                      title={copy.travelDateLabel}
                      value={travelDate}
                      onChange={(e) => setTravelDate(e.target.value)}
                      disabled={isLoading}
                      className="h-11 pl-10 bg-background"
                    />
                    <Calendar
                      aria-hidden="true"
                      className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <label className="flex items-start gap-2.5 text-xs text-muted-foreground cursor-pointer select-none max-w-xl">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    required
                    className="mt-0.5 rounded border-input accent-primary"
                  />
                  <span>{copy.consentLabel}</span>
                </label>

                <Button
                  type="submit"
                  disabled={isLoading || !email || !consent}
                  className="rounded-full h-11 px-6 shrink-0"
                >
                  {isLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      {copy.cta}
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
