"use client";

import {
  RiFacebookCircleLine as Facebook,
  RiGoogleLine as Google,
  RiInstagramLine as Instagram,
  RiLinkedinBoxLine as Linkedin,
  RiWhatsappLine as WhatsApp,
  RiYoutubeLine as Youtube,
} from "@remixicon/react";
import { Mail, MapPin, Phone, Video } from "lucide-react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { AspectRatio } from "@/components/ui/aspect-ratio";
import { useConsent } from "@/contexts/consent-context";
import { Link, usePathname } from "@/i18n/routing";
import { type PackageDB, packagesService } from "@/lib/packages-service";
import {
  CANONICAL_FACEBOOK_URL,
  CANONICAL_INSTAGRAM_URL,
  GOOGLE_BUSINESS_PROFILE_URL,
  normalizeSocialUrl,
} from "@/lib/seo-utils";
import { resolveEntityLocalizedSlug } from "@/lib/slug-generator";
import {
  buildTrackedWhatsAppUrl,
  startWhatsAppSession,
} from "@/lib/whatsapp-attribution";

type FooterPackageItem = Pick<
  PackageDB,
  "id" | "slug" | "localized_slugs" | "title"
>;

interface FooterProps {
  dynamicNavData?: Record<
    string,
    { path: string; title: string | null; navTitle?: string | null }
  >;
  settings?: any;
  packages?: FooterPackageItem[];
}

export function Footer({
  dynamicNavData = {},
  settings,
  packages,
}: FooterProps) {
  const t = useTranslations("footer");
  const nav = useTranslations("nav");
  const tui = useTranslations("ui");

  const locale = useLocale();
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [activePackages, setActivePackages] = useState<FooterPackageItem[]>(
    packages || [],
  );
  const { resolvedTheme } = useTheme();
  const { setConsent } = useConsent();

  // Prevent hydration mismatch for theme logo and fetch packages only if not provided via SSR props
  useEffect(() => {
    setMounted(true);
    if (!packages || packages.length === 0) {
      packagesService
        .getActivePackages()
        .then(setActivePackages)
        .catch(console.error);
    }
  }, [packages]);

  const instagramUrl =
    normalizeSocialUrl(settings?.instagram_url) || CANONICAL_INSTAGRAM_URL;
  const facebookUrl =
    normalizeSocialUrl(settings?.facebook_url) || CANONICAL_FACEBOOK_URL;

  const socialLinks = [
    {
      icon: Instagram,
      href: instagramUrl,
      label: "Instagram (@istanbulportrait)",
    },
    {
      icon: Facebook,
      href: facebookUrl,
      label: "Facebook (istanbulportrait)",
    },
    {
      icon: Google,
      href: GOOGLE_BUSINESS_PROFILE_URL,
      label: "Google Business Profile (Istanbul Portrait)",
    },
    ...(settings?.youtube_url
      ? [{ icon: Youtube, href: settings.youtube_url, label: "YouTube" }]
      : []),
    ...(settings?.tiktok_url
      ? [{ icon: Video, href: settings.tiktok_url, label: "TikTok" }]
      : []),
    {
      icon: Linkedin,
      href: "https://www.linkedin.com/company/istanbulportrait",
      label: "LinkedIn",
    },
    ...(settings?.whatsapp_number
      ? [
          {
            icon: WhatsApp,
            href: `https://wa.me/${settings.whatsapp_number.replace(/[^\d]/g, "")}`,
            label: "WhatsApp",
          },
        ]
      : []),
    {
      icon: Mail,
      href: `mailto:${settings?.contact_email || "info@istanbulportrait.com"}`,
      label: "Email",
    },
  ];

  const quickLinks = [
    { href: "/" as const, label: nav("home") },
    {
      href: `/${dynamicNavData.packages?.path || "packages"}` as any,
      label: dynamicNavData.packages?.navTitle || nav("packages"),
    },
    {
      href: `/${dynamicNavData.locations?.path || "locations"}` as any,
      label: dynamicNavData.locations?.navTitle || nav("locations"),
    },
    {
      href: `/${dynamicNavData.blog?.path || "blog"}` as any,
      label: dynamicNavData.blog?.navTitle || nav("blog"),
    },
    {
      href: `/${dynamicNavData.about?.path || "about"}` as any,
      label: dynamicNavData.about?.navTitle || nav("about"),
    },
    {
      href: `/${dynamicNavData.contact?.path || "contact"}` as any,
      label: dynamicNavData.contact?.navTitle || nav("contact"),
    },
  ];

  if (pathname.startsWith("/account")) {
    return null;
  }

  return (
    <footer
      data-nosnippet
      className="bg-muted/25 border-t border-border/70 christmas:border-[#d4af37]/25"
    >
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          {/* Brand */}
          <div className="space-y-4">
            <div className="w-32 sm:w-40">
              <AspectRatio ratio={15 / 4}>
                {mounted &&
                ((resolvedTheme === "dark"
                  ? settings?.logo_dark_url
                  : settings?.logo_url) ||
                  settings?.logo_url) ? (
                  <Image
                    src={
                      (resolvedTheme === "dark"
                        ? settings?.logo_dark_url
                        : settings?.logo_url) || (settings?.logo_url as string)
                    }
                    alt={settings?.site_name || "Istanbul photographer"}
                    fill
                    sizes="(max-width: 640px) 128px, 160px"
                    className="object-contain object-left"
                    suppressHydrationWarning
                  />
                ) : mounted ? (
                  <div className="w-full h-full flex items-center">
                    <span className="text-xl font-bold tracking-tight">
                      {settings?.site_name || "Istanbul Portrait"}
                    </span>
                  </div>
                ) : null}
              </AspectRatio>
            </div>
            <p className="text-muted-foreground text-sm">{t("description")}</p>
            <div className="flex flex-wrap gap-1 -ml-2.5">
              {socialLinks.map((social, index) => (
                <a
                  // biome-ignore lint/suspicious/noArrayIndexKey: Static ordered social links
                  key={index}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={
                    social.label === "WhatsApp"
                      ? (e) => {
                          const refCode = startWhatsAppSession({
                            sourceSurface: "footer",
                            locale,
                          });
                          e.currentTarget.href = buildTrackedWhatsAppUrl(
                            settings?.whatsapp_number || "",
                            "Hi! I would like to ask about an Istanbul photoshoot.",
                            refCode,
                          );
                        }
                      : undefined
                  }
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  aria-label={social.label}
                >
                  <social.icon className="h-5 w-5" aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>

          {/* Quick Links */}
          <div className="space-y-4">
            <p className="text-[11px] font-medium uppercase tracking-widest text-foreground">
              {t("quickLinks")}
            </p>
            <ul className="space-y-2">
              {quickLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    prefetch={true}
                    className="text-muted-foreground hover:text-foreground transition-colors text-sm py-1 inline-block rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Services */}
          <div className="space-y-4">
            <p className="text-[11px] font-medium uppercase tracking-widest text-foreground">
              {t("services")}
            </p>
            <ul className="space-y-2 text-sm text-muted-foreground">
              {activePackages.length > 0 ? (
                activePackages.map((pkg) => {
                  const pkgTitle = pkg.title?.[locale];
                  const pkgSeg = resolveEntityLocalizedSlug(pkg, locale);
                  return (
                    <li key={pkg.id}>
                      <Link
                        href={
                          `/${dynamicNavData.packages?.path || "packages"}/${pkgSeg}` as any
                        }
                        className="hover:text-foreground transition-colors line-clamp-1 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                      >
                        {pkgTitle || pkg.title?.en || pkg.slug}
                      </Link>
                    </li>
                  );
                })
              ) : mounted ? (
                <li className="text-xs italic text-muted-foreground select-none">
                  ...
                </li>
              ) : (
                <li className="animate-pulse bg-muted/60 h-4 w-24 rounded"></li>
              )}
            </ul>
          </div>

          {/* Contact Info */}
          <div className="space-y-4">
            <p className="text-[11px] font-medium uppercase tracking-widest text-foreground">
              {tui("contact")}
            </p>
            <address className="not-italic space-y-3 text-sm text-muted-foreground">
              <div className="flex items-start space-x-2 rtl:space-x-reverse">
                <MapPin className="h-5 w-5 shrink-0" />
                <a
                  href={GOOGLE_BUSINESS_PROFILE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-foreground transition-colors"
                >
                  {settings?.address?.[locale] || "Istanbul, Turkey"}
                </a>
              </div>
              <div className="flex items-center space-x-2 rtl:space-x-reverse">
                <Mail className="h-5 w-5 shrink-0" />
                <a
                  href={`mailto:${settings?.contact_email || "info@istanbulportrait.com"}`}
                  className="hover:text-foreground transition-colors line-clamp-1"
                >
                  {settings?.contact_email || "info@istanbulportrait.com"}
                </a>
              </div>
              {settings?.contact_phone && (
                <div className="flex items-center space-x-2 rtl:space-x-reverse">
                  <Phone className="h-5 w-5 shrink-0" />
                  <a
                    href={`tel:${settings.contact_phone}`}
                    className="hover:text-foreground transition-colors phone-number tabular-nums"
                  >
                    {settings.contact_phone}
                  </a>
                </div>
              )}
            </address>
          </div>
        </div>

        <div className="mt-8 pt-8 border-t border-border">
          <div className="flex flex-col md:flex-row justify-between items-center">
            <p className="text-sm text-muted-foreground text-center md:text-left">
              {t("copyright").replace(
                /\b20\d{2}\b/,
                String(new Date().getFullYear()),
              )}
            </p>
            <div className="flex flex-wrap gap-x-4 gap-y-1 mt-4 md:mt-0 md:pe-16 justify-center">
              <Link
                href={`/${dynamicNavData.privacy?.path || "privacy"}` as any}
                className="inline-flex min-h-11 items-center px-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
              >
                {dynamicNavData.privacy?.title || t("privacy_policy")}
              </Link>
              <Link
                href={
                  `/${dynamicNavData.privacy?.path || "privacy"}#terms` as any
                }
                className="inline-flex min-h-11 items-center px-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
              >
                {t("terms_of_service")}
              </Link>
              <button
                type="button"
                onClick={() => {
                  setConsent(null);
                }}
                className="inline-flex min-h-11 items-center px-1 text-sm text-muted-foreground hover:text-foreground transition-colors underline-offset-4 hover:underline"
              >
                {tui("cookie_settings")}
              </button>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
