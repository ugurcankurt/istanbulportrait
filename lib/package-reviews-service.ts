import { revalidatePath, revalidateTag, unstable_cache } from "next/cache";
import { cache } from "react";
import { routing } from "@/i18n/routing";
import { CORE_PAGE_LOCALIZED_SLUGS } from "@/lib/core-page-slugs";
import { submitToIndexNow } from "@/lib/indexnow";
import { packagesService } from "@/lib/packages-service";
import { translateReviewWithAI } from "@/lib/reviews-service";
import { getBaseUrl } from "@/lib/seo-utils";
import { settingsService } from "@/lib/settings-service";
import { resolveEntityLocalizedSlug } from "@/lib/slug-generator";
import { supabaseAdmin } from "@/lib/supabase";
import type { AggregateRating, GoogleReview } from "@/types/reviews";

export interface PackageReviewDB {
  id: string;
  booking_id: string;
  package_slug: string;
  customer_name: string;
  customer_email?: string;
  customer_country: string | null;
  rating: number;
  title: string | null;
  comment: string;
  locale: string;
  translations: Record<string, string> | null;
  status: "pending" | "published" | "hidden";
  is_verified: boolean;
  shared_to_google: boolean;
  shoot_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface PackageReviewsBundle {
  reviews: GoogleReview[];
  aggregateRating: AggregateRating;
  isFirstParty: boolean;
}

/**
 * Formats a customer's full name into a privacy-friendly public display name
 * (e.g., "Sarah Miller" -> "Sarah M.") while preserving single-word names.
 */
export function formatReviewerDisplayName(fullName?: string | null): string {
  const cleaned = (fullName || "").trim().replace(/\s+/g, " ");
  if (!cleaned) return "Verified Guest";
  const parts = cleaned.split(" ");
  if (parts.length === 1) return parts[0];
  const lastInitial = parts[parts.length - 1].charAt(0).toUpperCase();
  return `${parts[0]} ${lastInitial}.`;
}

/**
 * Computes exact average rating and 1-5 star distribution from verified package reviews.
 */
export function computeExactAggregateRating(
  rows: Array<{ rating: number }>,
): AggregateRating {
  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  if (!rows || rows.length === 0) {
    return { average: 0, count: 0, distribution };
  }

  let sum = 0;
  for (const row of rows) {
    const r = Math.min(5, Math.max(1, Math.round(Number(row.rating) || 5))) as
      | 1
      | 2
      | 3
      | 4
      | 5;
    distribution[r] += 1;
    sum += r;
  }

  const average = Math.round((sum / rows.length) * 10) / 10;
  return {
    average,
    count: rows.length,
    distribution,
  };
}

async function fetchPublishedPackageReviewsDirect(
  packageSlug: string,
  locale: string,
): Promise<PackageReviewsBundle> {
  if (!supabaseAdmin || !packageSlug) {
    return {
      reviews: [],
      aggregateRating: {
        average: 0,
        count: 0,
        distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
      },
      isFirstParty: false,
    };
  }

  const { data, error } = await supabaseAdmin
    .from("package_reviews")
    .select(
      "id, booking_id, package_slug, customer_name, customer_country, rating, title, comment, locale, translations, shoot_date, created_at, is_verified",
    )
    .eq("package_slug", packageSlug)
    .eq("status", "published")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error || !data || data.length === 0) {
    return {
      reviews: [],
      aggregateRating: {
        average: 0,
        count: 0,
        distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
      },
      isFirstParty: false,
    };
  }

  const rows = data as Array<{
    id: string;
    customer_name: string;
    customer_country: string | null;
    rating: number;
    title: string | null;
    comment: string;
    locale: string;
    translations: Record<string, string> | null;
    shoot_date: string | null;
    created_at: string;
    is_verified: boolean;
  }>;

  const aggregateRating = computeExactAggregateRating(rows);

  // Translate review comments lazily into visitor's locale and persist back to DB
  const translatedUpdates: Array<{
    id: string;
    translations: Record<string, string>;
  }> = [];

  const reviews: GoogleReview[] = await Promise.all(
    rows.map(async (row) => {
      const existingTranslations =
        row.translations && typeof row.translations === "object"
          ? row.translations
          : {};
      let displayComment = row.comment;

      if (locale && row.locale !== locale && row.comment.trim().length > 0) {
        if (existingTranslations[locale]) {
          displayComment = existingTranslations[locale];
        } else if (locale !== "en" || row.locale !== "en") {
          try {
            const translated = await translateReviewWithAI(row.comment, locale);
            if (translated && translated !== row.comment) {
              displayComment = translated;
              translatedUpdates.push({
                id: row.id,
                translations: {
                  ...existingTranslations,
                  [locale]: translated,
                },
              });
            }
          } catch {
            // Fall back to original comment
          }
        }
      }

      const fullText = row.title?.trim()
        ? `${row.title.trim()} — ${displayComment}`
        : displayComment;

      return {
        id: row.id,
        author: {
          name: row.customer_name,
        },
        rating: Number(row.rating),
        text: fullText,
        date: row.shoot_date || row.created_at,
        relativeTimeDescription: "Verified Booking",
      };
    }),
  );

  if (translatedUpdates.length > 0) {
    Promise.all(
      translatedUpdates.map((upd) =>
        supabaseAdmin
          .from("package_reviews")
          .update({ translations: upd.translations })
          .eq("id", upd.id),
      ),
    ).catch((err) => {
      console.error("Failed to cache package review translations:", err);
    });
  }

  return {
    reviews,
    aggregateRating,
    isFirstParty: true,
  };
}

/**
 * Request-deduped & ISR-cached fetcher for verified per-package reviews.
 */
export const getCachedPackageReviews = cache(
  async (
    packageSlug: string,
    locale: string = "en",
  ): Promise<PackageReviewsBundle> => {
    return unstable_cache(
      () => fetchPublishedPackageReviewsDirect(packageSlug, locale),
      ["package-reviews-v1", packageSlug, locale],
      {
        revalidate: 3600,
        tags: ["package-reviews", `package-reviews-${packageSlug}`],
      },
    )();
  },
);

export type PackageRatingSummaryMap = Record<
  string,
  { average: number; count: number }
>;

async function fetchPackageReviewStatsMapDirect(): Promise<PackageRatingSummaryMap> {
  if (!supabaseAdmin) return {};

  const { data, error } = await supabaseAdmin
    .from("package_reviews")
    .select("package_slug, rating")
    .eq("status", "published")
    .limit(5000);

  if (error || !data || data.length === 0) return {};

  const grouped = new Map<string, { sum: number; count: number }>();
  for (const row of data as Array<{ package_slug: string; rating: number }>) {
    if (!row.package_slug) continue;
    const prev = grouped.get(row.package_slug) || { sum: 0, count: 0 };
    prev.sum += Number(row.rating) || 0;
    prev.count += 1;
    grouped.set(row.package_slug, prev);
  }

  const result: PackageRatingSummaryMap = {};
  for (const [slug, stats] of grouped.entries()) {
    if (stats.count > 0) {
      result[slug] = {
        average: Math.round((stats.sum / stats.count) * 10) / 10,
        count: stats.count,
      };
    }
  }
  return result;
}

/**
 * Cached map of verified first-party rating summaries keyed by package slug
 * for rendering authentic per-package ratings on package cards.
 */
export const getCachedPackageReviewStatsMap = cache(
  async (): Promise<PackageRatingSummaryMap> => {
    return unstable_cache(
      () => fetchPackageReviewStatsMapDirect(),
      ["package-review-stats-map-v1"],
      {
        revalidate: 3600,
        tags: ["package-reviews"],
      },
    )();
  },
);

/**
 * Revalidates ISR caches and pings IndexNow for all 6 localized URLs of a package
 * whenever a verified review is submitted, published, hidden, or deleted.
 */
export async function revalidatePackageReviewPages(
  packageSlug: string,
): Promise<void> {
  revalidateTag("package-reviews", "max");
  revalidateTag(`package-reviews-${packageSlug}`, "max");

  try {
    const [pkg, settings] = await Promise.all([
      packagesService.getPackageBySlug(packageSlug),
      settingsService.getSettings(),
    ]);
    const baseUrl = getBaseUrl(settings.app_base_url);
    const urls: string[] = [];

    for (const loc of routing.locales) {
      const parentSeg = CORE_PAGE_LOCALIZED_SLUGS.packages?.[loc] || "packages";
      const pkgSeg = pkg ? resolveEntityLocalizedSlug(pkg, loc) : packageSlug;
      const path = `/${loc}/${parentSeg}/${pkgSeg}`;
      revalidatePath(path);
      urls.push(`${baseUrl}${path}`);
    }

    if (urls.length > 0) {
      submitToIndexNow(urls).catch((err) => {
        console.warn("IndexNow ping after package review update failed:", err);
      });
    }
  } catch (err) {
    console.error("Error revalidating package review pages:", err);
  }
}
