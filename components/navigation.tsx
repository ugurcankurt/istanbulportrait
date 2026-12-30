"use client";

import {
  RiFacebookCircleLine as Facebook,
  RiGoogleLine as Google,
  RiInstagramLine as Instagram,
  RiWhatsappLine as WhatsApp,
} from "@remixicon/react";
import { Globe, Menu, User } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useCurrency } from "@/contexts/currency-context";
import { usePathname, useRouter } from "@/i18n/routing";
import {
  CANONICAL_FACEBOOK_URL,
  CANONICAL_INSTAGRAM_URL,
  GOOGLE_BUSINESS_PROFILE_URL,
  normalizeSocialUrl,
  toHreflangCode,
} from "@/lib/seo-utils";
import { cn } from "@/lib/utils";
import {
  buildTrackedWhatsAppUrl,
  startWhatsAppSession,
} from "@/lib/whatsapp-attribution";

const locales = [
  { code: "en", name: "English", flag: "🇬🇧" },
  { code: "ru", name: "Русский", flag: "🇷🇺" },
  { code: "es", name: "Español", flag: "🇪🇸" },
  { code: "fr", name: "Français", flag: "🇫🇷" },
  { code: "de", name: "Deutsch", flag: "🇩🇪" },
  { code: "ro", name: "Română", flag: "🇷🇴" },
];

interface NavigationProps {
  dynamicNavData?: Record<
    string,
    { path: string; title: string | null; navTitle?: string | null }
  >;
  settings?: any;
}

export function Navigation({ dynamicNavData = {}, settings }: NavigationProps) {
  const t = useTranslations("nav");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const _params = useParams();
  const [isOpen, setIsOpen] = useState(false);
  const [_mounted, setMounted] = useState(false);
  const { resolvedTheme } = useTheme();
  const { currency, setCurrency } = useCurrency();

  // Prevent hydration mismatch by waiting for client-side mount
  useEffect(() => {
    setMounted(true);
  }, []);

  // Helper logic to accurately detect multi-language active states
  const isLinkActive = (href: string) => {
    // pathname omits locale in next-intl (e.g. "/" or "/blog/post")
    const currentFullPath =
      pathname === "/" ? `/${locale}` : `/${locale}${pathname}`;
    // Exact match for the Home page
    if (href === `/${locale}`) {
      return currentFullPath === href;
    }
    // Exact match or sub-route (e.g. /tr/blog matching /tr/blog/hello)
    return currentFullPath === href || currentFullPath.startsWith(`${href}/`);
  };

  const navItems = [
    { href: `/${locale}`, label: t("home") },
    {
      href: `/${locale}/${dynamicNavData.packages?.path || "packages"}`,
      label: dynamicNavData.packages?.navTitle || t("packages"),
    },
    {
      href: `/${locale}/${dynamicNavData.locations?.path || "locations"}`,
      label: dynamicNavData.locations?.navTitle || t("locations"),
    },
    {
      href: `/${locale}/${dynamicNavData.blog?.path || "blog"}`,
      label: dynamicNavData.blog?.navTitle || t("blog"),
    },
    {
      href: `/${locale}/${dynamicNavData.about?.path || "about"}`,
      label: dynamicNavData.about?.navTitle || t("about"),
    },
    {
      href: `/${locale}/${dynamicNavData.contact?.path || "contact"}`,
      label: dynamicNavData.contact?.navTitle || t("contact"),
    },
  ];

  const handleLocaleChange = (newLocale: string) => {
    // Prefer canonical localized URL from <link rel="alternate" hreflang="..."> in <head>
    // so dynamic localized slugs (packages, locations, blog posts, core pages) resolve directly without 308 redirect hops.
    if (typeof document !== "undefined") {
      const hreflang = toHreflangCode(newLocale);
      const alternateLink = (
        document.querySelector(
          `link[rel="alternate"][hreflang="${hreflang}"]`,
        ) ||
        document.querySelector(`link[rel="alternate"][hreflang="${newLocale}"]`)
      )?.getAttribute("href");
      if (alternateLink) {
        try {
          const targetUrl = new URL(alternateLink, window.location.origin);
          window.location.href = `${targetUrl.pathname}${window.location.search}`;
          return;
        } catch {}
      }
    }

    router.push(pathname as any, { locale: newLocale });
  };

  const [isLangOpen, setIsLangOpen] = useState(false);

  const openMenuLabelByLocale: Record<string, string> = {
    en: "Open menu",
    de: "Menü öffnen",
    fr: "Ouvrir le menu",
    es: "Abrir menú",
    ru: "Открыть меню",
    ro: "Deschide meniul",
  };
  const openMenuLabel = openMenuLabelByLocale[locale] || "Open menu";

  const brandRoleByLocale: Record<string, string> = {
    en: "Istanbul Photographer",
    de: "Fotograf in Istanbul",
    fr: "Photographe à Istanbul",
    es: "Fotógrafo en Estambul",
    ru: "Фотограф в Стамбуле",
    ro: "Fotograf în Istanbul",
  };
  const logoAlt = `${settings?.site_name || "Istanbul Portrait"} — ${brandRoleByLocale[locale] || brandRoleByLocale.en}`;

  if (pathname.startsWith("/account")) {
    return null;
  }

  return (
    <header
      data-nosnippet
      className="sticky top-0 z-50 w-full pt-[env(safe-area-inset-top)] border-b border-border/60 christmas:border-[#d4af37]/25 bg-background/85 backdrop-blur-xl supports-[backdrop-filter]:bg-background/70"
    >
      <div className="container mx-auto flex h-14 sm:h-16 items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Logo */}
        <Link
          href={`/${locale}`}
          prefetch={true}
          className="relative flex items-center w-36 h-10 sm:w-48 sm:h-12 transition-transform hover:opacity-90"
        >
          {settings?.logo_url ? (
            // biome-ignore lint/performance/noImgElement: Lightweight navbar brand logo avoids competing with Hero LCP preload
            <img
              src={settings.logo_url}
              alt={logoAlt}
              width={192}
              height={48}
              decoding="async"
              fetchPriority="low"
              className={cn(
                "h-full w-full object-contain object-left",
                settings.logo_dark_url && "dark:hidden",
              )}
            />
          ) : (
            <span className="text-xl sm:text-2xl font-serif font-normal text-foreground dark:hidden tracking-tight">
              {settings?.site_name || "Istanbul Portrait"}
            </span>
          )}
          {settings?.logo_dark_url ? (
            // biome-ignore lint/performance/noImgElement: Hidden dark-mode logo avoids preloading before Hero LCP
            <img
              src={settings.logo_dark_url}
              alt={logoAlt}
              width={192}
              height={48}
              loading="lazy"
              decoding="async"
              fetchPriority="low"
              className="h-full w-full object-contain object-left hidden dark:block"
            />
          ) : (
            !settings?.logo_url && (
              <span className="text-xl sm:text-2xl font-serif font-normal text-foreground hidden dark:block tracking-tight">
                {settings?.site_name || "Istanbul Portrait"}
              </span>
            )
          )}
        </Link>

        {/* Desktop Navigation */}
        <nav className="hidden lg:flex items-center space-x-6 xl:space-x-7 text-sm font-medium">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href as any}
              prefetch={true}
              className={cn(
                "relative py-2 transition-colors duration-150 hover:text-foreground",
                isLinkActive(item.href as string)
                  ? "text-foreground"
                  : "text-foreground/65",
              )}
            >
              {item.label}
              {isLinkActive(item.href as string) && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 left-0 right-0 h-[1.5px] rounded-full bg-primary"
                />
              )}
            </Link>
          ))}
        </nav>

        <div className="flex items-center space-x-1 sm:space-x-2">
          {/* Customer Portal Login */}
          <Link
            href={`/${locale}/account/login`}
            prefetch={false}
            aria-label={t("myAccount") || "My Account"}
            className={cn(
              buttonVariants({ variant: "ghost", size: "sm" }),
              "hidden lg:inline-flex h-11 w-11 p-0 hover:bg-muted/60 active:scale-[0.98] transition-[background-color,border-color,transform] duration-150 border border-transparent hover:border-border/50",
            )}
          >
            <User className="h-4 w-4" />
          </Link>

          {/* Theme Toggle */}
          <ThemeToggle />

          {/* Language & Currency Switcher Modal */}
          <Dialog open={isLangOpen} onOpenChange={setIsLangOpen}>
            <DialogTrigger
              className={cn(
                buttonVariants({ variant: "ghost", size: "sm" }),
                "h-11 px-3 hover:bg-muted/60 active:scale-[0.98] transition-[background-color,border-color,transform] duration-150 gap-2 border border-transparent hover:border-border/50",
              )}
              aria-label={`${locale.toUpperCase()} / ${currency} — ${t("selectLanguage")}`}
            >
              <div className="flex items-center gap-1.5">
                <span className="text-lg leading-none">
                  {locales.find((l) => l.code === locale)?.flag || (
                    <Globe className="h-4 w-4" />
                  )}
                </span>
                <span className="text-sm font-bold text-foreground">
                  {(() => {
                    const symbols: Record<string, string> = {
                      EUR: "€",
                      USD: "$",
                      GBP: "£",
                      TRY: "₺",
                      AED: "د.إ",
                      CHF: "CHF",
                      CNY: "¥",
                      RUB: "₽",
                    };
                    return symbols[currency] || "€";
                  })()}
                </span>
              </div>
              <span className="text-xs font-medium uppercase hidden sm:inline-block ml-1">
                {locale} / {currency}
              </span>
              <span className="sr-only">Change settings</span>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="text-center sm:text-left flex items-center gap-2">
                  <Globe className="h-4 w-4" />
                  {t("selectLanguage")}
                </DialogTitle>
                <DialogDescription className="text-center sm:text-left">
                  {t("selectLanguageDescription")}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-6 pt-4">
                <div>
                  <p className="text-xs font-medium mb-3 text-muted-foreground tracking-wide">
                    {t("selectLanguage")}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {locales.map((loc) => (
                      <Button
                        key={loc.code}
                        variant={locale === loc.code ? "default" : "outline"}
                        className={cn(
                          "justify-start gap-3 h-11 rounded-lg px-3.5 transition-colors duration-150",
                          locale === loc.code
                            ? "bg-primary shadow-sm hover:bg-primary/90"
                            : "hover:bg-muted/60",
                        )}
                        onClick={() => {
                          handleLocaleChange(loc.code);
                          setIsLangOpen(false);
                        }}
                      >
                        <span className="text-lg leading-none">{loc.flag}</span>
                        <span className="font-medium">{loc.name}</span>
                      </Button>
                    ))}
                  </div>
                </div>

                <div className="border-t border-border/60 pt-4">
                  <p className="text-xs font-medium mb-3 text-muted-foreground tracking-wide">
                    Currency
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { code: "EUR", symbol: "€" },
                      { code: "USD", symbol: "$" },
                      { code: "GBP", symbol: "£" },
                      { code: "TRY", symbol: "₺" },
                      { code: "AED", symbol: "د.إ" },
                      { code: "CHF", symbol: "CHF" },
                      { code: "CNY", symbol: "¥" },
                      { code: "RUB", symbol: "₽" },
                    ].map((curr) => {
                      const currentCurrency = currency || "EUR";
                      return (
                        <Button
                          key={curr.code}
                          variant={
                            currentCurrency === curr.code
                              ? "default"
                              : "outline"
                          }
                          className={cn(
                            "h-11 rounded-lg transition-colors duration-150 tabular-nums",
                            currentCurrency === curr.code
                              ? "bg-primary shadow-sm hover:bg-primary/90"
                              : "hover:bg-muted/60",
                          )}
                          onClick={() => {
                            setCurrency(curr.code);
                          }}
                        >
                          <span className="font-medium">{curr.code}</span>
                          <span className="ml-1 opacity-75 text-xs">
                            ({curr.symbol})
                          </span>
                        </Button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </DialogContent>
          </Dialog>

          {/* Mobile Menu */}
          <Sheet open={isOpen} onOpenChange={setIsOpen}>
            <SheetTrigger
              className={cn(
                buttonVariants({ variant: "ghost", size: "sm" }),
                "lg:hidden h-11 w-11 px-0 relative active:scale-[0.98] transition-[background-color,transform] duration-150",
              )}
              aria-label={openMenuLabel}
            >
              <div
                className={cn(
                  "transition-transform duration-300",
                  isOpen && "rotate-180",
                )}
              >
                <Menu className="h-4 w-4" />
              </div>
              <span className="sr-only">{openMenuLabel}</span>
            </SheetTrigger>
            <SheetContent
              side="right"
              className="w-[min(20rem,88vw)] p-0 flex flex-col pb-[env(safe-area-inset-bottom)]"
            >
              <SheetHeader className="p-6 pb-4 bg-muted/30">
                <div className="relative flex items-center justify-center w-32 h-10 mx-auto">
                  {settings?.logo_url ? (
                    <Image
                      src={settings.logo_url}
                      alt={settings?.site_name || "Istanbul Photographer"}
                      fill
                      sizes="128px"
                      className={cn(
                        "object-contain",
                        settings.logo_dark_url && "dark:hidden",
                      )}
                    />
                  ) : (
                    <span className="text-lg font-bold dark:hidden tracking-tight">
                      {settings?.site_name || "Istanbul Portrait"}
                    </span>
                  )}
                  {settings?.logo_dark_url ? (
                    <Image
                      src={settings.logo_dark_url}
                      alt={settings?.site_name || "Istanbul Photographer"}
                      fill
                      sizes="128px"
                      className="object-contain hidden dark:block"
                    />
                  ) : (
                    !settings?.logo_url && (
                      <span className="text-lg font-bold hidden dark:block tracking-tight">
                        {settings?.site_name || "Istanbul Portrait"}
                      </span>
                    )
                  )}
                  <SheetTitle className="sr-only">
                    Istanbul Photographer
                  </SheetTitle>
                  <SheetDescription className="sr-only">
                    Navigation menu
                  </SheetDescription>
                </div>
              </SheetHeader>

              <nav className="flex flex-col flex-1 p-5 space-y-1.5 overflow-y-auto">
                {navItems.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex items-center px-4 py-3.5 rounded-lg transition-colors duration-150",
                      isLinkActive(item.href as string)
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "hover:bg-muted/70 text-foreground/90",
                    )}
                    onClick={() => setIsOpen(false)}
                  >
                    <span className="text-base font-medium tracking-tight">
                      {item.label}
                    </span>
                  </Link>
                ))}

                {/* Mobile Login Button */}
                <div className="mt-5 border-t border-border/60 pt-4">
                  <Link
                    href={`/${locale}/account/login`}
                    prefetch={false}
                    className="flex items-center justify-center px-4 py-3.5 min-h-11 rounded-lg transition-colors duration-150 bg-secondary/70 hover:bg-secondary text-foreground active:scale-[0.98] motion-reduce:transform-none"
                    onClick={() => setIsOpen(false)}
                  >
                    <User className="w-4 h-4 mr-2.5 text-primary" />
                    <span className="text-base font-medium tracking-tight">
                      {t("myAccount") || "My Account"}
                    </span>
                  </Link>
                </div>

                {/* Mobile Social Links */}
                <div className="mt-auto pt-5 flex justify-center gap-2 border-t border-border/60">
                  <a
                    href={
                      normalizeSocialUrl(settings?.instagram_url) ||
                      CANONICAL_INSTAGRAM_URL
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    aria-label="Instagram (@istanbulportrait)"
                  >
                    <Instagram className="h-5 w-5" aria-hidden="true" />
                  </a>
                  <a
                    href={
                      normalizeSocialUrl(settings?.facebook_url) ||
                      CANONICAL_FACEBOOK_URL
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    aria-label="Facebook (istanbulportrait)"
                  >
                    <Facebook className="h-5 w-5" aria-hidden="true" />
                  </a>
                  <a
                    href={GOOGLE_BUSINESS_PROFILE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    aria-label="Google Business Profile (Istanbul Portrait)"
                  >
                    <Google className="h-5 w-5" aria-hidden="true" />
                  </a>
                  {settings?.whatsapp_number && (
                    <a
                      href={`https://wa.me/${settings.whatsapp_number.replace(/[^\d]/g, "")}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => {
                        const refCode = startWhatsAppSession({
                          sourceSurface: "navigation",
                          locale,
                        });
                        e.currentTarget.href = buildTrackedWhatsAppUrl(
                          settings.whatsapp_number || "",
                          "Hi! I would like to ask about an Istanbul photoshoot.",
                          refCode,
                        );
                      }}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground hover:text-whatsapp hover:bg-muted/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                      aria-label="WhatsApp"
                    >
                      <WhatsApp className="h-5 w-5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
