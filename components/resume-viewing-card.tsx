"use client";

import { Clock, History, Images } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import { useCurrency } from "@/contexts/currency-context";
import type { DiscountDB } from "@/lib/discount-service";
import { extractPhotosCount } from "@/lib/features-parser";
import { calculateDiscountedPrice } from "@/lib/pricing";
import { generateNativeSlug } from "@/lib/slug-generator";
import { cn } from "@/lib/utils";
import type { PackageId } from "@/lib/validations";
import { usePackagesStore } from "@/stores/packages-store";

export interface LastVisited {
  id: PackageId;
  timestamp: number;
}

interface ResumeViewingCardProps {
  visitedPackages?: LastVisited[];
  showTitle?: boolean;
  withContainer?: boolean;
  isMainTitle?: boolean;
  activeDiscounts?: DiscountDB[] | null;
  packagesHref?: string;
}

export function ResumeViewingCard({
  visitedPackages: initialPackages,
  showTitle = true,
  withContainer = true,
  isMainTitle = false,
  activeDiscounts = null,
  packagesHref,
}: ResumeViewingCardProps) {
  const [localVisited, setLocalVisited] = useState<LastVisited[]>([]);
  const _t = useTranslations("packages");
  const thero = useTranslations("hero");
  const tui = useTranslations("ui");

  const visitedPackages = initialPackages ?? localVisited;
  const { packages, fetchPackages } = usePackagesStore();

  useEffect(() => {
    fetchPackages();
  }, [fetchPackages]);

  useEffect(() => {
    if (!initialPackages) {
      const stored = localStorage.getItem("visited_packages");
      if (stored) {
        try {
          const data: LastVisited[] = JSON.parse(stored);
          const now = Date.now();
          const thirtySixHours = 36 * 60 * 60 * 1000;

          const validPackages = data.filter(
            (p) => now - p.timestamp < thirtySixHours,
          );
          setLocalVisited(validPackages);

          if (validPackages.length !== data.length) {
            localStorage.setItem(
              "visited_packages",
              JSON.stringify(validPackages),
            );
          }
        } catch (e) {
          console.error("Error parsing visited_packages", e);
        }
      }
    }
  }, [initialPackages]);

  const locale = useLocale();
  const { formatPrice } = useCurrency();

  const format = useFormatter();

  const resolvedVisited =
    packages.length > 0
      ? visitedPackages.filter((v) => packages.some((p) => p.slug === v.id))
      : [];

  if (resolvedVisited.length === 0) return null;

  const today = new Date();

  // Only enable loop and duplication if we have enough items to avoid seeing the same item twice in the same view
  const isLoopable = resolvedVisited.length > 3;

  // Ensure we have enough items for a smooth infinite loop when loop is enabled
  // If we have few items (but enough to loop), repeat them to fill the carousel
  const displayPackages =
    isLoopable && resolvedVisited.length < 8
      ? Array.from({ length: Math.ceil(8 / resolvedVisited.length) }).flatMap(
          () => resolvedVisited,
        )
      : resolvedVisited;

  const content = (
    <div
      className={cn("flex flex-col gap-3 sm:gap-4", !withContainer && "w-full")}
    >
      {showTitle &&
        (isMainTitle ? (
          <h2 className="font-serif text-lg sm:text-xl lg:text-2xl text-white/95 drop-shadow-md text-start tracking-tight leading-tight">
            {thero("resume_title")}
          </h2>
        ) : (
          <div className="font-serif text-lg sm:text-xl lg:text-2xl text-white/95 drop-shadow-md text-start tracking-tight leading-tight">
            {thero("resume_title")}
          </div>
        ))}

      <div className="relative">
        <Carousel
          opts={{
            align: "start",
            loop: isLoopable,
            skipSnaps: false,
            breakpoints: {
              "(min-width: 640px)": { align: "start" },
            },
          }}
          className="w-full"
        >
          <CarouselContent className="-ms-2 md:-ms-4">
            {displayPackages.map((visited, index) => {
              const packageId = visited.id as PackageId;
              const packageDb = packages.find((p) => p.slug === packageId);
              if (!packageDb) return null;

              const basePrice = Number(packageDb.price);
              const pricing = calculateDiscountedPrice(
                basePrice,
                activeDiscounts,
                null,
                today,
              );

              // Use dynamic translations
              const locFeatures =
                packageDb.features[locale] || packageDb.features.en || [];
              const locName =
                packageDb.title[locale] ||
                packageDb.title.en ||
                packageDb.slug ||
                packageId;
              const locDuration =
                packageDb.duration[locale] || packageDb.duration.en || "";
              const locPhotos = extractPhotosCount(locFeatures);
              const packageImage = packageDb.cover_image || "";

              const nativeSlug = packageDb.title[locale]
                ? generateNativeSlug(packageDb.title[locale]) || packageDb.slug
                : packageDb.slug;

              return (
                <CarouselItem
                  key={`${packageId}-${index}`}
                  className="ps-2 md:ps-4 basis-full"
                >
                  <Link
                    href={`/${locale}${packagesHref ? (packagesHref.startsWith("/") ? packagesHref : `/${packagesHref}`) : "/packages"}/${nativeSlug}`}
                    prefetch={false}
                    className="group block w-full"
                  >
                    <Card className="relative flex flex-row items-stretch overflow-hidden p-2.5 gap-3.5 border border-border/70 bg-card/95 backdrop-blur-md text-card-foreground transition-shadow duration-200 shadow-[var(--shadow-md)] hover:shadow-[var(--shadow-lg)] rounded-2xl">
                      <div className="relative w-28 sm:w-32 h-32 sm:h-36 overflow-hidden shrink-0 rounded-xl bg-muted img-frame">
                        {/* History Badge */}
                        <div className="absolute top-2 start-2 flex items-center gap-1 text-xs font-medium bg-black/65 text-white backdrop-blur-sm px-2 py-0.5 rounded-full z-10 border border-white/15 tabular-nums">
                          <History className="w-2.5 h-2.5" aria-hidden="true" />
                          <span>
                            {format.relativeTime(new Date(visited.timestamp))}
                          </span>
                        </div>
                        {packageImage ? (
                          <Image
                            src={packageImage}
                            alt={locName}
                            fill
                            className="object-cover transition-transform duration-500 ease-out motion-safe:group-hover:scale-[1.04]"
                            sizes="(max-width: 640px) 128px, 160px"
                          />
                        ) : (
                          <div className="w-full h-full bg-muted flex items-center justify-center">
                            <Images className="w-5 h-5 text-muted-foreground/40" />
                          </div>
                        )}
                      </div>
                      <CardHeader className="flex-1 min-w-0 flex flex-col justify-between p-0 py-1 pe-2">
                        <div className="space-y-1.5">
                          <div className="font-serif text-base sm:text-lg leading-snug group-hover:text-primary transition-colors line-clamp-2 text-foreground">
                            {locName}
                          </div>

                          <div className="flex items-center gap-2.5 text-xs text-muted-foreground font-medium tabular-nums">
                            <div className="flex items-center gap-1">
                              <Clock className="w-3 h-3" aria-hidden="true" />
                              <span>{locDuration}</span>
                            </div>
                            <div className="flex items-center gap-1">
                              <Images className="w-3 h-3" aria-hidden="true" />
                              <span>
                                {locPhotos} {tui("photos")}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center flex-wrap gap-2 mt-2 pb-0.5 tabular-nums">
                          <div className="flex items-baseline gap-1.5">
                            <span className="text-lg sm:text-xl font-serif font-medium text-foreground">
                              {formatPrice(pricing.price)}
                            </span>
                            {pricing.isDiscounted && (
                              <span className="text-xs text-muted-foreground line-through">
                                {formatPrice(basePrice)}
                              </span>
                            )}
                          </div>
                          {pricing.isDiscounted &&
                            pricing.discountPercentage > 0 && (
                              <Badge className="bg-sale border border-sale/30 text-sale-foreground px-2 py-0.5 text-xs font-medium whitespace-nowrap">
                                {pricing.discountName}
                              </Badge>
                            )}
                        </div>
                      </CardHeader>
                    </Card>
                  </Link>
                </CarouselItem>
              );
            })}
          </CarouselContent>
          {resolvedVisited.length > 1 && (
            <div className="flex items-center justify-end gap-2 mt-2.5">
              <CarouselPrevious className="static translate-y-0 h-8 w-8 bg-black/40 border-white/20 hover:bg-black/60 text-white" />
              <CarouselNext className="static translate-y-0 h-8 w-8 bg-black/40 border-white/20 hover:bg-black/60 text-white" />
            </div>
          )}
        </Carousel>
      </div>
    </div>
  );

  if (withContainer) {
    return (
      <section className="py-8 sm:py-10 animate-in fade-in slide-in-from-bottom-2 duration-300 fill-mode-both">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">{content}</div>
      </section>
    );
  }

  return content;
}
