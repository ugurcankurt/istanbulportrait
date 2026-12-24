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
import { generateNativeSlug } from "@/lib/slug-generator";
import { cn } from "@/lib/utils";
import type { AggregateRating } from "@/types/reviews";

interface PackagesSectionProps {
  header?: React.ReactNode;
  customCtaHeader?: React.ReactNode;
  aggregateRating?: AggregateRating;
  dbPackages?: PackageDB[];
  parentSlug?: string;
  activeDiscounts?: DiscountDB[] | null;
  cardHeadingLevel?: "h2" | "h3";
}

export function PackagesSection({
  header,
  customCtaHeader,
  aggregateRating,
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

        // Generate native slug if translation exists, otherwise strict fallback
        const nativeSlug = pkg.title[locale]
          ? generateNativeSlug(pkg.title[locale])
          : pkg.slug;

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

  const handlePackageClick = (pkg: any) => {
    import("@/lib/analytics").then(({ trackSelectItem }) => {
      trackSelectItem({
        id: pkg.dbSlug || pkg.id,
        name: pkg.name,
        price: pkg.pricing.price,
      });
    });
  };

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

  const renderPackageCard = (pkg: any, asHeading: boolean = true) => (
    <div
      className="relative cursor-pointer h-full"
      onClick={() => handlePackageClick(pkg)}
    >
      <Link
        href={`/${locale}/${parentSlug || "packages"}/${pkg.id}`}
        prefetch={true}
        className="block h-full group"
      >
        <Card
          className={cn(
            "relative w-full aspect-[3/4] sm:aspect-[4/5] overflow-hidden bg-card border-none rounded-2xl ring-1 ring-foreground/5 transition-[transform,box-shadow] duration-500 ease-out motion-safe:hover:-translate-y-1.5 group-hover:shadow-lg group-focus-visible:ring-2 group-focus-visible:ring-ring christmas:ring-1 christmas:ring-[#d4af37]/20",
            pkg.popular
              ? "shadow-md ring-primary/40 sm:scale-[1.02] christmas:ring-[#d4af37]/45"
              : "shadow-sm",
          )}
        >
          {/* Background Image */}
          {pkg.image ? (
            <Image
              src={pkg.image}
              alt={getPackageImageAlt(pkg.name)}
              fill
              className="object-cover transition-transform duration-700 ease-out motion-safe:group-hover:scale-105"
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

          {/* Gradients for text readability and top badges */}
          <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/60 to-transparent z-0 pointer-events-none" />
          <div className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-black/90 via-black/45 to-transparent z-0 pointer-events-none" />

          {/* Top Left Badges */}
          <div className="absolute top-3 start-3 z-10 flex flex-col gap-2 items-start">
            {pkg.isPerPerson && (
              <Badge className="bg-black/45 backdrop-blur-md border border-white/20 text-white px-2.5 py-1 text-[11px] tracking-[0.14em] uppercase font-medium">
                {t("per_person")}
              </Badge>
            )}
          </div>

          {/* Seasonal Discount Badge (Top Right) */}
          <div className="absolute top-3 end-3 z-10 flex flex-col gap-2 items-end">
            {pkg.popular && (
              <Badge className="bg-primary/90 backdrop-blur-md border border-white/20 text-primary-foreground px-3 py-1 text-[11px] sm:text-xs tracking-[0.14em] uppercase font-semibold">
                {tui("most_popular")}
              </Badge>
            )}
            {pkg.pricing?.isDiscounted &&
              pkg.pricing.discountPercentage > 0 && (
                <Badge className="bg-red-600/90 christmas:bg-gradient-to-r christmas:from-[#7f1d1d] christmas:to-[#991b1b] backdrop-blur-md border border-red-500 christmas:border-[#d4af37]/50 text-white px-2.5 py-1 text-xs tracking-wide font-medium">
                  {pkg.pricing.discountName}
                </Badge>
              )}
          </div>

          {/* Footer Content Area Overlaid on Image */}
          <div className="absolute inset-0 z-10 flex flex-col justify-end p-4 sm:p-5">
            {asHeading ? (
              <HeadingTag className="text-xl sm:text-2xl lg:text-[1.625rem] font-serif font-normal text-white line-clamp-2 mb-2 leading-tight drop-shadow-md tracking-tight">
                {pkg.name}
              </HeadingTag>
            ) : (
              <div className="text-xl sm:text-2xl lg:text-[1.625rem] font-serif font-normal text-white line-clamp-2 mb-2 leading-tight drop-shadow-md tracking-tight">
                {pkg.name}
              </div>
            )}

            <div className="flex flex-row items-end justify-between pt-2 border-t border-white/20">
              {/* Left: Review Rating */}
              <div className="flex items-center">
                {aggregateRating ? (
                  <div className="flex items-center gap-1.5">
                    <Star className="h-4 w-4 fill-white text-white drop-shadow-sm" />
                    <span className="text-sm font-medium text-white drop-shadow-sm">
                      {aggregateRating.average}
                    </span>
                    <span className="text-xs text-white/80">
                      ({aggregateRating.count})
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <Star className="h-4 w-4 fill-white text-white drop-shadow-sm" />
                    <span className="text-sm font-medium text-white drop-shadow-sm">
                      5.0
                    </span>
                  </div>
                )}
              </div>

              {/* Right: Price */}
              <div className="flex flex-col items-end justify-end leading-none">
                {pkg.pricing?.isDiscounted && (
                  <span className="text-xs text-white/70 line-through tabular-nums drop-shadow-sm mb-0.5">
                    {formatPrice(pkg.basePrice)}
                  </span>
                )}
                <div className="flex items-end gap-1.5">
                  <span className="text-xs text-white/85 lowercase tracking-wide drop-shadow-md pb-[2px]">
                    {t("starting_from")} /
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

  return (
    <section className="py-8 sm:py-10">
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
