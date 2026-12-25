"use client";

import { ChevronRight, Home } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Fragment } from "react";
import { SchemaInjector } from "@/components/schema-injector";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { routing } from "@/i18n/routing";
import { getAllBlogTaxonomySegments } from "@/lib/core-page-slugs";
import { buildBreadcrumbSchema } from "@/lib/seo-utils";

interface BreadcrumbNavProps {
  className?: string;
  customLastLabel?: string;
  customParentLabel?: string;
  customParentHref?: string;
  baseUrl?: string;
}

export function BreadcrumbNav(props: BreadcrumbNavProps) {
  const { className } = props;
  const pathname = usePathname();
  const locale = useLocale();
  const t = useTranslations("breadcrumb");

  // Remove locale from pathname and decode URL-encoded characters
  let pathWithoutLocale = pathname.replace(/^\/[a-z]{2}/, "") || "/";
  let decodedPathname = pathname;
  try {
    decodedPathname = decodeURIComponent(pathname);
    pathWithoutLocale = decodeURIComponent(pathWithoutLocale);
  } catch (_error) {
    console.warn("Failed to decode URL path:", pathWithoutLocale);
  }

  // Create reverse mapping from localized paths to translation keys
  const createPathToKeyMapping = () => {
    const pathToKey: Record<string, string> = {
      // Dynamic CMS parent segments across all 9 supported locales (short canonical + legacy variants)
      packages: "packages",
      paketler: "packages",
      pakete: "packages",
      forfaits: "packages",
      paquetes: "packages",
      pachete: "packages",
      pakety: "packages",
      baqat: "packages",
      taocan: "packages",
      пакеты: "packages",
      الباقات: "packages",
      باقات: "packages",
      套餐: "packages",
      locations: "locations",
      mekanlar: "locations",
      lokasyonlar: "locations",
      standorte: "locations",
      orte: "locations",
      lieux: "locations",
      ubicaciones: "locations",
      locații: "locations",
      locatii: "locations",
      lokatsii: "locations",
      amakin: "locations",
      didian: "locations",
      локации: "locations",
      المواقع: "locations",
      مواقع: "locations",
      أماكن: "locations",
      地点: "locations",
      blog: "blog",
      блог: "blog",
      المدونة: "blog",
      مدونة: "blog",
      博客: "blog",
      about: "about",
      hakkımızda: "about",
      hakkimizda: "about",
      "über-uns": "about",
      "ueber-uns": "about",
      "uber-uns": "about",
      "à-propos": "about",
      "a-propos": "about",
      "sobre-nosotros": "about",
      "despre-noi": "about",
      "o-nas": "about",
      "man-nahnu": "about",
      guanyu: "about",
      "о-нас": "about",
      "من-نحن": "about",
      حول: "about",
      关于我们: "about",
      关于: "about",
      contact: "contact",
      iletişim: "contact",
      iletisim: "contact",
      kontakt: "contact",
      contacto: "contact",
      kontakty: "contact",
      ittisal: "contact",
      lianxi: "contact",
      контакты: "contact",
      "اتصل-بنا": "contact",
      اتصل: "contact",
      联系我们: "contact",
      联系: "contact",
      privacy: "privacy",
      gizlilik: "privacy",
      "privacy-policy": "privacy",
      "gizlilik-politikası": "privacy",
      "gizlilik-politikasi": "privacy",
      datenschutzerklärung: "privacy",
      datenschutz: "privacy",
      privacidad: "privacy",
      "política-de-privacidad": "privacy",
      "politica-de-privacidad": "privacy",
      confidentialite: "privacy",
      "politique-de-confidentialité": "privacy",
      "politique-de-confidentialite": "privacy",
      confidentialitate: "privacy",
      "politica-de-confidențialitate": "privacy",
      "politica-de-confidentialitate": "privacy",
      konfidentsialnost: "privacy",
      khususiya: "privacy",
      yinsi: "privacy",
      конфиденциальность: "privacy",
      "политика-конфиденциальности": "privacy",
      الخصوصية: "privacy",
      "سياسة-الخصوصية": "privacy",
      隐私政策: "privacy",
      隐私: "privacy",
      الدفع: "checkout",
      دفع: "checkout",
      оплата: "checkout",
      结算: "checkout",
      dafa: "checkout",
      oplata: "checkout",
      jiesuan: "checkout",
    };
    const pathnames = routing.pathnames as Record<string, any>;

    Object.entries(pathnames).forEach(([key, value]) => {
      if (typeof value === "object" && value[locale as keyof typeof value]) {
        const localizedPath = value[locale as keyof typeof value];
        // Handle both /path and path formats
        const cleanPath = localizedPath.startsWith("/")
          ? localizedPath.slice(1)
          : localizedPath;
        pathToKey[cleanPath] = key.startsWith("/") ? key.slice(1) : key;
      } else if (typeof value === "string") {
        const cleanPath = value.startsWith("/") ? value.slice(1) : value;
        pathToKey[cleanPath] = key.startsWith("/") ? key.slice(1) : key;
      }
    });

    return pathToKey;
  };

  const pathToKeyMapping = createPathToKeyMapping();

  // Helper function to format unknown segments
  const formatSegment = (segment: string): string => {
    const cleaned = segment.replace(/-/g, " ").trim();
    // For non-ASCII characters, try to keep them as-is but clean up
    if (/[^\x00-\x7F]/.test(cleaned)) {
      // Contains non-ASCII characters (Cyrillic, Arabic, etc.)
      return cleaned;
    }
    // For ASCII, capitalize first letter
    return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  };

  // Generate breadcrumb items based on path
  const generateBreadcrumbs = () => {
    const items: Array<{
      label: string;
      href?: string;
      isHome?: boolean;
      isLast?: boolean;
    }> = [];

    // Always start with localized home URL to avoid root 307 redirect
    items.push({
      label: t("home"),
      href: `/${locale}`,
      isHome: true,
    });

    // Handle different routes
    if (pathWithoutLocale !== "/") {
      // Filter out empty segments and intermediate non-page taxonomy prefixes ("category", "tag")
      // so breadcrumbs reflect the clean hierarchy (e.g. Home > Blog > Travel)
      // and avoid producing 404 links to /blog/category and /blog/tag
      const rawSegments = pathWithoutLocale.split("/").filter(Boolean);
      const nonPageSegments = new Set(getAllBlogTaxonomySegments());

      const segments: Array<{ segment: string; fullPath: string }> = [];
      let accumulatedPath = "";

      for (const seg of rawSegments) {
        accumulatedPath += `/${seg}`;
        if (!nonPageSegments.has(seg.toLowerCase())) {
          segments.push({ segment: seg, fullPath: accumulatedPath });
        }
      }

      segments.forEach(({ segment, fullPath }, index) => {
        const isLast = index === segments.length - 1;
        const isParent = index === 0 && segments.length > 1;
        let label = "";
        let itemHref = `/${locale}${fullPath}`;

        // First try to find translation key from path mapping
        const translationKey = pathToKeyMapping[segment];

        if (translationKey) {
          // Use the mapped translation key (format it)
          try {
            label = t(translationKey as any);
          } catch {
            label = formatSegment(translationKey);
          }
        } else {
          // Fallback to formatted segment
          label = formatSegment(segment);
        }

        if (isParent && props.customParentLabel) {
          label = props.customParentLabel;
        }
        if (isParent && props.customParentHref) {
          itemHref = props.customParentHref;
        }

        // If this is the last segment and a custom label is provided, overwrite it
        if (isLast && props.customLastLabel) {
          label = props.customLastLabel;
        }

        items.push({
          label,
          href: isLast ? undefined : itemHref,
          isLast,
        });
      });
    }

    return items;
  };

  const breadcrumbs = generateBreadcrumbs();

  // Don't show breadcrumb on home page
  if (pathWithoutLocale === "/") {
    return null;
  }

  const normalizedBaseUrl = props.baseUrl?.trim().replace(/\/+$/, "");
  const schemaItems = breadcrumbs.map((b) => {
    const rawUrl = b.isLast ? decodedPathname : b.href || `/${locale}`;
    const fullUrl =
      normalizedBaseUrl && !rawUrl.startsWith("http")
        ? `${normalizedBaseUrl}${rawUrl.startsWith("/") ? "" : "/"}${rawUrl}`
        : rawUrl;
    return {
      name: b.label,
      url: fullUrl,
    };
  });

  return (
    <>
      <SchemaInjector schema={buildBreadcrumbSchema(schemaItems)} />
      <div
        className={`bg-background/95 border-b border-border/50 ${className ?? ""}`.trim()}
      >
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <Breadcrumb className="py-2.5 sm:py-3.5 overflow-hidden">
            <BreadcrumbList className="flex-nowrap overflow-x-auto whitespace-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {breadcrumbs.map((item, index) => (
                <Fragment key={item.href || `${item.label}-${index}`}>
                  {index > 0 && (
                    <BreadcrumbSeparator className="shrink-0">
                      <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" />
                    </BreadcrumbSeparator>
                  )}
                  <BreadcrumbItem className="shrink-0 last:min-w-0 last:shrink">
                    {item.isLast ? (
                      <BreadcrumbPage className="flex items-center gap-1.5 max-w-[200px] sm:max-w-none truncate">
                        {item.isHome && (
                          <Home className="h-3.5 w-3.5 shrink-0" />
                        )}
                        <span className="truncate">{item.label}</span>
                      </BreadcrumbPage>
                    ) : (
                      <BreadcrumbLink
                        render={
                          <Link
                            href={item.href || "#"}
                            className="flex items-center gap-1.5 whitespace-nowrap"
                          />
                        }
                      >
                        {item.isHome && (
                          <Home className="h-3.5 w-3.5 shrink-0" />
                        )}
                        <span
                          className={
                            item.isHome
                              ? undefined
                              : "max-w-[130px] sm:max-w-none truncate"
                          }
                        >
                          {item.label}
                        </span>
                      </BreadcrumbLink>
                    )}
                  </BreadcrumbItem>
                </Fragment>
              ))}
            </BreadcrumbList>
          </Breadcrumb>
        </div>
      </div>
    </>
  );
}
