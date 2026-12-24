"use client";

import { ArrowRight, Clock, MapPin } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import type { LocationDB } from "@/lib/locations-service";
import { generateNativeSlug } from "@/lib/slug-generator";

interface LocationCardProps {
  location: LocationDB;
  index: number;
  parentSlug?: string;
  priority?: boolean;
  headingLevel?: "h2" | "h3";
}

export function LocationCard({
  location,
  index,
  parentSlug,
  priority,
  headingLevel = "h3",
}: LocationCardProps) {
  const HeadingTag = headingLevel;
  const locale = useLocale();
  const t = useTranslations("locations");

  const dynamicTitle = location.title?.[locale] || location.title?.en || "";
  const dynamicDesc =
    location.description?.[locale] || location.description?.en || "";
  const dynamicBestTime =
    location.best_time?.[locale] || location.best_time?.en || "";
  const dynamicSlug = dynamicTitle
    ? generateNativeSlug(dynamicTitle) || location.slug
    : location.slug;

  const baseHref = `/${locale}/${parentSlug || "locations"}/${dynamicSlug}`;

  const locationAltSuffixByLocale: Record<string, string> = {
    en: "Istanbul photoshoot location",
    de: "Fotoshooting-Ort in Istanbul",
    fr: "Lieu de séance photo à Istanbul",
    es: "Lugar de sesión de fotos en Estambul",
    ru: "Локация для фотосессии в Стамбуле",
    ro: "Locație ședință foto în Istanbul",
  };
  const locationAltSuffix =
    locationAltSuffixByLocale[locale] || locationAltSuffixByLocale.en;

  return (
    <div className="h-full cursor-pointer">
      <Link href={baseHref} prefetch={true} className="block group h-full">
        <Card className="overflow-hidden h-full transition-[transform,box-shadow,border-color] duration-300 ease-out motion-safe:hover:-translate-y-0.5 hover:shadow-[var(--shadow-md)] hover:border-border shadow-[var(--shadow-sm)] border-border/70 bg-card py-0 gap-0">
          {/* Image Container - More compact aspect ratio */}
          <div className="relative aspect-[16/10] sm:aspect-[4/3] overflow-hidden img-frame">
            {location.cover_image && (
              <Image
                src={location.cover_image}
                alt={`${dynamicTitle} — ${locationAltSuffix}`}
                fill
                className="object-cover object-center transition-transform duration-500 ease-out motion-safe:group-hover:scale-[1.04]"
                style={{ viewTransitionName: `location-cover-${dynamicSlug}` }}
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, (max-width: 1280px) 33vw, 25vw"
                preload={priority ?? false}
                quality={75}
              />
            )}

            {/* Gradient Overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent opacity-80 group-hover:opacity-90 transition-opacity" />

            {/* Top Badges Row — Single flex row prevents overlap on long time strings */}
            <div className="absolute top-2.5 inset-x-2.5 flex items-start justify-between gap-2 z-10">
              <div className="flex flex-wrap gap-1 min-w-0">
                {location.tags
                  .flatMap((t) =>
                    t
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  )
                  .slice(0, 1)
                  .map((tag) => (
                    <Badge
                      key={tag}
                      variant="secondary"
                      className="bg-background/90 backdrop-blur-md text-foreground border-border/50 text-xs font-medium px-2 py-0.5 shadow-sm capitalize truncate max-w-[116px]"
                    >
                      {tag.replace(/-/g, " ")}
                    </Badge>
                  ))}
              </div>

              {dynamicBestTime && (
                <Badge className="bg-primary/95 text-primary-foreground text-xs font-medium shadow-sm shrink-0 max-w-[58%] truncate">
                  <Clock className="w-3 h-3 mr-1 shrink-0" />
                  <span className="truncate">{dynamicBestTime}</span>
                </Badge>
              )}
            </div>

            {/* Location Name on Image - Bottom Left */}
            <div className="absolute bottom-2 sm:bottom-3 left-2 sm:left-3 right-2 sm:right-3">
              <HeadingTag className="text-white text-base sm:text-lg lg:text-xl font-serif font-normal drop-shadow-lg tracking-tight">
                {dynamicTitle}
              </HeadingTag>
            </div>
          </div>

          {/* Content */}
          <CardContent className="p-3 sm:p-4">
            {/* Description */}
            <p className="text-xs sm:text-sm text-muted-foreground/90 leading-relaxed line-clamp-2 mb-3 min-h-[2.5rem] sm:min-h-[2.75rem]">
              {dynamicDesc}
            </p>

            {/* Footer */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3 text-xs text-muted-foreground tabular-nums">
                <div className="flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-primary/70" />
                  <span>
                    {location.coordinates
                      ? `${location.coordinates.lat.toFixed(2)}, ${location.coordinates.lng.toFixed(2)}`
                      : t("explore")}
                  </span>
                </div>
              </div>

              {/* Arrow indicator */}
              <div className="flex items-center text-primary group-hover:translate-x-1 transition-transform duration-200">
                <ArrowRight className="w-4 h-4" />
              </div>
            </div>
          </CardContent>
        </Card>
      </Link>
    </div>
  );
}
