"use client";

import { ArrowRight } from "lucide-react";
import dynamic from "next/dynamic";
import { useLocale } from "next-intl";
import { type ComponentProps, useEffect, useState } from "react";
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

  type IntlHref = ComponentProps<typeof Link>["href"];
  const resolvedPackagesHref = normalizeIntlHref(
    packagesHref,
    "/packages",
  ) as IntlHref;
  const resolvedLocationsHref = normalizeIntlHref(
    locationsHref,
    "/locations",
  ) as IntlHref;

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
    <div className="flex flex-col lg:grid lg:grid-cols-12 lg:gap-8 xl:gap-12 lg:items-end w-full">
      <div className="w-full lg:col-span-6 max-w-2xl">
        {children}

        {/* CTA Buttons — Client-side tracking and responsive layout */}
        <div
          data-nosnippet
          className="flex flex-col sm:flex-row sm:flex-wrap justify-start items-stretch sm:items-center gap-3 sm:gap-4 w-full"
        >
          <Link
            href={resolvedPackagesHref}
            prefetch={true}
            className={cn(
              buttonVariants({ size: "lg" }),
              "flex items-center justify-center gap-2 w-full sm:w-auto min-w-[160px] h-12 sm:h-13 px-6 sm:px-8 rounded-full font-semibold text-sm sm:text-base shadow-[var(--shadow-md)] focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black/70",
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
            href={resolvedLocationsHref}
            prefetch={true}
            className={cn(
              buttonVariants({ size: "lg" }),
              "w-full sm:w-auto min-w-[160px] h-12 sm:h-13 px-6 sm:px-8 rounded-full border border-white/35 bg-black/25 backdrop-blur-md hover:bg-white/15 text-white font-medium text-sm sm:text-base focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black/70",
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
      <div className="hidden lg:block lg:col-span-6 lg:pl-8">
        {hasVisited && (
          <ResumeViewingCard
            visitedPackages={visitedPackages}
            showTitle={true}
            withContainer={false}
            isMainTitle={false}
            activeDiscounts={activeDiscounts}
            packagesHref={
              typeof resolvedPackagesHref === "string"
                ? resolvedPackagesHref
                : "/packages"
            }
          />
        )}
      </div>
    </div>
  );
}
