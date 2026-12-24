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
    <section className="py-8 sm:py-12 bg-gradient-to-b from-background to-muted/20">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-6xl">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8 mx-auto">
          {/* Contact Information */}
          <div className="group">
            <Card className="h-full flex flex-col rounded-[2rem] border border-white/20 dark:border-white/10 bg-background/40 backdrop-blur-3xl transition-all duration-500 shadow-xl hover:shadow-2xl">
              <CardHeader className="px-8 lg:px-12 pt-8 lg:pt-12 pb-6">
                <CardTitle className="text-3xl sm:text-4xl font-serif font-normal text-center lg:text-left text-primary leading-tight tracking-tight">
                  <h2>{tui("contact_information")}</h2>
                </CardTitle>
              </CardHeader>
              <CardContent className="flex-1 px-8 lg:px-12 pb-8 lg:pb-12 pt-0">
                <div className="space-y-6 sm:space-y-8 mt-2">
                  <address className="not-italic space-y-6 sm:space-y-8">
                    <div className="flex items-start space-x-4 sm:space-x-5 rtl:space-x-reverse">
                      <div className="p-4 bg-primary/5 border-[0.5px] border-primary/20 shadow-sm rounded-[1.25rem] flex-shrink-0">
                        <MapPin className="w-5 h-5 sm:w-6 sm:h-6 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0 pt-1">
                        <h3 className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground mb-1.5">
                          {tui("location")}
                        </h3>
                        <a
                          href={GOOGLE_BUSINESS_PROFILE_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-foreground/90 hover:text-primary transition-colors font-medium text-sm sm:text-base md:text-lg leading-relaxed inline-flex items-baseline gap-1.5"
                        >
                          <span>{addressString}</span>
                          <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-70" />
                        </a>
                      </div>
                    </div>

                    <div className="flex items-start space-x-4 sm:space-x-5 rtl:space-x-reverse">
                      <div className="p-4 bg-primary/5 border-[0.5px] border-primary/20 shadow-sm rounded-[1.25rem] flex-shrink-0">
                        <Mail className="w-5 h-5 sm:w-6 sm:h-6 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0 pt-1">
                        <h3 className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground mb-1.5">
                          {tui("email")}
                        </h3>
                        <a
                          href={`mailto:${settings?.contact_email || t("info.email")}`}
                          className="text-foreground/90 hover:text-primary transition-colors text-sm sm:text-base md:text-lg break-all font-medium block"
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

                    <div className="flex items-start space-x-4 sm:space-x-5 rtl:space-x-reverse">
                      <div className="p-4 bg-primary/5 border-[0.5px] border-primary/20 shadow-sm rounded-[1.25rem] flex-shrink-0">
                        <Phone className="w-5 h-5 sm:w-6 sm:h-6 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0 pt-1">
                        <h3 className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground mb-1.5">
                          {tui("phone")}
                        </h3>
                        <a
                          href={`tel:${settings?.contact_phone || t("info.phone")}`}
                          className="text-foreground/90 hover:text-primary transition-colors text-sm sm:text-base md:text-lg phone-number font-medium block"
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

                  <div className="flex items-start space-x-4 sm:space-x-5 rtl:space-x-reverse">
                    <div className="p-4 bg-primary/5 border-[0.5px] border-primary/20 shadow-sm rounded-[1.25rem] flex-shrink-0">
                      <Clock className="w-5 h-5 sm:w-6 sm:h-6 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0 pt-1">
                      <h3 className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground mb-1.5">
                        {tui("availability")}
                      </h3>
                      <p className="text-foreground/90 font-medium text-sm sm:text-base md:text-lg">
                        {settings?.working_hours?.[locale] ||
                          settings?.working_hours?.en ||
                          t("info.hours")}
                      </p>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-border/50 space-y-3">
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
                        "w-full h-12 rounded-xl font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-md",
                      )}
                    >
                      <WhatsApp className="w-5 h-5 mr-2" />
                      <span>{whatsappCtaLabel}</span>
                    </a>

                    <div className="flex flex-wrap gap-2.5">
                      <a
                        href={instagramUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-background/70 px-3.5 py-2 text-xs sm:text-sm font-medium text-foreground/90 hover:border-primary/40 hover:text-primary transition-colors"
                      >
                        <Instagram className="w-4 h-4" />
                        <span>@istanbulportrait</span>
                      </a>
                      <a
                        href={facebookUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-background/70 px-3.5 py-2 text-xs sm:text-sm font-medium text-foreground/90 hover:border-primary/40 hover:text-primary transition-colors"
                      >
                        <Facebook className="w-4 h-4" />
                        <span>Facebook</span>
                      </a>
                      <a
                        href={GOOGLE_BUSINESS_PROFILE_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-background/70 px-3.5 py-2 text-xs sm:text-sm font-medium text-foreground/90 hover:border-primary/40 hover:text-primary transition-colors"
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
          <div className="group h-full min-h-[350px] lg:min-h-full">
            <Card className="h-full w-full rounded-[2rem] border border-white/20 dark:border-white/10 bg-background/40 backdrop-blur-3xl shadow-xl overflow-hidden flex p-0 hover:shadow-2xl transition-all duration-500">
              <iframe
                src={mapUrl}
                title={
                  tui("location") || "Istanbul Portrait studio location map"
                }
                width="100%"
                height="100%"
                className="w-full h-full border-0 min-h-[350px] lg:min-h-full object-cover"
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
