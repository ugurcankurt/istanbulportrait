"use client";

import { ArrowLeft, Home, MapPin } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { CORE_PAGE_LOCALIZED_SLUGS } from "@/lib/core-page-slugs";
import type { PublicSiteSettings, SiteSettings } from "@/lib/settings-service";

interface NotFoundContentProps {
  locale: string;
  title: string;
  subtitle: string;
  description: string;
  homeButton: string;
  packagesButton: string;
  goBack: string;
  settings?: PublicSiteSettings | SiteSettings | null;
  packagesHref?: string;
}

export function NotFoundContent({
  locale,
  title,
  subtitle,
  description,
  homeButton,
  packagesButton,
  goBack,
  settings,
  packagesHref,
}: NotFoundContentProps) {
  const [imgError, setImgError] = useState(false);
  const bgImage = settings?.default_og_image_url || settings?.founder_image_url;

  return (
    <div className="relative min-h-[100dvh] md:min-h-[calc(100dvh-140px)] flex items-center justify-center overflow-hidden bg-neutral-950">
      {/* Background Image with Calm Atmospheric Scrim */}
      <div className="absolute inset-0 z-0">
        {!imgError && bgImage && (
          <Image
            src={bgImage}
            alt="Istanbul photoshoot"
            fill
            className="object-cover"
            priority={false}
            quality={75}
            sizes="100vw"
            onError={() => setImgError(true)}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/65 to-black/85" />
      </div>

      {/* Content */}
      <div className="relative z-10 container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto py-12 sm:py-16">
          {/* Logo */}
          <div className="mb-8">
            <Link
              href={`/${locale}`}
              className="inline-block rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black/70"
            >
              {settings?.logo_dark_url || settings?.logo_url ? (
                <Image
                  src={settings.logo_dark_url || settings.logo_url || ""}
                  alt={settings.site_name || "Istanbul Photographer Logo"}
                  width={200}
                  height={56}
                  className="h-8 sm:h-10 w-auto mx-auto drop-shadow-sm"
                  priority
                />
              ) : (
                <span className="text-2xl sm:text-3xl font-serif font-normal text-white tracking-tight">
                  {settings?.site_name || "Istanbul Portrait"}
                </span>
              )}
            </Link>
          </div>

          {/* 404 Display Numeral */}
          <p className="text-7xl sm:text-8xl lg:text-9xl font-serif font-normal text-white/25 leading-none tracking-tight tabular-nums mb-4">
            404
          </p>

          {/* Title */}
          <h1 className="text-fluid-h1 font-serif font-normal text-white mb-3 text-balance">
            {title}
          </h1>

          {/* Subtitle */}
          <p className="text-base sm:text-lg text-white/90 mb-3 font-normal">
            {subtitle}
          </p>

          {/* Description */}
          <p className="text-sm sm:text-base text-white/75 mb-8 max-w-[52ch] mx-auto leading-relaxed">
            {description}
          </p>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center items-stretch sm:items-center">
            <Button
              nativeButton={false}
              render={
                <Link
                  href={`/${locale}`}
                  className="flex items-center justify-center gap-2"
                />
              }
              size="lg"
              className="w-full sm:w-auto h-12 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground shadow-[var(--shadow-md)] px-7"
            >
              <Home className="w-4 h-4" aria-hidden="true" />
              <span className="text-sm sm:text-base font-medium">
                {homeButton}
              </span>
            </Button>

            <Button
              nativeButton={false}
              render={
                <Link
                  href={
                    packagesHref ||
                    `/${locale}/${CORE_PAGE_LOCALIZED_SLUGS.packages[locale] || "packages"}`
                  }
                  className="flex items-center justify-center gap-2"
                />
              }
              variant="outline"
              size="lg"
              className="w-full sm:w-auto h-12 rounded-full text-white border-white/35 bg-black/25 backdrop-blur-md hover:bg-white/15 hover:text-white px-7"
            >
              <MapPin className="w-4 h-4" aria-hidden="true" />
              <span className="text-sm sm:text-base font-medium">
                {packagesButton}
              </span>
            </Button>
          </div>

          {/* Back Link */}
          <div className="mt-8 pt-6 border-t border-white/15">
            <Button
              variant="ghost"
              size="default"
              className="text-white/70 hover:text-white hover:bg-white/10 rounded-full transition-colors duration-200 px-5"
              onClick={() => window.history.back()}
            >
              <ArrowLeft className="w-4 h-4 mr-2" aria-hidden="true" />
              <span className="text-sm">{goBack}</span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
