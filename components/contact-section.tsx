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
import { cn } from "@/lib/utils";

export function ContactSection({ settings }: { settings?: any } = {}) {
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
  const whatsappHref = `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
    "Hi! I would like to ask about booking a photoshoot in Istanbul.",
  )}`;

  return (
    <section className="py-14 sm:py-20 bg-background">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-6xl">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8 mx-auto">
          {/* Contact Information */}
          <div>
            <Card className="h-full flex flex-col rounded-2xl border-border/70 bg-card shadow-[var(--shadow-sm)]">
              <CardHeader className="px-7 lg:px-10 pt-7 lg:pt-10 pb-5">
                <CardTitle className="text-2xl sm:text-3xl font-serif font-normal text-left text-foreground leading-tight tracking-tight">
                  <h2>{tui("contact_information")}</h2>
                </CardTitle>
              </CardHeader>
              <CardContent className="flex-1 px-7 lg:px-10 pb-7 lg:pb-10 pt-0">
                <div className="space-y-6 mt-2">
                  <address className="not-italic space-y-6">
                    <div className="flex items-start space-x-4 rtl:space-x-reverse">
                      <div className="p-3 bg-primary/10 border border-primary/15 rounded-xl flex-shrink-0">
                        <MapPin className="w-5 h-5 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0 pt-0.5">
                        <h3 className="text-xs font-medium text-muted-foreground mb-1">
                          {tui("location")}
                        </h3>
                        <a
                          href={GOOGLE_BUSINESS_PROFILE_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-foreground hover:text-primary transition-colors font-medium text-sm sm:text-base leading-relaxed inline-flex items-baseline gap-1.5"
                        >
                          <span>{addressString}</span>
                          <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-70" />
                        </a>
                      </div>
                    </div>

                    <div className="flex items-start space-x-4 rtl:space-x-reverse">
                      <div className="p-3 bg-primary/10 border border-primary/15 rounded-xl flex-shrink-0">
                        <Mail className="w-5 h-5 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0 pt-0.5">
                        <h3 className="text-xs font-medium text-muted-foreground mb-1">
                          {tui("email")}
                        </h3>
                        <a
                          href={`mailto:${settings?.contact_email || t("info.email")}`}
                          className="text-foreground hover:text-primary transition-colors text-sm sm:text-base break-all font-medium block"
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

                    <div className="flex items-start space-x-4 rtl:space-x-reverse">
                      <div className="p-3 bg-primary/10 border border-primary/15 rounded-xl flex-shrink-0">
                        <Phone className="w-5 h-5 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0 pt-0.5">
                        <h3 className="text-xs font-medium text-muted-foreground mb-1">
                          {tui("phone")}
                        </h3>
                        <a
                          href={`tel:${settings?.contact_phone || t("info.phone")}`}
                          className="text-foreground hover:text-primary transition-colors text-sm sm:text-base phone-number font-medium block tabular-nums"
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

                  <div className="flex items-start space-x-4 rtl:space-x-reverse">
                    <div className="p-3 bg-primary/10 border border-primary/15 rounded-xl flex-shrink-0">
                      <Clock className="w-5 h-5 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0 pt-0.5">
                      <h3 className="text-xs font-medium text-muted-foreground mb-1">
                        {tui("availability")}
                      </h3>
                      <p className="text-foreground font-medium text-sm sm:text-base">
                        {settings?.working_hours?.[locale] ||
                          settings?.working_hours?.en ||
                          t("info.hours")}
                      </p>
                    </div>
                  </div>

                  <div className="pt-5 border-t border-border/60 space-y-3.5">
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() =>
                        import("@/lib/analytics").then(({ trackContact }) =>
                          trackContact("whatsapp"),
                        )
                      }
                      className={cn(
                        buttonVariants({ size: "lg" }),
                        "w-full h-12 rounded-full font-medium bg-whatsapp hover:bg-whatsapp/90 text-white shadow-[var(--shadow-sm)]",
                      )}
                    >
                      <WhatsApp className="w-5 h-5 mr-2" />
                      <span>{whatsappCtaLabel}</span>
                    </a>

                    <div className="flex flex-wrap gap-2">
                      <a
                        href={instagramUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background px-3.5 py-2 text-xs sm:text-sm font-medium text-foreground hover:border-primary/40 hover:text-primary transition-colors"
                      >
                        <Instagram className="w-4 h-4" />
                        <span>@istanbulportrait</span>
                      </a>
                      <a
                        href={facebookUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background px-3.5 py-2 text-xs sm:text-sm font-medium text-foreground hover:border-primary/40 hover:text-primary transition-colors"
                      >
                        <Facebook className="w-4 h-4" />
                        <span>Facebook</span>
                      </a>
                      <a
                        href={GOOGLE_BUSINESS_PROFILE_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background px-3.5 py-2 text-xs sm:text-sm font-medium text-foreground hover:border-primary/40 hover:text-primary transition-colors"
                      >
                        <Google className="w-4 h-4" />
                        <span>Google Business</span>
                      </a>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Dynamic Map Embed */}
          <div className="h-full min-h-[360px] lg:min-h-full">
            <Card className="h-full w-full rounded-2xl border-border/70 bg-card shadow-[var(--shadow-sm)] overflow-hidden flex p-0">
              <iframe
                src={mapUrl}
                title={
                  tui("location") || "Istanbul Portrait studio location map"
                }
                width="100%"
                height="100%"
                className="w-full h-full border-0 min-h-[360px] lg:min-h-full object-cover"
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
