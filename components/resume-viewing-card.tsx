"use client";

import { ArrowRight, Clock, History, Images } from "lucide-react";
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
                  // biome-ignore lint/suspicious/noArrayIndexKey: Carousel items may duplicate for loop
                  key={`${packageId}-${index}`}
                  className="ps-2 md:ps-4 basis-full"
                >
                  <Link
                    href={`/${locale}${packagesHref ? (packagesHref.startsWith("/") ? packagesHref : `/${packagesHref}`) : "/packages"}/${nativeSlug}`}
                    prefetch={false}
                    className="group block w-full rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  >
                    <Card className="relative flex flex-row items-stretch overflow-hidden p-2.5 gap-3.5 border border-border/75 hover:border-primary/35 bg-card/95 backdrop-blur-md text-card-foreground transition-[box-shadow,border-color,transform] duration-300 ease-out motion-safe:hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0 shadow-[var(--shadow-md)] hover:shadow-[var(--shadow-lg)] rounded-2xl">
                      {/* Unobstructed Portrait Thumbnail */}
                      <div className="relative w-24 sm:w-28 h-28 sm:h-32 overflow-hidden shrink-0 rounded-xl bg-muted img-frame ring-1 ring-inset ring-black/5 dark:ring-white/10">
                        {packageImage ? (
                          <Image
                            src={packageImage}
                            alt={locName}
                            fill
                            className="object-cover transition-transform duration-300 ease-out motion-safe:group-hover:scale-[1.03] motion-reduce:transform-none"
                            sizes="(max-width: 640px) 112px, 128px"
                          />
                        ) : (
                          <div className="w-full h-full bg-muted flex items-center justify-center">
                            <Images className="w-5 h-5 text-muted-foreground/40" />
                          </div>
                        )}
                      </div>
                      <CardHeader className="flex-1 min-w-0 flex flex-col justify-between p-0 py-0.5 pe-1.5">
                        <div className="space-y-1">
                          {/* Quiet Uppercase Timestamp Eyebrow */}
                          <p className="inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-wider text-muted-foreground tabular-nums">
                            <History
                              className="w-3 h-3 shrink-0"
                              aria-hidden="true"
                            />
                            <span>
                              {format.relativeTime(new Date(visited.timestamp))}
                            </span>
                          </p>

                          <div className="font-serif text-base sm:text-lg leading-snug group-hover:text-primary transition-colors line-clamp-1 text-foreground">
                            {locName}
                          </div>

                          <div className="flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
                            {locDuration && (
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3 h-3" aria-hidden="true" />
                                {locDuration}
                              </span>
                            )}
                            {locDuration && locPhotos > 0 && (
                              <span aria-hidden="true" className="text-border">
                                ·
                              </span>
                            )}
                            {locPhotos > 0 && (
                              <span>
                                {locPhotos} {tui("photos")}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Shared Bottom Hairline Price Rail */}
                        <div className="flex items-center justify-between gap-2 pt-2 mt-2 border-t border-border/60 group-hover:border-primary/25 transition-colors tabular-nums">
                          <div className="flex items-center flex-wrap gap-1.5">
                            <span className="text-base sm:text-lg font-serif font-medium text-foreground leading-none">
                              {formatPrice(pricing.price)}
                            </span>
                            {pricing.isDiscounted && (
                              <span className="text-xs text-muted-foreground line-through">
                                {formatPrice(basePrice)}
                              </span>
                            )}
                            {pricing.isDiscounted &&
                              pricing.discountPercentage > 0 && (
                                <Badge className="bg-sale border border-sale/30 text-sale-foreground px-1.5 py-0 text-[10px] font-medium whitespace-nowrap">
                                  {pricing.discountName}
                                </Badge>
                              )}
                          </div>
                          <ArrowRight
                            aria-hidden="true"
                            className="w-4 h-4 shrink-0 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-[transform,color] duration-200 motion-reduce:transition-none"
                          />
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
