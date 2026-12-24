import { Star } from "lucide-react";
import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { FestiveHeroBokeh } from "@/components/festive-hero-bokeh";
import { HeroClientWrapper } from "@/components/hero-client-wrapper";
import type { DiscountDB } from "@/lib/discount-service";

const HERO_TRUST_COPY: Record<
  string,
  { reviews: string; since: string; deposit: string; delivery: string }
> = {
  en: {
    reviews: "Google Reviews",
    since: "Since 2011",
    deposit: "€0 Upfront Deposit",
    delivery: "48h Delivery",
  },
  de: {
    reviews: "Google-Bewertungen",
    since: "Seit 2011",
    deposit: "0 € Anzahlung",
    delivery: "Lieferung in 48 Std.",
  },
  fr: {
    reviews: "Avis Google",
    since: "Depuis 2011",
    deposit: "0 € d'acompte",
    delivery: "Livraison 48h",
  },
  es: {
    reviews: "Reseñas Google",
    since: "Desde 2011",
    deposit: "0 € anticipo",
    delivery: "Entrega en 48h",
  },
  ru: {
    reviews: "Отзывов в Google",
    since: "С 2011 года",
    deposit: "Без предоплаты",
    delivery: "Фото за 48 ч",
  },
  ro: {
    reviews: "Recenzii Google",
    since: "Din 2011",
    deposit: "Fără avans",
    delivery: "Livrare în 48h",
  },
};

export async function HeroSection({
  title,
  subtitle,
  backgroundImage,
  activeDiscounts,
  packagesHref,
  locationsHref,
  isChristmas = false,
  aggregateRating,
  locale = "en",
}: {
  title?: string;
  subtitle?: string;
  backgroundImage?: string;
  activeDiscounts?: DiscountDB[] | null;
  packagesHref?: string;
  locationsHref?: string;
  isChristmas?: boolean;
  aggregateRating?: { average: number; count: number } | null;
  locale?: string;
} = {}) {
  const tui = await getTranslations("ui");
  const trust = HERO_TRUST_COPY[locale] || HERO_TRUST_COPY.en;

  return (
    <section className="relative min-h-[64dvh] sm:min-h-[82dvh] overflow-hidden flex items-center justify-center">
      {/* Background Image with Gradient Overlay - Critical LCP Element */}
      <div className="absolute inset-0 z-0">
        {backgroundImage && (
          <Image
            src={backgroundImage}
            alt={title || "Professional Istanbul photographer"}
            fill
            className="object-cover"
            preload
            quality={60}
            sizes="100vw"
            placeholder="blur"
            blurDataURL="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAAIAAoDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwA3gAA//9k="
          />
        )}
        {/* Modern Gradient Overlay */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/20 to-black/75" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/55 via-black/10 to-transparent hidden lg:block" />
      </div>

      {isChristmas && <FestiveHeroBokeh />}

      {/* Content Wrapper */}
      <div className="relative z-10 container mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 md:py-16 lg:py-20 flex lg:justify-start">
        <div className="text-left text-white w-full max-w-6xl">
          <HeroClientWrapper
            packagesButtonText={tui("packages_button")}
            checkLocationsButtonText={tui("check_locations")}
            activeDiscounts={activeDiscounts}
            packagesHref={packagesHref}
            locationsHref={locationsHref}
          >
            {/* First-screen trust proof bar (mobile & desktop above the fold) */}
            <div className="inline-flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-full border border-white/15 bg-black/40 backdrop-blur-md px-3.5 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm text-white/95 mb-5 sm:mb-6 tabular-nums">
              {aggregateRating && aggregateRating.count > 0 && (
                <>
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <Star
                      aria-hidden="true"
                      className="w-3.5 h-3.5 fill-white text-white"
                    />
                    {aggregateRating.average.toFixed(1)} (
                    {aggregateRating.count}{" "}
                    <span className="hidden sm:inline">{trust.reviews}</span>
                    <span className="sm:hidden">Google</span>
                    {")"}
                  </span>
                  <span aria-hidden="true" className="text-white/40">
                    ·
                  </span>
                </>
              )}
              <span className="hidden sm:inline">{trust.since}</span>
              <span
                aria-hidden="true"
                className="hidden sm:inline text-white/40"
              >
                ·
              </span>
              <span>{trust.deposit}</span>
              <span
                aria-hidden="true"
                className="hidden sm:inline text-white/40"
              >
                ·
              </span>
              <span className="hidden sm:inline">{trust.delivery}</span>
            </div>

            {/* Main Title - Server Rendered for LCP */}
            <h1 className="text-fluid-display font-serif font-normal mb-5 sm:mb-6 drop-shadow-[0_2px_24px_rgba(0,0,0,0.45)] text-white text-balance max-w-3xl">
              {title}
            </h1>

            {/* Subtitle - Server Rendered */}
            <p className="text-base md:text-lg mb-7 sm:mb-9 text-white/90 leading-relaxed font-normal drop-shadow-md max-w-[54ch]">
              {subtitle}
            </p>
          </HeroClientWrapper>
        </div>
      </div>
    </section>
  );
}
