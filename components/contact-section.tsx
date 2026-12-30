"use client";

import {
  RiFacebookCircleLine as Facebook,
  RiGoogleLine as Google,
  RiInstagramLine as Instagram,
  RiWhatsappLine as WhatsApp,
} from "@remixicon/react";
import { Clock, ExternalLink, Mail, MapPin, Phone } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  CANONICAL_FACEBOOK_URL,
  CANONICAL_INSTAGRAM_URL,
  GOOGLE_BUSINESS_PROFILE_URL,
  normalizeSocialUrl,
} from "@/lib/seo-utils";
import type { PublicSiteSettings, SiteSettings } from "@/lib/settings-service";
import { cn } from "@/lib/utils";
import {
  buildTrackedWhatsAppUrl,
  startWhatsAppSession,
} from "@/lib/whatsapp-attribution";

export function ContactSection({
  settings,
}: {
  settings?: PublicSiteSettings | SiteSettings;
} = {}) {
  const t = useTranslations("contact");
  const tui = useTranslations("ui");
  const locale = useLocale();

  const addressString =
    settings?.address?.[locale] || settings?.address?.en || t("info.location");
  const instagramUrl =
    normalizeSocialUrl(settings?.instagram_url) || CANONICAL_INSTAGRAM_URL;
  const facebookUrl =
    normalizeSocialUrl(settings?.facebook_url) || CANONICAL_FACEBOOK_URL;
  const mapQuery = `${settings?.site_name || "Istanbul Portrait"}, ${addressString}`;
  const mapUrl = `https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&hl=${encodeURIComponent(locale)}&t=&z=15&ie=UTF8&iwloc=&output=embed`;
  const whatsappDigits = (
    settings?.whatsapp_number ||
    settings?.contact_phone ||
    "905367093724"
  ).replace(/[^\d]/g, "");
  const whatsappCtaLabel =
    (
      {
        en: "Chat on WhatsApp (Fastest Reply)",
        de: "Auf WhatsApp schreiben (Schnellste Antwort)",
        fr: "Discuter sur WhatsApp (Réponse rapide)",
        es: "Chatear por WhatsApp (Respuesta rápida)",
        ru: "Написать в WhatsApp (Быстрый ответ)",
        ro: "Scrie-ne pe WhatsApp (Răspuns rapid)",
      } as Record<string, string>
    )[locale] || "Chat on WhatsApp (Fastest Reply)";
  const whatsappBaseMessage =
    "Hi! I would like to ask about booking a photoshoot in Istanbul.";
  const whatsappHref = `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
    whatsappBaseMessage,
  )}`;

  return (
    <section className="py-14 sm:py-20 bg-background">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* Contact Information — Left 5 Cols */}
          <div className="lg:col-span-5">
            <Card className="h-full flex flex-col rounded-2xl border-border/75 bg-card shadow-[var(--shadow-sm)] py-0 gap-0">
              <CardHeader className="px-6 sm:px-8 pt-6 sm:pt-8 pb-5 border-b border-border/60">
                <p className="text-[11px] font-medium uppercase tracking-widest text-primary mb-1">
                  {(
                    {
                      en: "Direct Studio Line",
                      de: "Direkter Kontakt",
                      fr: "Contact Direct",
                      es: "Contacto Directo",
                      ru: "Прямая связь",
                      ro: "Contact Direct",
                    } as Record<string, string>
                  )[locale] || "Direct Studio Line"}
                </p>
                <CardTitle className="text-2xl sm:text-3xl font-serif font-normal text-left text-foreground leading-tight tracking-tight">
                  <h2>{tui("contact_information")}</h2>
                </CardTitle>
              </CardHeader>
              <CardContent className="flex-1 flex flex-col justify-between px-6 sm:px-8 py-6 sm:py-7">
                <div className="divide-y divide-border/60">
                  <address className="not-italic divide-y divide-border/60">
                    <div className="flex items-start gap-3.5 pb-4">
                      <MapPin
                        aria-hidden="true"
                        className="w-4 h-4 text-primary/80 shrink-0 mt-1"
                      />
                      <div className="flex-1 min-w-0">
                        <h3 className="text-[11px] font-medium uppercase tracking-widest text-muted-foreground mb-1">
                          {tui("location")}
                        </h3>
                        <a
                          href={GOOGLE_BUSINESS_PROFILE_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-foreground hover:text-primary transition-colors font-medium text-sm sm:text-base leading-relaxed inline-flex items-baseline gap-1.5 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                        >
                          <span>{addressString}</span>
                          <ExternalLink
                            aria-hidden="true"
                            className="w-3.5 h-3.5 shrink-0 opacity-70"
                          />
                        </a>
                      </div>
                    </div>

                    <div className="flex items-start gap-3.5 py-4">
                      <Mail
                        aria-hidden="true"
                        className="w-4 h-4 text-primary/80 shrink-0 mt-1"
                      />
                      <div className="flex-1 min-w-0">
                        <h3 className="text-[11px] font-medium uppercase tracking-widest text-muted-foreground mb-1">
                          {tui("email")}
                        </h3>
                        <a
                          href={`mailto:${settings?.contact_email || t("info.email")}`}
                          className="text-foreground hover:text-primary transition-colors text-sm sm:text-base break-all font-medium block rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                          onClick={() =>
                            import("@/lib/analytics").then(({ trackContact }) =>
                              trackContact("Email"),
                            )
                          }
                        >
                          {settings?.contact_email || t("info.email")}
                        </a>
                      </div>
                    </div>

                    <div className="flex items-start gap-3.5 py-4">
                      <Phone
                        aria-hidden="true"
                        className="w-4 h-4 text-primary/80 shrink-0 mt-1"
                      />
                      <div className="flex-1 min-w-0">
                        <h3 className="text-[11px] font-medium uppercase tracking-widest text-muted-foreground mb-1">
                          {tui("phone")}
                        </h3>
                        <a
                          href={`tel:${settings?.contact_phone || t("info.phone")}`}
                          className="text-foreground hover:text-primary transition-colors text-sm sm:text-base phone-number font-medium block tabular-nums rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                          onClick={() =>
                            import("@/lib/analytics").then(({ trackContact }) =>
                              trackContact("Phone"),
                            )
                          }
                        >
                          {settings?.contact_phone || t("info.phone")}
                        </a>
                      </div>
                    </div>
                  </address>

                  <div className="flex items-start gap-3.5 pt-4">
                    <Clock
                      aria-hidden="true"
                      className="w-4 h-4 text-primary/80 shrink-0 mt-1"
                    />
                    <div className="flex-1 min-w-0">
                      <h3 className="text-[11px] font-medium uppercase tracking-widest text-muted-foreground mb-1">
                        {tui("availability")}
                      </h3>
                      <p className="text-foreground font-medium text-sm sm:text-base tabular-nums">
                        {settings?.working_hours?.[locale] ||
                          settings?.working_hours?.en ||
                          t("info.hours")}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-6 pt-5 border-t border-border/60 space-y-3.5">
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => {
                      const refCode = startWhatsAppSession({
                        sourceSurface: "contact_page",
                        locale,
                      });
                      e.currentTarget.href = buildTrackedWhatsAppUrl(
                        whatsappDigits,
                        whatsappBaseMessage,
                        refCode,
                      );
                    }}
                    className={cn(
                      buttonVariants({ size: "lg" }),
                      "w-full h-12 rounded-full font-medium bg-whatsapp hover:bg-whatsapp/90 text-white shadow-[var(--shadow-sm)]",
                    )}
                  >
                    <WhatsApp aria-hidden="true" className="w-5 h-5 mr-2" />
                    <span>{whatsappCtaLabel}</span>
                  </a>

                  <div className="flex flex-wrap gap-2">
                    <a
                      href={instagramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-full border border-border/75 bg-background px-3.5 py-2 text-xs font-medium text-foreground hover:border-primary/40 hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    >
                      <Instagram aria-hidden="true" className="w-3.5 h-3.5" />
                      <span>@istanbulportrait</span>
                    </a>
                    <a
                      href={facebookUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-full border border-border/75 bg-background px-3.5 py-2 text-xs font-medium text-foreground hover:border-primary/40 hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    >
                      <Facebook aria-hidden="true" className="w-3.5 h-3.5" />
                      <span>Facebook</span>
                    </a>
                    <a
                      href={GOOGLE_BUSINESS_PROFILE_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-full border border-border/75 bg-background px-3.5 py-2 text-xs font-medium text-foreground hover:border-primary/40 hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    >
                      <Google aria-hidden="true" className="w-3.5 h-3.5" />
                      <span>Google Business</span>
                    </a>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Dynamic Map Embed — Right 7 Cols */}
          <div className="lg:col-span-7 min-h-[380px] lg:min-h-full">
            <Card className="h-full w-full rounded-2xl border-border/75 bg-card shadow-[var(--shadow-sm)] overflow-hidden flex p-0">
              <iframe
                src={mapUrl}
                title={
                  tui("location") || "Istanbul Portrait studio location map"
                }
                width="100%"
                height="100%"
                className="w-full h-full border-0 min-h-[380px] lg:min-h-full object-cover"
                allowFullScreen
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              ></iframe>
            </Card>
          </div>
        </div>
      </div>
    </section>
  );
}
