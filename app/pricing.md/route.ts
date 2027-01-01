import { NextResponse } from "next/server";
import { packagesService } from "@/lib/packages-service";
import { pagesContentService } from "@/lib/pages-content-service";
import { calculateDiscountedPrice } from "@/lib/pricing";
import { getCachedActiveDiscounts } from "@/lib/public-cache";
import { getBaseUrl } from "@/lib/seo-utils";
import { settingsService } from "@/lib/settings-service";
import { resolveEntityLocalizedSlug } from "@/lib/slug-generator";

export const revalidate = 3600;

function stripHtml(text?: string | null): string {
  if (!text) return "";
  return text
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export async function GET() {
  const [settings, activePackages, activeDiscounts, packagesPage] =
    await Promise.all([
      settingsService.getSettings(),
      packagesService.getActivePackages(),
      getCachedActiveDiscounts(),
      pagesContentService.getPageBySlug("packages"),
    ]);

  const baseUrl = (settings.app_base_url || getBaseUrl()).replace(/\/+$/, "");
  const siteName = settings.site_name || "Istanbul Portrait";
  const packagesSeg =
    pagesContentService.getCorePageSegment(packagesPage || "packages", "en") ||
    "packages";

  const lines: string[] = [];
  lines.push(`# Pricing — ${siteName}`);
  lines.push("");
  lines.push(
    `All prices are listed in EUR (€) with transparent, all-inclusive terms. Updated dynamically from live booking inventory.`,
  );
  lines.push("");
  lines.push("## Booking & Delivery Terms");
  lines.push("");
  lines.push("- Currency: EUR (€)");
  lines.push("- Upfront deposit: €0 (book online, pay in cash on shoot day)");
  lines.push(
    "- Photo delivery: High-resolution, color-graded private online gallery within 48 hours",
  );
  lines.push(
    "- Hidden fees: None (private rooftop access or add-ons are clearly listed per package)",
  );
  lines.push(`- Packages overview: ${baseUrl}/en/${packagesSeg}`);
  lines.push(`- Live JSON catalog: ${baseUrl}/api/packages`);
  lines.push(
    `- Real-time availability API: ${baseUrl}/api/booking/availability?date=YYYY-MM-DD&packageId=<slug>`,
  );
  lines.push("");

  for (const pkg of activePackages) {
    const title = pkg.title?.en || pkg.slug;
    const pkgSlug = resolveEntityLocalizedSlug(pkg, "en");
    const duration = pkg.duration?.en || "1 Hour";
    const discounted = calculateDiscountedPrice(pkg.price, activeDiscounts);
    const effectivePrice = discounted.isDiscounted
      ? Number(discounted.price.toFixed(2))
      : pkg.price;
    const unit = pkg.is_per_person ? "per person" : "per session (flat rate)";
    const desc = stripHtml(pkg.meta_description?.en || pkg.description?.en);
    const features = (pkg.features?.en || []).filter(Boolean);

    lines.push(`## ${title}`);
    lines.push("");
    if (discounted.isDiscounted) {
      const displayDiscountPct =
        discounted.discountPercentage <= 1
          ? Math.round(discounted.discountPercentage * 100)
          : Math.round(discounted.discountPercentage);
      lines.push(
        `- Price: €${effectivePrice} ${unit} (regular €${pkg.price}, ${displayDiscountPct}% off)`,
      );
    } else {
      lines.push(`- Price: €${pkg.price} ${unit}`);
    }
    lines.push(`- Duration: ${duration}`);
    lines.push(`- Booking URL: ${baseUrl}/en/${packagesSeg}/${pkgSlug}`);
    if (desc) {
      lines.push(`- Summary: ${desc}`);
    }
    if (features.length > 0) {
      lines.push("- Included:");
      for (const feat of features) {
        lines.push(`  - ${stripHtml(feat)}`);
      }
    }
    lines.push("");
  }

  lines.push("## Related Machine-Readable Resources");
  lines.push("");
  lines.push(`- Site overview: ${baseUrl}/llms.txt`);
  lines.push(`- AI catalog manifest: ${baseUrl}/.well-known/ai-catalog.json`);
  lines.push(`- XML sitemap: ${baseUrl}/sitemap.xml`);

  return new NextResponse(lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      "X-Robots-Tag": "all",
    },
  });
}
