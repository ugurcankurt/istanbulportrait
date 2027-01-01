import { Star } from "lucide-react";
import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { FestiveHeroBokeh } from "@/components/festive-hero-bokeh";
import { HeroClientWrapper } from "@/components/hero-client-wrapper";
import type { DiscountDB } from "@/lib/discount-service";
import { toStorageProxyPath } from "@/lib/seo-utils";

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
    <section className="relative flex flex-col sm:flex-row sm:items-end sm:min-h-[86dvh] overflow-hidden bg-neutral-950">
      {/* Background Image — Natural landscape frame on mobile (<sm) keeps faces 100% unobstructed; full-bleed on sm+ */}
      <div className="relative h-[36dvh] min-h-[240px] w-full shrink-0 sm:absolute sm:inset-0 sm:h-full z-0">
        {backgroundImage && (
          <Image
            src={toStorageProxyPath(backgroundImage)}
            alt={title || "Professional Istanbul photographer"}
            fill
            className="object-cover object-[center_58%] sm:object-[center_62%]"
            preload
            fetchPriority="high"
            quality={60}
            sizes="100vw"
            placeholder="blur"
            blurDataURL="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAAIAAoDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwA3gAA//9k="
          />
        )}
        {/* Mobile bottom feather melts portrait seamlessly into dark editorial stage */}
        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-neutral-950 via-neutral-950/60 to-transparent sm:hidden" />
        {/* Desktop bottom-weighted scrim keeps upper portrait clear while guaranteeing AA contrast on copy */}
        <div className="hidden sm:block absolute inset-0 bg-gradient-to-b from-black/15 via-black/20 via-42% to-black/90" />
        <div className="hidden lg:block absolute inset-0 bg-gradient-to-tr from-black/65 via-black/20 to-transparent" />
      </div>

      {isChristmas && <FestiveHeroBokeh />}

      {/* Bottom-Anchored Editorial Content Wrapper */}
      <div className="relative z-10 container mx-auto px-4 sm:px-6 lg:px-8 -mt-5 sm:mt-0 sm:pt-[40dvh] lg:pt-56 pb-6 sm:pb-10 lg:pb-12 w-full">
        <div className="text-left text-white w-full">
          <HeroClientWrapper
            packagesButtonText={tui("packages_button")}
            checkLocationsButtonText={tui("check_locations")}
            activeDiscounts={activeDiscounts}
            packagesHref={packagesHref}
            locationsHref={locationsHref}
          >
            {/* Main Title — Server Rendered for LCP */}
            <h1 className="text-fluid-display font-serif font-normal mb-3 sm:mb-4 drop-shadow-[0_2px_20px_rgba(0,0,0,0.45)] text-white text-balance max-w-2xl">
              {title}
            </h1>

            {/* Subtitle — Server Rendered */}
            <p className="text-sm sm:text-base md:text-lg mb-5 sm:mb-7 text-white/90 leading-relaxed font-normal drop-shadow-sm max-w-[46ch]">
              {subtitle}
            </p>
          </HeroClientWrapper>

          {/* Signature Hairline Editorial Proof Rail */}
          <div className="mt-5 sm:mt-9 pt-3.5 sm:pt-5 border-t border-white/20 flex flex-wrap items-center gap-x-3 sm:gap-x-5 gap-y-1.5 text-xs sm:text-sm text-white/90 tabular-nums">
            {aggregateRating && aggregateRating.count > 0 && (
              <>
                <span className="inline-flex items-center gap-1.5 font-medium text-white">
                  <Star
                    aria-hidden="true"
                    className="w-3.5 h-3.5 fill-white text-white"
                  />
                  <span>
                    {aggregateRating.average.toFixed(1)} (
                    {aggregateRating.count}{" "}
                    <span className="hidden sm:inline">{trust.reviews}</span>
                    <span className="sm:hidden">Google</span>
                    {")"}
                  </span>
                </span>
                <span aria-hidden="true" className="text-white/35">
                  ·
                </span>
              </>
            )}
            <span className="hidden sm:inline">{trust.since}</span>
            <span aria-hidden="true" className="hidden sm:inline text-white/35">
              ·
            </span>
            <span>{trust.deposit}</span>
            <span aria-hidden="true" className="hidden sm:inline text-white/35">
              ·
            </span>
            <span className="hidden sm:inline">{trust.delivery}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
