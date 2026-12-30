import { availabilityService } from "@/lib/availability-service";
import { CORE_PAGE_LOCALIZED_SLUGS } from "@/lib/core-page-slugs";
import { getLocationsData } from "@/lib/locations-service";
import { calculateDiscountedPrice } from "@/lib/pricing";
import {
  getCachedActiveAddons,
  getCachedActiveDiscounts,
  getCachedActivePackages,
} from "@/lib/public-cache";
import { getBaseUrl } from "@/lib/seo-utils";
import type { SiteSettings } from "@/lib/settings-service";
import { resolveEntityLocalizedSlug } from "@/lib/slug-generator";
import { supabaseAdmin } from "@/lib/supabase";

const SUPPORTED_SITE_LOCALES = new Set(["en", "de", "fr", "es", "ru", "ro"]);

export interface WebsiteKnowledgeContext {
  contextMarkdown: string;
  matchedBookingId: string | null;
}

function stripHtmlCompact(text?: string | null, maxLen = 220): string {
  if (!text) return "";
  const clean = text
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return clean.length > maxLen ? `${clean.slice(0, maxLen - 1)}…` : clean;
}

/**
 * Dynamically compiles a live, accurate snapshot of Istanbul Portrait's packages,
 * discounted EUR pricing, locations, add-ons, blocked dates, booking policies,
 * and any existing bookings belonging to the sender's email address.
 */
export async function buildWebsiteKnowledgeContext(
  senderEmail: string,
  settings: SiteSettings,
  localeHint = "en",
): Promise<WebsiteKnowledgeContext> {
  const siteLocale = SUPPORTED_SITE_LOCALES.has(localeHint) ? localeHint : "en";
  const baseUrl = getBaseUrl(settings.app_base_url);
  const pkgSeg = CORE_PAGE_LOCALIZED_SLUGS.packages[siteLocale] || "packages";
  const locSeg = CORE_PAGE_LOCALIZED_SLUGS.locations[siteLocale] || "locations";

  const [
    packages,
    discounts,
    addons,
    locations,
    availSettings,
    blockedSlots,
    senderBookingsResult,
  ] = await Promise.all([
    getCachedActivePackages().catch(() => []),
    getCachedActiveDiscounts().catch(() => []),
    getCachedActiveAddons().catch(() => []),
    getLocationsData().catch(() => []),
    availabilityService.getSettings().catch(() => ({
      id: "default",
      start_time: "06:30",
      end_time: "21:00",
    })),
    availabilityService.getBlockedSlots().catch(() => []),
    senderEmail
      ? supabaseAdmin
          .from("bookings")
          .select(
            "id, package_id, user_name, booking_date, booking_time, status, total_amount, people_count, notes, locale",
          )
          .ilike("user_email", senderEmail.trim().toLowerCase())
          .order("created_at", { ascending: false })
          .limit(3)
      : Promise.resolve({ data: [] }),
  ]);

  const senderBookings = (senderBookingsResult?.data || []) as Array<{
    id: string;
    package_id: string;
    user_name: string;
    booking_date: string;
    booking_time: string;
    status: string;
    total_amount: number;
    people_count: number | null;
    notes: string | null;
    locale: string | null;
  }>;

  const matchedBookingId = senderBookings[0]?.id || null;
  const whatsappClean = (settings.whatsapp_number || "+905367093724").replace(
    /[^\d]/g,
    "",
  );

  const lines: string[] = [];

  lines.push("## STUDIO IDENTITY & CORE POLICIES");
  lines.push(`- Brand: ${settings.site_name || "Istanbul Portrait"}`);
  lines.push(
    `- Lead Photographer & Founder: ${settings.founder_name || "Uğur Cankurt"} (shooting in Istanbul since 2011, 15+ years experience)`,
  );
  lines.push(
    `- Studio Address: ${settings.address?.en || "Süleymaniye, Siyavuşpaşa Sok. No:24 D:2, 34116 Fatih/İstanbul"}`,
  );
  lines.push(
    `- Working Hours: Daily ${availSettings.start_time || settings.opening_time || "06:30"} – ${availSettings.end_time || settings.closing_time || "21:00"} (Istanbul Time, TRT / UTC+3)`,
  );
  lines.push(
    `- Payment Policy: €0 upfront deposit! Customers reserve online with zero credit card required and pay in cash (EUR, USD, GBP, or TRY) on the photoshoot day.`,
  );
  lines.push(
    `- Delivery Policy: High-resolution color-graded & retouched photos delivered via private online gallery within 48 hours after the shoot.`,
  );
  lines.push(
    `- Weather & Rescheduling: Free rescheduling for rain or travel changes (we also offer covered historic spots and private rooftops).`,
  );
  lines.push(`- Website: ${baseUrl}/${siteLocale}`);
  lines.push(`- All Packages Page: ${baseUrl}/${siteLocale}/${pkgSeg}`);
  lines.push(`- All Locations Page: ${baseUrl}/${siteLocale}/${locSeg}`);
  lines.push(
    `- WhatsApp Direct: https://wa.me/${whatsappClean} (${settings.whatsapp_number || "+905367093724"})`,
  );
  lines.push(
    `- Email: ${settings.contact_email || "info@istanbulportrait.com"}`,
  );
  lines.push("");

  // Live Packages
  lines.push("## LIVE PHOTOSHOOT PACKAGES & CURRENT EUR PRICING");
  for (const pkg of packages) {
    const title = pkg.title?.[siteLocale] || pkg.title?.en || pkg.slug;
    const slug = resolveEntityLocalizedSlug(pkg, siteLocale);
    const duration = pkg.duration?.[siteLocale] || pkg.duration?.en || "1 Hour";
    const discounted = calculateDiscountedPrice(pkg.price, discounts);
    const effectivePrice = discounted.isDiscounted
      ? Number(discounted.price.toFixed(2))
      : pkg.price;
    const unit = pkg.is_per_person ? "per person" : "flat rate per session";
    const priceText = discounted.isDiscounted
      ? `€${effectivePrice} ${unit} (campaign ${discounted.discountPercentage}% off regular €${pkg.price})`
      : `€${pkg.price} ${unit}`;
    const features = (pkg.features?.[siteLocale] || pkg.features?.en || [])
      .slice(0, 5)
      .map((f) => stripHtmlCompact(f, 80))
      .join("; ");
    lines.push(
      `- ${title} | ${priceText} | Duration: ${duration} | Locations: ${pkg.locations || 1} | URL: ${encodeURI(`${baseUrl}/${siteLocale}/${pkgSeg}/${slug}`)}${features ? ` | Includes: ${features}` : ""}`,
    );
  }
  lines.push("");

  // Live Add-ons
  if (addons.length > 0) {
    lines.push("## OPTIONAL ADD-ONS");
    for (const addon of addons) {
      const title = addon.title?.[siteLocale] || addon.title?.en || addon.slug;
      const unit = addon.is_per_person ? "per person" : "flat";
      lines.push(`- ${title}: €${addon.price} (${unit})`);
    }
    lines.push("");
  }

  // Live Locations
  if (locations.length > 0) {
    lines.push("## ICONIC ISTANBUL LOCATIONS");
    for (const loc of locations) {
      const title = loc.title?.[siteLocale] || loc.title?.en || loc.slug;
      const slug = resolveEntityLocalizedSlug(loc, siteLocale);
      const bestTime = stripHtmlCompact(
        loc.best_time?.[siteLocale] || loc.best_time?.en,
        80,
      );
      lines.push(
        `- ${title}${bestTime ? ` (Best light: ${bestTime})` : ""} | URL: ${encodeURI(`${baseUrl}/${siteLocale}/${locSeg}/${slug}`)}`,
      );
    }
    lines.push("");
  }

  // Upcoming Blocked Dates (next 30 days)
  const todayStr = new Date().toISOString().slice(0, 10);
  const thirtyDaysOut = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  const upcomingBlocked = blockedSlots.filter(
    (s) => s.date >= todayStr && s.date <= thirtyDaysOut,
  );
  if (upcomingBlocked.length > 0) {
    lines.push("## CURRENTLY BLOCKED DATES / SLOTS (NEXT 30 DAYS)");
    for (const slot of upcomingBlocked.slice(0, 20)) {
      lines.push(
        `- ${slot.date}${slot.time ? ` at ${slot.time}` : " (full day unavailable)"}`,
      );
    }
    lines.push("");
  }

  // Matched Existing Bookings for this sender
  if (senderBookings.length > 0) {
    lines.push("## MATCHED EXISTING BOOKINGS FOR THIS SENDER");
    for (const b of senderBookings) {
      lines.push(
        `- Booking ID: ${b.id} | Status: ${b.status} | Package: ${b.package_id} | Date: ${b.booking_date} at ${b.booking_time} | Total: €${b.total_amount} | People: ${b.people_count || 1}${b.notes ? ` | Notes: ${stripHtmlCompact(b.notes, 100)}` : ""}`,
      );
    }
    lines.push("");
  }

  return {
    contextMarkdown: lines.join("\n"),
    matchedBookingId,
  };
}
