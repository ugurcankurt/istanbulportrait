"use client";

import { TicketPercent } from "lucide-react";
import { useTranslations } from "next-intl";
import type { DiscountDB } from "@/lib/discount-service";

export function TopDiscountBanner({
  discounts,
}: {
  discounts: DiscountDB[] | null;
}) {
  const t = useTranslations("ui");

  if (!discounts || discounts.length === 0) return null;

  return (
    <div
      data-nosnippet
      className="w-full bg-foreground text-background christmas:bg-gradient-to-r christmas:from-[#641220] christmas:via-[#800f2f] christmas:to-[#133a2a] christmas:text-white text-xs sm:text-sm font-medium tracking-wide overflow-hidden flex whitespace-nowrap py-2 relative z-50 border-b border-border/20 christmas:border-[#d4af37]/35"
    >
      <div className="flex animate-marquee w-max">
        {/* Duplicate marquee items (4x = 2 halves) for seamless -50% CSS loop with minimal DOM */}
        {[...Array(4)].map((_, i) => (
          <div
            key={i}
            aria-hidden={i > 0 ? "true" : undefined}
            className="flex items-center"
          >
            {discounts.map((d) => (
              <span
                key={`${i}-${d.id}`}
                className="flex items-center mx-8 tabular-nums"
              >
                <TicketPercent
                  aria-hidden="true"
                  className="w-3.5 h-3.5 mr-2 opacity-80 christmas:text-[#f3d37a] christmas:opacity-100"
                />
                <span className="opacity-80">{t("newsletter_badge")}:</span>
                <span className="font-semibold mx-1.5">{d.name}</span>
                <span className="opacity-60 mx-1">·</span>
                <span className="font-semibold">
                  -{Math.round(d.discount_percentage * 100)}%
                </span>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
