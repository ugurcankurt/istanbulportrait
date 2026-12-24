"use client";

import { ArrowRight, Clock, Image as ImageIcon, MapPin } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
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

  const cleanTags = (location.tags || [])
    .flatMap((tagStr) =>
      tagStr
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    )
    .slice(0, 2)
    .map((tag) => tag.replace(/-/g, " "));

  return (
    <div className="h-full">
      <Link
        href={baseHref}
        prefetch={true}
        className="block group h-full rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        <Card className="overflow-hidden h-full flex flex-col rounded-2xl transition-[transform,box-shadow,border-color] duration-300 ease-out motion-safe:hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0 hover:shadow-[var(--shadow-md)] hover:border-primary/30 shadow-[var(--shadow-sm)] border-border/75 bg-card py-0 gap-0">
          {/* Unobstructed Location Photograph — zero overlaid pills or heavy scrim */}
          <div className="relative aspect-[16/10] sm:aspect-[4/3] overflow-hidden bg-muted img-frame shrink-0 after:pointer-events-none after:absolute after:inset-0 after:ring-1 after:ring-inset after:ring-black/5 dark:after:ring-white/5">
            {location.cover_image ? (
              <Image
                src={location.cover_image}
                alt={`${dynamicTitle} — ${locationAltSuffix}`}
                fill
                className="object-cover object-center transition-transform duration-300 ease-out motion-safe:group-hover:scale-[1.03] motion-reduce:transform-none"
                style={{ viewTransitionName: `location-cover-${dynamicSlug}` }}
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, (max-width: 1280px) 33vw, 25vw"
                preload={priority ?? false}
                quality={75}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-muted-foreground/30">
                <ImageIcon className="w-10 h-10" />
              </div>
            )}
          </div>

          {/* Editorial Content */}
          <CardContent className="p-4 sm:p-5 flex-1 flex flex-col">
            {cleanTags.length > 0 && (
              <p className="text-[11px] font-medium tracking-wider uppercase text-muted-foreground mb-1.5 truncate">
                {cleanTags.join(" · ")}
              </p>
            )}

            <HeadingTag className="text-xl sm:text-[22px] font-serif font-normal text-foreground leading-snug tracking-tight mb-2 group-hover:text-primary transition-colors line-clamp-2">
              {dynamicTitle}
            </HeadingTag>

            {dynamicDesc && (
              <p className="text-sm text-muted-foreground leading-relaxed line-clamp-2 mb-4">
                {dynamicDesc}
              </p>
            )}

            {/* Unified Bottom Hairline Editorial Rail */}
            <div className="mt-auto pt-3 border-t border-border/60 group-hover:border-primary/25 transition-colors flex items-center justify-between gap-2 text-xs text-muted-foreground tabular-nums">
              <div className="flex items-center gap-1.5 min-w-0">
                {dynamicBestTime ? (
                  <>
                    <Clock
                      aria-hidden="true"
                      className="w-3.5 h-3.5 text-primary/80 shrink-0"
                    />
                    <span className="truncate">{dynamicBestTime}</span>
                  </>
                ) : (
                  <>
                    <MapPin
                      aria-hidden="true"
                      className="w-3.5 h-3.5 text-primary/80 shrink-0"
                    />
                    <span className="truncate">{t("explore")}</span>
                  </>
                )}
              </div>

              <ArrowRight
                aria-hidden="true"
                className="w-4 h-4 shrink-0 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-[transform,color] duration-200 motion-reduce:transition-none"
              />
            </div>
          </CardContent>
        </Card>
      </Link>
    </div>
  );
}
