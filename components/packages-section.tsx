"use client";

import { Image as ImageIcon, Star } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { useCurrency } from "@/contexts/currency-context";
import type { DiscountDB } from "@/lib/discount-service";
import { extractPhotosCount } from "@/lib/features-parser";
import type { PackageDB } from "@/lib/packages-service";
import { calculateDiscountedPrice } from "@/lib/pricing";
import { resolveEntityLocalizedSlug } from "@/lib/slug-generator";
import { cn } from "@/lib/utils";
import type { AggregateRating } from "@/types/reviews";

interface PackagesSectionProps {
  header?: React.ReactNode;
  customCtaHeader?: React.ReactNode;
  aggregateRating?: AggregateRating;
  packageRatings?: Record<string, { average: number; count: number }>;
  dbPackages?: PackageDB[];
  parentSlug?: string;
  activeDiscounts?: DiscountDB[] | null;
  cardHeadingLevel?: "h2" | "h3";
}

interface RenderedPackage {
  id: string;
  dbSlug: string;
  name: string;
  basePrice: number;
  pricing: ReturnType<typeof calculateDiscountedPrice>;
  duration: string;
  photos: number;
  locations: number;
  features: string[];
  popular: boolean;
  isPerPerson: boolean;
  image: string;
}

const PHOTOS_LABEL_BY_LOCALE: Record<string, string> = {
  en: "photos",
  de: "Fotos",
  fr: "photos",
  es: "fotos",
  ru: "фото",
  ro: "fotografii",
};

const CARD_TRUST_LABEL_BY_LOCALE: Record<string, string> = {
  en: "€0 deposit",
  de: "0 € Anzahlung",
  fr: "0 € d'acompte",
  es: "0 € anticipo",
  ru: "Без предоплаты",
  ro: "Fără avans",
};

export function PackagesSection({
  header,
  customCtaHeader: _customCtaHeader,
  aggregateRating: _aggregateRating,
  packageRatings,
  dbPackages = [],
  parentSlug,
  activeDiscounts = null,
  cardHeadingLevel,
}: PackagesSectionProps) {
  const HeadingTag = cardHeadingLevel ?? (header ? "h3" : "h2");
  const t = useTranslations("packages");
  const tui = useTranslations("ui");
  const locale = useLocale();
  const { formatPrice } = useCurrency();

  const packages = useMemo(() => {
    const _today = new Date();

    // If we have dynamic packages from DB, use them
    if (dbPackages && dbPackages.length > 0) {
      return dbPackages.map((pkg) => {
        // Find correct language string or fallback to english
        const locName = pkg.title[locale] || pkg.title.en || pkg.slug;
        const locDuration = pkg.duration[locale] || pkg.duration.en || "";
        const locFeatures = pkg.features[locale] || pkg.features.en || [];

        // Prefer immutable localized_slugs column, falling back to title-derived slug
        const nativeSlug = resolveEntityLocalizedSlug(pkg, locale);

        return {
          id: nativeSlug,
          dbSlug: pkg.slug,
          name: locName,
          basePrice: pkg.price,
          pricing: calculateDiscountedPrice(pkg.price, activeDiscounts),
          duration: locDuration,
          photos: extractPhotosCount(locFeatures),
          locations: pkg.locations || 1,
          features: locFeatures,
          popular: pkg.is_popular, // Set via dynamic CMS switch
          isPerPerson: pkg.is_per_person,
          image: pkg.cover_image || "",
        };
      });
    }

    return [];
  }, [dbPackages, locale, activeDiscounts]);

  const sortedPackages = packages;

  // Track view_item_list (GA4 funnel step 1)
  useEffect(() => {
    if (sortedPackages.length === 0) return;
    // GA4 Enhanced Ecommerce — view_item_list (use canonical dbSlug for cross-locale funnel consistency)
    import("@/lib/analytics").then(({ trackViewItemList }) => {
      trackViewItemList(
        sortedPackages.map((pkg) => ({
          id: pkg.dbSlug || pkg.id,
          name: pkg.name,
          price: pkg.pricing.price,
        })),
      );
    });
  }, [sortedPackages]);

  const handlePackageClick = (pkg: RenderedPackage) => {
    import("@/lib/analytics").then(({ trackSelectItem }) => {
      trackSelectItem({
        id: pkg.dbSlug || pkg.id,
        name: pkg.name,
        price: pkg.pricing.price,
      });
    });
  };

  const photosLabel =
    PHOTOS_LABEL_BY_LOCALE[locale] || PHOTOS_LABEL_BY_LOCALE.en;

  const packageAltSuffixByLocale: Record<string, string> = {
    en: "Istanbul Photoshoot",
    de: "Istanbul Fotoshooting",
    fr: "Séance Photo à Istanbul",
    es: "Sesión de Fotos en Estambul",
    ru: "Фотосессия в Стамбуле",
    ro: "Ședință Foto în Istanbul",
  };
  const packageAltSuffix =
    packageAltSuffixByLocale[locale] || packageAltSuffixByLocale.en;

  const getPackageImageAlt = (name: string) => {
    const lower = name.toLowerCase();
    if (
      lower.includes("istanbul") ||
      lower.includes("estambul") ||
      lower.includes("стамбул") ||
      lower.includes("cappadoc") ||
      lower.includes("kappadok") ||
      lower.includes("каппадок")
    ) {
      return name;
    }
    return `${name} — ${packageAltSuffix}`;
  };

  const renderPackageCard = (
    pkg: RenderedPackage,
    asHeading: boolean = true,
  ) => {
    const hasTopBadges = Boolean(
      pkg.popular ||
        (pkg.pricing?.isDiscounted && pkg.pricing.discountPercentage > 0),
    );

    return (
      <div className="relative h-full">
        <Link
          href={`/${locale}/${parentSlug || "packages"}/${pkg.id}`}
          prefetch={true}
          onClick={() => handlePackageClick(pkg)}
          className="block h-full group rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <Card
            className={cn(
              "relative w-full aspect-[3/4] sm:aspect-[4/5] overflow-hidden bg-card border-0 rounded-2xl img-frame after:pointer-events-none after:absolute after:inset-0 after:rounded-2xl after:ring-1 after:ring-inset after:ring-white/10 transition-[transform,box-shadow] duration-300 ease-out motion-safe:hover:-translate-y-1 motion-reduce:transition-none motion-reduce:hover:translate-y-0 group-hover:shadow-[var(--shadow-lg)] group-focus-visible:ring-2 group-focus-visible:ring-ring christmas:ring-1 christmas:ring-[#d4af37]/25",
              pkg.popular
                ? "shadow-[var(--shadow-md)] ring-1 ring-primary/50 christmas:ring-[#d4af37]/45"
                : "shadow-[var(--shadow-sm)]",
            )}
          >
            {/* Background Image */}
            {pkg.image ? (
              <Image
                src={pkg.image}
                alt={getPackageImageAlt(pkg.name)}
                fill
                className="object-cover transition-transform duration-300 ease-out motion-safe:group-hover:scale-[1.03] motion-reduce:transform-none"
                style={{ viewTransitionName: `package-cover-${pkg.dbSlug}` }}
                sizes="(max-width: 639px) 80vw, (max-width: 1023px) 45vw, 22vw"
                quality={60}
                loading="lazy"
              />
            ) : (
              <div className="w-full h-full bg-muted flex flex-col items-center justify-center text-muted-foreground/30">
                <ImageIcon className="w-12 h-12 mb-2" />
              </div>
            )}

            {/* Top scrim only when badges are present so upper portrait stays unobstructed */}
            {hasTopBadges && (
              <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/45 to-transparent z-0 pointer-events-none" />
            )}
            <div className="absolute inset-x-0 bottom-0 h-[62%] bg-gradient-to-t from-black/90 via-black/45 to-transparent z-0 pointer-events-none" />

            {/* Top Badges — Max 1 left + 1 right */}
            {hasTopBadges && (
              <div className="absolute top-3 inset-x-3 z-10 flex items-start justify-between gap-2">
                <div>
                  {pkg.popular && (
                    <Badge className="bg-primary/95 backdrop-blur-md border border-white/15 text-primary-foreground px-2.5 py-0.5 text-xs font-medium">
                      {tui("most_popular")}
                    </Badge>
                  )}
                </div>
                <div>
                  {pkg.pricing?.isDiscounted &&
                    pkg.pricing.discountPercentage > 0 && (
                      <Badge className="bg-sale/95 christmas:bg-gradient-to-r christmas:from-[#7f1d1d] christmas:to-[#991b1b] backdrop-blur-md border border-white/15 christmas:border-[#d4af37]/50 text-sale-foreground px-2.5 py-0.5 text-xs font-medium">
                        {pkg.pricing.discountName}
                      </Badge>
                    )}
                </div>
              </div>
            )}

            {/* Footer Content Area Overlaid on Image */}
            <div className="absolute inset-0 z-10 flex flex-col justify-end p-4 sm:p-5">
              {asHeading ? (
                <HeadingTag className="text-xl sm:text-2xl font-serif font-normal text-white line-clamp-2 mb-1.5 leading-tight drop-shadow-md tracking-tight">
                  {pkg.name}
                </HeadingTag>
              ) : (
                <div className="text-xl sm:text-2xl font-serif font-normal text-white line-clamp-2 mb-1.5 leading-tight drop-shadow-md tracking-tight">
                  {pkg.name}
                </div>
              )}

              {/* Upfront session duration & photo count for fast scannability */}
              {(pkg.duration || pkg.photos > 0) && (
                <p className="text-xs sm:text-[13px] text-white/80 font-normal mb-3 flex items-center gap-1.5 tabular-nums drop-shadow-sm">
                  {pkg.duration && <span>{pkg.duration}</span>}
                  {pkg.duration && pkg.photos > 0 && (
                    <span aria-hidden="true" className="text-white/40">
                      ·
                    </span>
                  )}
                  {pkg.photos > 0 && (
                    <span>
                      {pkg.photos} {photosLabel}
                    </span>
                  )}
                </p>
              )}

              {/* Unified Bottom Hairline Editorial Rail */}
              <div className="flex flex-row items-end justify-between pt-2.5 border-t border-white/20 group-hover:border-white/35 transition-colors duration-200">
                {/* Left: Verified Per-Package Rating (only when this package has real reviews) or neutral trust signal */}
                <div className="flex items-center tabular-nums">
                  {packageRatings?.[pkg.dbSlug] &&
                  packageRatings[pkg.dbSlug].count > 0 ? (
                    <div className="flex items-center gap-1.5">
                      <Star
                        aria-hidden="true"
                        className="h-3.5 w-3.5 fill-white text-white drop-shadow-sm"
                      />
                      <span className="text-sm font-medium text-white drop-shadow-sm">
                        {packageRatings[pkg.dbSlug].average.toFixed(1)}
                      </span>
                      <span className="text-xs text-white/75">
                        ({packageRatings[pkg.dbSlug].count})
                      </span>
                    </div>
                  ) : (
                    <span className="text-xs font-medium text-white/80 drop-shadow-sm">
                      {CARD_TRUST_LABEL_BY_LOCALE[locale] ||
                        CARD_TRUST_LABEL_BY_LOCALE.en}
                    </span>
                  )}
                </div>

                {/* Right: Transparent Live Price */}
                <div className="flex flex-col items-end justify-end leading-none">
                  {pkg.pricing?.isDiscounted && (
                    <span className="text-xs text-white/65 line-through tabular-nums drop-shadow-sm mb-0.5">
                      {formatPrice(pkg.basePrice)}
                    </span>
                  )}
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-[11px] text-white/75 lowercase tracking-wide drop-shadow-sm">
                      {pkg.isPerPerson ? t("per_person") : t("starting_from")}
                    </span>
                    <span className="text-xl lg:text-2xl font-serif font-medium text-white drop-shadow-md tracking-tight tabular-nums">
                      {formatPrice(
                        pkg.pricing?.isDiscounted
                          ? pkg.pricing.price
                          : pkg.basePrice,
                      )}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </Card>
        </Link>
      </div>
    );
  };

  return (
    <section className="py-14 sm:py-20">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        {header}

        {/* Single unified responsive DOM list: horizontal snap strip on mobile, multi-col grid on sm+ */}
        <div className="flex overflow-x-auto snap-x snap-mandatory gap-4 px-4 -mx-4 py-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:gap-6 lg:gap-8 sm:overflow-visible sm:px-0 sm:mx-0 sm:py-0">
          {sortedPackages.map((pkg) => (
            <div
              key={pkg.id}
              className="shrink-0 w-[78%] snap-center sm:w-auto sm:shrink"
            >
              {renderPackageCard(pkg, true)}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
