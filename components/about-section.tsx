"use client";

import { Award, Camera, Heart, MapPin, Star, Users } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";

interface AboutSectionProps {
  highlightsHeader?: React.ReactNode;
  ctaHeader?: React.ReactNode;
  dbPage?: any;
  locale?: string;
  founderImageUrl?: string | null;
  packagesHref?: string;
  locationsHref?: string;
  completedSessionsCount?: number;
}

export function AboutSection({
  highlightsHeader,
  ctaHeader,
  dbPage,
  locale = "en",
  founderImageUrl,
  packagesHref,
  locationsHref,
  completedSessionsCount,
}: AboutSectionProps) {
  const [imgError, setImgError] = useState(false);

  const tabout = useTranslations("about");
  const tui = useTranslations("ui");
  const taboutHighlights = useTranslations("about_highlights");
  const _taboutCta = useTranslations("about_cta");

  const normalizeIntlHref = (href: string | undefined, fallback: string) => {
    if (!href) return fallback;
    const prefix = `/${locale}/`;
    if (href.startsWith(prefix)) {
      return `/${href.slice(prefix.length)}`;
    }
    return href.startsWith("/") ? href : `/${href}`;
  };

  const resolvedPackagesHref = normalizeIntlHref(packagesHref, "/packages");
  const resolvedLocationsHref = normalizeIntlHref(locationsHref, "/locations");

  const dynAbout = dbPage?.content?.about;

  const rawSessionsLabel =
    dynAbout?.stats?.[1]?.label?.[locale] || tabout("sessions");
  const cleanSessionsLabel =
    typeof completedSessionsCount === "number"
      ? rawSessionsLabel
          .replace(
            /^(?:más\s+de\s+|plus\s+de\s+|peste\s+(?:de\s+)?|أكثر\s+من\s+)?\d+\+?\s*(?:de\s+)?/iu,
            "",
          )
          .replace(/^完成\s*\d+\+?\s*场拍摄/u, "已完成拍摄场次")
          .trim() || tabout("sessions")
      : rawSessionsLabel;
  const sessionsLabel =
    typeof completedSessionsCount === "number" && cleanSessionsLabel
      ? cleanSessionsLabel.charAt(0).toUpperCase() + cleanSessionsLabel.slice(1)
      : cleanSessionsLabel;

  const sessionsNumber =
    typeof completedSessionsCount === "number" && completedSessionsCount > 0
      ? String(completedSessionsCount)
      : dynAbout?.stats?.[1]?.number || "100+";

  const stats = [
    {
      icon: Camera,
      number: dynAbout?.stats?.[0]?.number || "15+",
      label: dynAbout?.stats?.[0]?.label?.[locale] || tabout("experience"),
    },
    {
      icon: Users,
      number: sessionsNumber,
      label: sessionsLabel,
    },
    {
      icon: Heart,
      number: dynAbout?.stats?.[2]?.number || "100%",
      label: dynAbout?.stats?.[2]?.label?.[locale] || tabout("satisfaction"),
    },
  ];

  const highlights = [
    {
      icon: Award,
      title:
        dynAbout?.highlights?.[0]?.title?.[locale] ||
        taboutHighlights("professional_quality"),
      description:
        dynAbout?.highlights?.[0]?.description?.[locale] ||
        taboutHighlights("professional_quality_desc"),
    },
    {
      icon: MapPin,
      title:
        dynAbout?.highlights?.[1]?.title?.[locale] ||
        taboutHighlights("local_knowledge"),
      description:
        dynAbout?.highlights?.[1]?.description?.[locale] ||
        taboutHighlights("local_knowledge_desc"),
    },
    {
      icon: Star,
      title:
        dynAbout?.highlights?.[2]?.title?.[locale] ||
        taboutHighlights("personalized_experience"),
      description:
        dynAbout?.highlights?.[2]?.description?.[locale] ||
        taboutHighlights("personalized_experience_desc"),
    },
  ];

  return (
    <section className="py-14 sm:py-20 bg-background">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        {/* Main Content */}
        <div className="grid lg:grid-cols-2 gap-10 sm:gap-12 lg:gap-16 items-center mx-auto mb-16 sm:mb-20">
          {/* Image */}
          <div className="relative">
            <div className="relative aspect-[4/5] rounded-2xl img-frame shadow-[var(--shadow-md)] overflow-hidden bg-muted flex flex-col items-center justify-center">
              {!imgError && (dbPage?.cover_image || founderImageUrl) ? (
                <Image
                  src={dbPage?.cover_image || founderImageUrl || ""}
                  alt="Uğur Cankurt — Professional Istanbul Photographer"
                  fill
                  className="object-cover"
                  preload
                  quality={75}
                  sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 600px"
                  onError={() => setImgError(true)}
                />
              ) : (
                <div className="flex flex-col items-center justify-center text-muted-foreground p-8 text-center space-y-4 py-32">
                  <Camera className="w-12 h-12 opacity-50" />
                  <span className="text-sm font-medium">Founder Portrait</span>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent pointer-events-none" />
            </div>
            <div className="absolute -bottom-4 sm:-bottom-5 -right-4 sm:-right-5 bg-primary text-primary-foreground p-3.5 sm:p-4 rounded-xl shadow-[var(--shadow-md)] border-4 border-background">
              <Camera className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
          </div>

          {/* Content */}
          <div className="space-y-5 sm:space-y-6">
            <div className="space-y-3">
              <p className="text-muted-foreground text-base md:text-lg leading-relaxed lg:leading-loose whitespace-pre-wrap">
                {dynAbout?.description?.[locale] || tabout("description")}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary" className="text-xs sm:text-sm">
                {tui("portrait_photography")}
              </Badge>
              <Badge variant="secondary" className="text-xs sm:text-sm">
                {tui("couple_sessions")}
              </Badge>
              <Badge variant="secondary" className="text-xs sm:text-sm">
                {tui("lifestyle")}
              </Badge>
              <Badge variant="secondary" className="text-xs sm:text-sm">
                {tui("rooftop_shoots")}
              </Badge>
            </div>

            <div className="pt-2">
              <Link
                href={resolvedPackagesHref as any}
                prefetch={true}
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "rounded-full px-7 font-medium shadow-[var(--shadow-sm)]",
                )}
              >
                {tui("view_my_work")}
              </Link>
            </div>
          </div>
        </div>

        {/* Stats — Editorial hairline metric band */}
        <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-border/70 border-y border-border/70 py-8 sm:py-10 mx-auto mb-16 sm:mb-20">
          {stats.map((stat, i) => (
            <div
              key={`stat-${stat.label}-${i}`}
              className="flex flex-col items-center text-center py-6 sm:py-2 sm:px-8"
            >
              <stat.icon
                aria-hidden="true"
                className="w-5 h-5 text-primary/75 mb-3"
              />
              <div className="text-4xl sm:text-5xl font-serif font-light text-foreground mb-1.5 tracking-tight tabular-nums">
                {stat.number}
              </div>
              <p className="text-muted-foreground font-medium text-sm">
                {stat.label}
              </p>
            </div>
          ))}
        </div>

        {/* Highlights */}
        <div className="mx-auto">
          {highlightsHeader}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
            {highlights.map((highlight, i) => (
              <Card
                key={`highlight-${highlight.title}-${i}`}
                className="p-6 sm:p-7 rounded-2xl border-border/70 bg-card shadow-[var(--shadow-sm)] hover:shadow-[var(--shadow-md)] transition-shadow duration-200 h-full"
              >
                <CardContent className="p-0 flex flex-col items-start text-left flex-1">
                  <div className="w-11 h-11 mb-5 rounded-xl bg-primary/10 border border-primary/15 flex items-center justify-center">
                    <highlight.icon className="w-5 h-5 text-primary" />
                  </div>
                  <h3 className="text-lg sm:text-xl font-serif font-normal text-foreground tracking-tight mb-2">
                    {highlight.title}
                  </h3>
                  <p className="text-muted-foreground text-sm leading-relaxed">
                    {highlight.description}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        {/* CTA */}
        <div className="text-center mt-16 sm:mt-20">
          <div className="border border-border/70 bg-muted/25 shadow-[var(--shadow-sm)] rounded-2xl p-8 sm:p-12 lg:p-16 mx-auto max-w-4xl">
            {ctaHeader}
            <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center">
              <Link
                href={resolvedLocationsHref as any}
                prefetch={true}
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "h-12 px-8 rounded-full font-medium shadow-[var(--shadow-sm)]",
                )}
              >
                {tui("check_locations")}
              </Link>
              <Link
                href={resolvedPackagesHref as any}
                prefetch={true}
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "h-12 px-8 rounded-full font-medium bg-background",
                )}
              >
                {tui("view_packages")}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
