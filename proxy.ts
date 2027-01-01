import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";
import { CORE_PAGE_LOCALIZED_SLUGS } from "./lib/core-page-slugs";

const intlMiddleware = createMiddleware(routing);

/**
 * Safely recovers malformed single-byte Latin-1 / Windows-1254 percent-encoded URLs
 * (e.g. /en/locations/ortak%F6y, /en/locations/s%FCleymaniye-rooftop-terraces)
 * that otherwise crash Next.js route param decoding with HTTP 500 ("failed to decode param").
 */
const WIN1254_BYTE_MAP: Record<number, string> = {
  199: "Ç",
  208: "Ğ",
  214: "Ö",
  220: "Ü",
  221: "İ",
  222: "Ş",
  231: "ç",
  240: "ğ",
  246: "ö",
  252: "ü",
  253: "ı",
  254: "ş",
};

function recoverMalformedPathname(rawPath: string): string | null {
  try {
    decodeURIComponent(rawPath);
    return null; // Valid UTF-8 already
  } catch {
    const recovered = rawPath.replace(/%([0-9A-Fa-f]{2})/g, (full, hex) => {
      const code = Number.parseInt(hex, 16);
      if (WIN1254_BYTE_MAP[code]) {
        return encodeURIComponent(WIN1254_BYTE_MAP[code]);
      }
      if (code >= 0x80) {
        return encodeURIComponent(String.fromCharCode(code));
      }
      return full;
    });
    // Strip any remaining dangling invalid % sequences
    const cleaned = recovered.replace(/%(?![0-9A-Fa-f]{2})/g, "");
    try {
      decodeURIComponent(cleaned);
      return cleaned;
    } catch {
      return cleaned.replace(/%[0-9A-Fa-f]{2}/g, "");
    }
  }
}

export default async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Recover malformed non-UTF-8 percent-encoded paths before Next.js throws 500 "failed to decode param"
  const rawPathname = new URL(request.url).pathname;
  const recoveredPath = recoverMalformedPathname(rawPathname);
  if (recoveredPath && recoveredPath !== rawPathname) {
    const redirectUrl = new URL(
      `${recoveredPath}${request.nextUrl.search}`,
      request.url,
    );
    return NextResponse.redirect(redirectUrl, 308);
  }

  // Handle Supabase auth for all admin routes
  if (pathname.startsWith("/admin")) {
    let response = NextResponse.next({
      request: {
        headers: request.headers,
      },
    });

    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet, headers) {
            for (const { name, value } of cookiesToSet) {
              request.cookies.set(name, value);
            }
            response = NextResponse.next({
              request,
            });
            for (const { name, value, options } of cookiesToSet) {
              response.cookies.set(name, value, options);
            }
            if (headers) {
              for (const [key, value] of Object.entries(headers)) {
                response.headers.set(key, value);
              }
            }
          },
        },
      },
    );

    // Refresh session if expired - required for Server Components
    // https://supabase.com/docs/guides/auth/auth-helpers/nextjs#managing-session-with-middleware
    const {
      data: { user },
    } = await supabase.auth.getUser();

    // Always prevent search engine indexing of admin endpoints/pages
    response.headers.set("X-Robots-Tag", "noindex, nofollow");

    // Redirect unauthenticated requests on /admin/** (except /admin/login)
    if (!user && pathname !== "/admin/login") {
      const redirectResponse = NextResponse.redirect(
        new URL("/admin/login", request.url),
      );
      redirectResponse.headers.set("X-Robots-Tag", "noindex, nofollow");
      return redirectResponse;
    }

    return response;
  }

  // Capture Google Ads & Facebook attribution parameters as 1st-party HTTP cookies (90 days, Safari ITP safe)
  // Respect Consent Mode v2 / GDPR: only persist marketing cookies when user has explicitly accepted all cookies
  const hasMarketingConsent = (() => {
    const raw = request.cookies.get("user_consent")?.value;
    if (!raw) return false;
    try {
      const parsed = JSON.parse(raw);
      return parsed?.consent === "accepted_all";
    } catch {
      return false;
    }
  })();

  const applyAttributionCookies = (res: NextResponse) => {
    if (!hasMarketingConsent) return res;
    const searchParams = request.nextUrl.searchParams;
    const fbclid = searchParams.get("fbclid");
    const gclid = searchParams.get("gclid");
    const gbraid = searchParams.get("gbraid");
    const wbraid = searchParams.get("wbraid");

    const ninetyDays = 90 * 24 * 60 * 60; // 90 days in seconds
    const cookieOpts = {
      maxAge: ninetyDays,
      path: "/",
      sameSite: "lax" as const,
      secure: process.env.NODE_ENV === "production",
      httpOnly: false,
    };

    if (fbclid && /^[a-zA-Z0-9_=-]+$/.test(fbclid)) {
      res.cookies.set("_fbc", `fb.1.${Date.now()}.${fbclid}`, cookieOpts);
    }
    if (gclid && /^[a-zA-Z0-9_=-]+$/.test(gclid)) {
      res.cookies.set("gclid", gclid, cookieOpts);
    }
    if (gbraid && /^[a-zA-Z0-9_=-]+$/.test(gbraid)) {
      res.cookies.set("gbraid", gbraid, cookieOpts);
    }
    if (wbraid && /^[a-zA-Z0-9_=-]+$/.test(wbraid)) {
      res.cookies.set("wbraid", wbraid, cookieOpts);
    }

    // Per Meta CAPI + Apple Safari ITP 2026 best practices:
    // extend or establish first-party _fbp via HTTP Set-Cookie to survive 7-day JS caps.
    const existingFbp = request.cookies.get("_fbp")?.value;
    const validFbp =
      existingFbp &&
      /^fb\.[0-9]\.[0-9]{13,}\.[0-9]+(\.[a-zA-Z0-9_=-]+)?$/.test(existingFbp)
        ? existingFbp
        : `fb.1.${Date.now()}.${Math.floor(Math.random() * 10_000_000_000)}`;
    res.cookies.set("_fbp", validFbp, cookieOpts);

    return res;
  };

  // Google SEO Best Practice: 308 Permanent Redirect from root / to default canonical locale /en
  if (pathname === "/") {
    const url = request.nextUrl.clone();
    url.pathname = "/en";
    return applyAttributionCookies(NextResponse.redirect(url, 308));
  }

  // Consolidate sunset locales (tr, ar, zh) to canonical English marketplace hubs in a single 308 hop
  const sunsetMatch = pathname.match(/^\/(tr|ar|zh)(\/.*)?$/i);
  if (sunsetMatch) {
    const restPath = sunsetMatch[2] || "";
    const rawSeg = restPath.replace(/^\/+/, "").split("/")[0] || "";
    let decodedSeg = rawSeg.toLowerCase();
    try {
      decodedSeg = decodeURIComponent(rawSeg).trim().toLowerCase();
    } catch {}

    let targetPath = "/en";
    if (decodedSeg) {
      if (
        decodedSeg === "packages" ||
        decodedSeg === "paketler" ||
        decodedSeg === "baqat" ||
        decodedSeg === "taocan" ||
        decodedSeg === "الباقات" ||
        decodedSeg === "باقات" ||
        decodedSeg === "套餐" ||
        decodedSeg.startsWith("istanbul-fotograf-cekimi-paketleri") ||
        decodedSeg.startsWith("istanbul-photoshoot-packages")
      ) {
        targetPath = "/en/packages";
      } else if (
        decodedSeg === "locations" ||
        decodedSeg === "mekanlar" ||
        decodedSeg === "lokasyonlar" ||
        decodedSeg === "amakin" ||
        decodedSeg === "didian" ||
        decodedSeg === "المواقع" ||
        decodedSeg === "مواقع" ||
        decodedSeg === "أماكن" ||
        decodedSeg === "地点"
      ) {
        targetPath = "/en/locations";
      } else if (
        decodedSeg === "blog" ||
        decodedSeg === "المدونة" ||
        decodedSeg === "مدونة" ||
        decodedSeg === "博客"
      ) {
        targetPath = "/en/blog";
      } else if (
        decodedSeg === "about" ||
        decodedSeg === "hakkimizda" ||
        decodedSeg === "man-nahnu" ||
        decodedSeg === "guanyu" ||
        decodedSeg === "من-نحن" ||
        decodedSeg === "حول" ||
        decodedSeg === "关于我们" ||
        decodedSeg === "关于"
      ) {
        targetPath = "/en/about";
      } else if (
        decodedSeg === "contact" ||
        decodedSeg === "iletisim" ||
        decodedSeg === "ittisal" ||
        decodedSeg === "lianxi" ||
        decodedSeg === "اتصل-بنا" ||
        decodedSeg === "اتصل" ||
        decodedSeg === "联系我们" ||
        decodedSeg === "联系"
      ) {
        targetPath = "/en/contact";
      } else if (
        decodedSeg === "privacy" ||
        decodedSeg === "privacy-policy" ||
        decodedSeg === "gizlilik" ||
        decodedSeg === "gizlilik-politikasi" ||
        decodedSeg === "gizlilik-politikası" ||
        decodedSeg === "khususiya" ||
        decodedSeg === "yinsi" ||
        decodedSeg === "الخصوصية" ||
        decodedSeg === "سياسة-الخصوصية" ||
        decodedSeg === "隐私政策" ||
        decodedSeg === "隐私"
      ) {
        targetPath = "/en/privacy";
      } else if (
        decodedSeg === "checkout" ||
        decodedSeg === "odeme" ||
        decodedSeg === "الدفع" ||
        decodedSeg === "dafa" ||
        decodedSeg === "结算" ||
        decodedSeg === "jiesuan"
      ) {
        targetPath = "/en/checkout";
      } else if (decodedSeg === "account") {
        targetPath = `/en${restPath}`;
      }
    }

    const redirectUrl = new URL(
      `${targetPath}${request.nextUrl.search}`,
      request.url,
    );
    return applyAttributionCookies(NextResponse.redirect(redirectUrl, 308));
  }

  // Canonicalize uppercase locale prefixes (e.g. /EN, /DE/about -> /en, /de/about) to 308
  const upperMatch = pathname.match(/^\/([A-Za-z]{2})(\/.*)?$/);
  if (upperMatch) {
    const loc = upperMatch[1];
    const lowerLoc = loc.toLowerCase();
    const validLocales = ["en", "ru", "es", "fr", "de", "ro"];
    if (loc !== lowerLoc && validLocales.includes(lowerLoc)) {
      const url = request.nextUrl.clone();
      url.pathname = `/${lowerLoc}${upperMatch[2] || ""}`;
      return applyAttributionCookies(NextResponse.redirect(url, 308));
    }
  }

  // Canonicalize legacy Romanized checkout URLs to native-script checkout paths (308 Permanent Redirect)
  const legacyCheckoutRedirects: Record<string, string> = {
    "/ru/oplata": "/ru/оплата",
  };
  const normalizedPath =
    pathname.length > 1 ? pathname.replace(/\/$/, "") : pathname;
  const targetCheckoutPath = legacyCheckoutRedirects[normalizedPath];
  if (targetCheckoutPath) {
    const redirectUrl = new URL(
      `${encodeURI(targetCheckoutPath)}${request.nextUrl.search}`,
      request.url,
    );
    return applyAttributionCookies(NextResponse.redirect(redirectUrl, 308));
  }

  // Return 410 Gone for sunset Print Shop URLs so Google removes them cleanly without crawl waste
  const decodedNormPath = (() => {
    try {
      return decodeURIComponent(normalizedPath).toLowerCase();
    } catch {
      return normalizedPath.toLowerCase();
    }
  })();

  const sunsetPrintMatch = decodedNormPath.match(
    /^(?:\/(?:en|ru|es|fr|de|ro))?\/(prints|printuri|pechat|печать|drucke|impresiones|impressions)(?:\/.*)?$/,
  );
  if (sunsetPrintMatch) {
    return new NextResponse("Gone", {
      status: 410,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "X-Robots-Tag": "noindex, nofollow",
        "Cache-Control": "public, max-age=86400, s-maxage=86400",
      },
    });
  }

  // Eliminate Googlebot 307->404 chains by permanently redirecting legacy/unprefixed URLs in a single 308 hop
  const lowerNormPath = decodedNormPath;
  const singleHopLegacyRedirect = ((): string | null => {
    // Strip optional valid locale prefix to evaluate legacy patterns consistently
    const localePrefixMatch = lowerNormPath.match(
      /^\/(en|ru|es|fr|de|ro)(\/.*)?$/,
    );
    const activeLoc = localePrefixMatch ? localePrefixMatch[1] : "en";
    const subPath = localePrefixMatch
      ? localePrefixMatch[2] || ""
      : lowerNormPath;
    const pkgSeg = CORE_PAGE_LOCALIZED_SLUGS.packages[activeLoc] || "packages";
    const locSeg =
      CORE_PAGE_LOCALIZED_SLUGS.locations[activeLoc] || "locations";
    const privacySeg =
      CORE_PAGE_LOCALIZED_SLUGS.privacy[activeLoc] || "privacy";

    if (subPath === "/home") return `/${activeLoc}`;
    if (subPath === "/pricing" || subPath === "/booking") {
      return `/${activeLoc}/${pkgSeg}`;
    }
    if (subPath === "/legal" || subPath.startsWith("/legal/")) {
      return `/${activeLoc}/${privacySeg}`;
    }
    if (subPath === "/my-account" || subPath.startsWith("/my-account/")) {
      return `/${activeLoc}/account/login`;
    }
    if (
      subPath === "/capturing-the-charm-top-istanbul-photo-spots" ||
      subPath === "/photo-spots" ||
      subPath === "/standorte" ||
      subPath === "/reiseziele" ||
      subPath === "/destinații" ||
      subPath === "/destinatii" ||
      subPath === "/направления" ||
      subPath === "/destinos"
    ) {
      return `/${activeLoc}/${locSeg}`;
    }
    const legacyLocPrefixMatch = subPath.match(
      /^\/(photo-spots|standorte|reiseziele|destinații|destinatii|направления|destinos)\/(.+)$/,
    );
    if (legacyLocPrefixMatch) {
      return `/${activeLoc}/${locSeg}/${legacyLocPrefixMatch[2]}`;
    }
    if (
      subPath === "/package-category" ||
      subPath.startsWith("/package-category/")
    ) {
      return `/${activeLoc}/${pkgSeg}`;
    }
    if (subPath.startsWith("/package/")) {
      const rest = subPath.slice("/package/".length);
      return `/${activeLoc}/${pkgSeg}/${rest}`;
    }
    // Truncated Spanish legacy URLs observed in crawler logs
    if (lowerNormPath === "/es/paquetes/sesi") return "/es/paquetes";
    if (lowerNormPath === "/es/blog/c") return "/es/blog";

    // Unprefixed core paths -> permanent 308 to /en/... (instead of next-intl 307 temporary redirect)
    if (!localePrefixMatch) {
      if (
        subPath === "/packages" ||
        subPath.startsWith("/packages/") ||
        subPath === "/locations" ||
        subPath.startsWith("/locations/") ||
        subPath === "/blog" ||
        subPath.startsWith("/blog/") ||
        subPath === "/about" ||
        subPath === "/contact" ||
        subPath === "/privacy" ||
        subPath === "/checkout" ||
        subPath === "/istanbul-photo-guide"
      ) {
        return `/en${normalizedPath}`;
      }
    }

    return null;
  })();

  if (
    singleHopLegacyRedirect &&
    singleHopLegacyRedirect.toLowerCase() !== decodedNormPath
  ) {
    const redirectUrl = new URL(
      `${encodeURI(singleHopLegacyRedirect)}${request.nextUrl.search}`,
      request.url,
    );
    return applyAttributionCookies(NextResponse.redirect(redirectUrl, 308));
  }

  const response = intlMiddleware(request);
  const localeSegment = pathname.split("/")[1]?.toLowerCase();
  if (
    localeSegment &&
    (routing.locales as readonly string[]).includes(localeSegment)
  ) {
    response.headers.set("Content-Language", localeSegment);
  }

  // Prevent indexing of customer portal & private verified review submission links
  if (
    /^\/(?:en|ru|es|fr|de|ro)\/review(?:\/|$)/i.test(pathname) ||
    /^\/review(?:\/|$)/i.test(pathname)
  ) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }

  // Refresh Supabase session cookies for customer portal routes (/[locale]/account/**)
  // so long-lived Server Component navigations don't unexpectedly log customers out.
  if (
    /^\/(?:en|ru|es|fr|de|ro)\/account(?:\/|$)/i.test(pathname) ||
    /^\/account(?:\/|$)/i.test(pathname)
  ) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet, headers) {
            for (const { name, value } of cookiesToSet) {
              request.cookies.set(name, value);
            }
            for (const { name, value, options } of cookiesToSet) {
              response.cookies.set(name, value, options);
            }
            if (headers) {
              for (const [key, value] of Object.entries(headers)) {
                response.headers.set(key, value);
              }
            }
          },
        },
      },
    );
    await supabase.auth.getUser();
  }

  return applyAttributionCookies(response);
}

export const config = {
  matcher: [
    "/((?!api|_next|_vercel|.*\\..*).*)",
    "/",
    "/(ar|en|ru|es|zh|fr|de|ro|tr)/:path*",
    "/admin/:path*",
  ],
};
