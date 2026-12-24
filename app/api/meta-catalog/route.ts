import { NextResponse } from "next/server";
import { routing } from "@/i18n/routing";
import { discountService } from "@/lib/discount-service";
import { packagesService } from "@/lib/packages-service";
import { pagesContentService } from "@/lib/pages-content-service";
import { calculateDiscountedPrice } from "@/lib/pricing";
import { reviewsService } from "@/lib/reviews-service";
import {
  generateSeoDescription,
  getBaseUrl,
  toStorageProxyPath,
} from "@/lib/seo-utils";
import { settingsService } from "@/lib/settings-service";
import { generateNativeSlug } from "@/lib/slug-generator";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawLocale = (searchParams.get("locale") || "en").toLowerCase();
  const locale = routing.locales.includes(
    rawLocale as (typeof routing.locales)[number],
  )
    ? rawLocale
    : "en";
  const format = searchParams.get("format") || "xml";

  // Location translation mapping for the catalog images
  const locationTranslations: Record<string, string> = {
    en: "Istanbul, Turkey",
    ru: "Стамбул, Турция",
    es: "Estambul, Turquía",
    de: "Istanbul, Türkei",
    fr: "Istanbul, Turquie",
    ro: "Istanbul, Turcia",
  };
  const location = locationTranslations[locale] || "Istanbul, Turkey";

  const [packages, settings, activeDiscounts, packagesPage] = await Promise.all(
    [
      packagesService.getActivePackages(),
      settingsService.getSettings(),
      discountService.getActiveDiscounts(),
      pagesContentService.getPageBySlug("packages"),
    ],
  );
  const baseUrl = getBaseUrl(settings.app_base_url);
  const parentSeg =
    pagesContentService.getCorePageSegment(
      packagesPage || "packages",
      locale,
    ) || "packages";

  // Fetch real Google Reviews aggregate data
  const { average, count } = await reviewsService.getAggregateRating();

  const channelTitle = settings.site_name || "Istanbul Portrait Packages";
  const channelDesc =
    settings.site_description?.[locale] ||
    settings.site_description?.en ||
    "Photography and Tour Packages in Istanbul";

  // Helper to resolve images through our proxy if needed
  const cleanImage = (url?: string | null) => {
    if (!url) return "";
    const replaced = toStorageProxyPath(url);
    if (replaced.startsWith("http://") || replaced.startsWith("https://")) {
      return replaced;
    }
    if (replaced.startsWith("/")) {
      return `${baseUrl}${replaced}`;
    }
    return `${baseUrl}/${replaced}`;
  };

  const cropTo4x5 = (url: string) => {
    if (!url) return "";
    return `https://wsrv.nl/?url=${encodeURIComponent(url)}&output=jpg&w=1080&h=1350&fit=cover`;
  };

  const escapeXml = (unsafe: string) => {
    return unsafe.replace(/[<>&'"]/g, (c) => {
      switch (c) {
        case "<":
          return "&lt;";
        case ">":
          return "&gt;";
        case "&":
          return "&amp;";
        case "'":
          return "&apos;";
        case '"':
          return "&quot;";
        default:
          return c;
      }
    });
  };

  if (format === "csv") {
    const localeToOverride: Record<string, string> = {
      ru: "ru_RU",
      es: "es_XX",
      de: "de_DE",
      fr: "fr_XX",
      ro: "ro_RO",
      en: "en_XX",
    };

    let csv =
      "id,override,title,description,link,image_link,additional_image_link\n";
    for (const pkg of packages) {
      let title = pkg.title?.[locale] || pkg.title?.en || "";
      // Meta secondary feeds have a strict 65-character limit for titles
      if (title.length > 65) {
        title = `${title.substring(0, 62)}...`;
      }

      const desc = pkg.description?.[locale] || pkg.description?.en || "";
      const cleanDesc = desc.replace(/<[^>]*>?/gm, "").trim();
      const pkgTitleLoc = pkg.title?.[locale];
      const pkgSeg =
        (pkgTitleLoc && generateNativeSlug(pkgTitleLoc)) || pkg.slug;
      const link = encodeURI(`${baseUrl}/${locale}/${parentSeg}/${pkgSeg}`);

      const rawImageUrl = cleanImage(
        pkg.cover_image || pkg.gallery_images?.[0],
      );
      let imageUrl = rawImageUrl;

      // Generate GetYourGuide style dynamic ad image if we have a base image
      if (rawImageUrl) {
        const rating = average > 0 ? average.toFixed(1) : "5.0";
        const reviewsCount = count > 0 ? count : 124;

        let discountParam = "";
        const discountedCalc = calculateDiscountedPrice(
          pkg.price,
          activeDiscounts,
        );
        if (
          discountedCalc.isDiscounted &&
          discountedCalc.discountPercentage > 0
        ) {
          const discountPct =
            discountedCalc.discountPercentage <= 1
              ? Math.round(discountedCalc.discountPercentage * 100)
              : Math.round(discountedCalc.discountPercentage);
          discountParam = `&discount=${discountPct}`;
        } else if (pkg.original_price && pkg.original_price > pkg.price) {
          const discountPct = Math.round(
            (1 - pkg.price / pkg.original_price) * 100,
          );
          discountParam = `&discount=${discountPct}`;
        }

        imageUrl = `${baseUrl}/api/og-catalog?image=${encodeURIComponent(rawImageUrl)}&title=${encodeURIComponent(title)}&rating=${rating}&reviews=${reviewsCount}&location=${encodeURIComponent(location)}${discountParam}`;
      }

      // Add additional images for carousel
      let additionalImages = "";
      if (pkg.gallery_images && pkg.gallery_images.length > 0) {
        const filteredGallery = pkg.gallery_images
          .map((img: string) => cleanImage(img))
          .filter((img: string) => img && img !== rawImageUrl);

        // Meta supports up to 10 additional images, cropped to 4:5 ratio (1080x1350)
        const limitedGallery = filteredGallery
          .slice(0, 10)
          .map((img: string) => cropTo4x5(img));
        if (limitedGallery.length > 0) {
          additionalImages = limitedGallery.join(",");
        }
      }

      const override =
        localeToOverride[locale] || `${locale}_${locale.toUpperCase()}`;

      const escapeCsv = (str: string) => `"${str.replace(/"/g, '""')}"`;

      csv += `${escapeCsv(pkg.slug)},${escapeCsv(override)},${escapeCsv(title)},${escapeCsv(cleanDesc)},${escapeCsv(link)},${escapeCsv(imageUrl)},${escapeCsv(additionalImages)}\n`;
    }

    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="meta_catalog_${locale}.csv"`,
      },
    });
  }

  let xml = `<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>${escapeXml(channelTitle)}</title>
    <link>${baseUrl}</link>
    <description>${escapeXml(channelDesc)}</description>
`;

  packages.forEach((pkg) => {
    // Dynamically pull translated titles and descriptions based on the requested locale
    const title = pkg.title?.[locale] || pkg.title?.en || "Photography Package";

    // We need a clean text description without HTML tags for the feed
    const rawDesc = pkg.description?.[locale] || pkg.description?.en || title;
    const cleanDesc = generateSeoDescription(rawDesc, 500);

    const rawImageUrl = cleanImage(pkg.cover_image || pkg.gallery_images?.[0]);
    let imageUrl = rawImageUrl;

    // Generate GetYourGuide style dynamic ad image if we have a base image
    if (rawImageUrl) {
      // Use real reviews data fetched from Google Reviews
      const rating = average > 0 ? average.toFixed(1) : "5.0";
      const reviewsCount = count > 0 ? count : 124;

      let discountParam = "";
      const discountedCalc = calculateDiscountedPrice(
        pkg.price,
        activeDiscounts,
      );
      if (
        discountedCalc.isDiscounted &&
        discountedCalc.discountPercentage > 0
      ) {
        const discountPct =
          discountedCalc.discountPercentage <= 1
            ? Math.round(discountedCalc.discountPercentage * 100)
            : Math.round(discountedCalc.discountPercentage);
        discountParam = `&discount=${discountPct}`;
      } else if (pkg.original_price && pkg.original_price > pkg.price) {
        const discountPct = Math.round(
          (1 - pkg.price / pkg.original_price) * 100,
        );
        discountParam = `&discount=${discountPct}`;
      }

      imageUrl = `${baseUrl}/api/og-catalog?image=${encodeURIComponent(rawImageUrl)}&title=${encodeURIComponent(title)}&rating=${rating}&reviews=${reviewsCount}&location=${encodeURIComponent(location)}${discountParam}`;
    }

    const videoUrl = cleanImage(pkg.video_url);

    // Create canonical language-specific URL
    const pkgTitleLoc = pkg.title?.[locale];
    const pkgSeg = (pkgTitleLoc && generateNativeSlug(pkgTitleLoc)) || pkg.slug;
    const itemUrl = encodeURI(`${baseUrl}/${locale}/${parentSeg}/${pkgSeg}`);

    let finalBasePrice = pkg.price;
    let finalSalePrice = null;
    let effectiveDate = "";

    // 1. Check if the package has a hardcoded original price
    if (pkg.original_price && pkg.original_price > pkg.price) {
      finalBasePrice = pkg.original_price;
      finalSalePrice = pkg.price;
    }

    const discountedCalc = calculateDiscountedPrice(pkg.price, activeDiscounts);

    // 2. Check if there is a global dynamic discount running
    if (discountedCalc.isDiscounted && discountedCalc.discountPercentage > 0) {
      finalBasePrice = pkg.price; // The regular price is what's on the package
      finalSalePrice = parseFloat(discountedCalc.price.toFixed(2));

      const bestDiscount = activeDiscounts?.find(
        (d) => d.name === discountedCalc.discountName,
      );
      if (bestDiscount?.start_date && bestDiscount?.end_date) {
        effectiveDate = `${new Date(bestDiscount.start_date).toISOString()}/${new Date(bestDiscount.end_date).toISOString()}`;
      }
    }

    xml += `    <item>
      <g:id>${escapeXml(pkg.slug)}</g:id>
      <g:title>${escapeXml(title)}</g:title>
      <g:description>${escapeXml(cleanDesc || "")}</g:description>
      <g:availability>${pkg.is_active ? "in stock" : "out of stock"}</g:availability>
      <g:condition>new</g:condition>
      <g:identifier_exists>no</g:identifier_exists>
      <g:product_type>Photography Services &gt; Photoshoots</g:product_type>
      <g:price>${finalBasePrice} EUR</g:price>`;

    if (finalSalePrice !== null) {
      xml += `\n      <g:sale_price>${finalSalePrice} EUR</g:sale_price>`;
      if (effectiveDate) {
        xml += `\n      <g:sale_price_effective_date>${escapeXml(effectiveDate)}</g:sale_price_effective_date>`;
      }
    }

    xml += `\n      <g:link>${escapeXml(itemUrl)}</g:link>`;

    if (imageUrl) {
      xml += `\n      <g:image_link>${escapeXml(imageUrl)}</g:image_link>`;
    }

    if (pkg.gallery_images && pkg.gallery_images.length > 0) {
      const filteredGallery = pkg.gallery_images
        .map((img: string) => cleanImage(img))
        .filter((img: string) => img && img !== rawImageUrl);

      const limitedGallery = filteredGallery.slice(0, 10);
      limitedGallery.forEach((imgUrl: string) => {
        xml += `\n      <g:additional_image_link>${escapeXml(cropTo4x5(imgUrl))}</g:additional_image_link>`;
      });
    }

    // Meta requires direct video files (.mp4). YouTube URLs will cause a catalog error.
    const isYouTubeVideo =
      videoUrl &&
      (videoUrl.includes("youtube.com") || videoUrl.includes("youtu.be"));
    if (videoUrl && !isYouTubeVideo) {
      xml += `\n      <video>\n        <url>${escapeXml(videoUrl)}</url>\n      </video>`;
    }

    xml += `\n      <g:brand>Istanbul Portrait</g:brand>
      <g:custom_label_0>${pkg.is_popular ? "Popular" : "Standard"}</g:custom_label_0>
    </item>\n`;
  });

  xml += `  </channel>\n</rss>`;

  return new NextResponse(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      // Optionally add Cache-Control headers to cache the feed for an hour
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
