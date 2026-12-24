"use client";

import { ArrowRight } from "lucide-react";
import dynamic from "next/dynamic";
import { useLocale } from "next-intl";
import { useEffect, useState } from "react";
import type { LastVisited } from "@/components/resume-viewing-card";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/routing";
import type { DiscountDB } from "@/lib/discount-service";
import { cn } from "@/lib/utils";

const ResumeViewingCard = dynamic(
  () =>
    import("@/components/resume-viewing-card").then(
      (mod) => mod.ResumeViewingCard,
    ),
  { ssr: false },
);

interface HeroClientWrapperProps {
  packagesButtonText: string;
  checkLocationsButtonText: string;
  children: React.ReactNode;
  activeDiscounts?: DiscountDB[] | null;
  packagesHref?: string;
  locationsHref?: string;
}

export function HeroClientWrapper({
  packagesButtonText,
  checkLocationsButtonText,
  children,
  activeDiscounts,
  packagesHref,
  locationsHref,
}: HeroClientWrapperProps) {
  const locale = useLocale();
  const [visitedPackages, setVisitedPackages] = useState<LastVisited[]>([]);
  const [hasVisited, setHasVisited] = useState(false);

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

  useEffect(() => {
    const stored = localStorage.getItem("visited_packages");
    if (stored) {
      try {
        const data: LastVisited[] = JSON.parse(stored);
        const now = Date.now();
        const thirtySixHours = 36 * 60 * 60 * 1000;
        const validPackages = data.filter(
          (p) => now - p.timestamp < thirtySixHours,
        );

        if (validPackages.length > 0) {
          setVisitedPackages(validPackages);
          setHasVisited(true);
        }
      } catch (e) {
        console.error("Error parsing visited_packages", e);
      }
    }
  }, []);

  return (
    <div className="flex flex-col lg:grid lg:grid-cols-12 lg:gap-8 xl:gap-12 lg:items-center w-full">
      <div className="w-full lg:col-span-7 max-w-3xl">
        {children}

        {/* CTA Buttons - Client side tracking and layout adjustment */}
        <div
          data-nosnippet
          className="flex flex-row flex-wrap justify-start items-center gap-3 sm:gap-4 w-full"
        >
          <Link
            href={resolvedPackagesHref as any}
            prefetch={true}
            className={cn(
              buttonVariants({ size: "lg" }),
              "flex items-center justify-center gap-2 w-auto min-w-[140px] sm:min-w-[160px] h-11 sm:h-13 px-6 sm:px-8 rounded-full font-semibold text-sm sm:text-base focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black/70",
            )}
            onClick={() => {
              if (typeof window !== "undefined" && window.gtag) {
                window.gtag("event", "cta_clicked", {
                  button_text: packagesButtonText,
                  location: "hero_primary",
                });
              }
            }}
          >
            {packagesButtonText}
            <ArrowRight className="w-4 h-4" />
          </Link>

          <Link
            href={resolvedLocationsHref as any}
            prefetch={true}
            className={cn(
              buttonVariants({ size: "lg" }),
              "w-auto min-w-[140px] sm:min-w-[160px] h-11 sm:h-13 px-6 sm:px-8 rounded-full border-[0.5px] border-white/40 bg-white/5 backdrop-blur-sm hover:bg-white/10 text-white font-semibold text-sm sm:text-base focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black/70",
            )}
            onClick={() => {
              if (typeof window !== "undefined" && window.gtag) {
                window.gtag("event", "cta_clicked", {
                  button_text: checkLocationsButtonText,
                  location: "hero_secondary",
                });
              }
            }}
          >
            {checkLocationsButtonText}
          </Link>
        </div>
      </div>

      {/* Reserved desktop grid column prevents CLS when returning visitors hydrate ResumeViewingCard */}
      <div className="hidden lg:block lg:col-span-5">
        {hasVisited && (
          <ResumeViewingCard
            visitedPackages={visitedPackages}
            showTitle={true}
            withContainer={false}
            isMainTitle={false}
            activeDiscounts={activeDiscounts}
            packagesHref={resolvedPackagesHref}
          />
        )}
      </div>
    </div>
  );
}
