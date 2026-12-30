import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import { hasMarketingConsent } from "@/lib/consent-server";
import { extractClientIdFromCookie } from "@/lib/ga4-server";
import {
  checkRateLimit,
  createRateLimitError,
  getClientIP,
} from "@/lib/rate-limit";
import { supabaseAdmin } from "@/lib/supabase";

const SAFE_CLICK_ID = /^[a-zA-Z0-9_=-]{1,256}$/;
const SAFE_REF_CODE = /^WA-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4,6}$/;

const whatsappSessionSchema = z.object({
  refCode: z.string().regex(SAFE_REF_CODE),
  sourceSurface: z
    .enum([
      "floating_button",
      "booking_card",
      "contact_page",
      "footer",
      "navigation",
    ])
    .default("floating_button"),
  packageId: z.string().trim().max(120).optional().nullable(),
  locale: z.string().trim().max(12).default("en"),
  landingPage: z.string().trim().max(1000).optional().nullable(),
  referrer: z.string().trim().max(1000).optional().nullable(),
  utmSource: z.string().trim().max(200).optional().nullable(),
  utmMedium: z.string().trim().max(200).optional().nullable(),
  utmCampaign: z.string().trim().max(200).optional().nullable(),
  utmTerm: z.string().trim().max(200).optional().nullable(),
  utmContent: z.string().trim().max(200).optional().nullable(),
  gclid: z.string().trim().max(256).optional().nullable(),
  gbraid: z.string().trim().max(256).optional().nullable(),
  wbraid: z.string().trim().max(256).optional().nullable(),
  fbc: z.string().trim().max(256).optional().nullable(),
  fbp: z.string().trim().max(256).optional().nullable(),
  externalId: z.string().trim().max(128).optional().nullable(),
});

function sanitizeClickId(val?: string | null): string | null {
  if (!val) return null;
  const trimmed = val.trim();
  return SAFE_CLICK_ID.test(trimmed) ? trimmed : null;
}

function sanitizeMetaCookie(val?: string | null): string | null {
  if (!val) return null;
  const trimmed = val.trim();
  return /^fb\.[0-9]\.[0-9]{10,}\.[a-zA-Z0-9_=-]+(\.[a-zA-Z0-9_=-]+)?$/.test(
    trimmed,
  )
    ? trimmed
    : null;
}

function extractGaSessionId(request: NextRequest): string | null {
  const measurementIdCookie = request.cookies
    .getAll()
    .find((c) => c.name.startsWith("_ga_"))?.value;
  if (!measurementIdCookie) return null;
  const raw = measurementIdCookie.split(".")[2] || "";
  const match = raw.match(/^s?(\d+)/);
  return match ? match[1] : null;
}

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIP(request);
    const rateLimitResult = await checkRateLimit(ip, {
      windowMs: 60 * 1000,
      maxRequests: 25,
    });

    if (!rateLimitResult.success) {
      return createRateLimitError(rateLimitResult.resetTime);
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = whatsappSessionSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid WhatsApp session payload" },
        { status: 400 },
      );
    }

    const data = parsed.data;
    const marketingConsent = hasMarketingConsent(request);

    // Strictly gate ad/cookie attribution identifiers on explicit marketing consent
    const gclid = marketingConsent
      ? sanitizeClickId(request.cookies.get("gclid")?.value || data.gclid)
      : null;
    const gbraid = marketingConsent
      ? sanitizeClickId(request.cookies.get("gbraid")?.value || data.gbraid)
      : null;
    const wbraid = marketingConsent
      ? sanitizeClickId(request.cookies.get("wbraid")?.value || data.wbraid)
      : null;
    const fbc = marketingConsent
      ? sanitizeMetaCookie(request.cookies.get("_fbc")?.value || data.fbc)
      : null;
    const fbp = marketingConsent
      ? sanitizeMetaCookie(request.cookies.get("_fbp")?.value || data.fbp)
      : null;
    const externalId = marketingConsent ? data.externalId || null : null;
    const gaClientId = marketingConsent
      ? extractClientIdFromCookie(request.cookies.get("_ga")?.value) || null
      : null;
    const gaSessionId = marketingConsent ? extractGaSessionId(request) : null;
    const userAgent = marketingConsent
      ? request.headers.get("user-agent")?.slice(0, 512) || null
      : null;
    const storedIp = marketingConsent ? ip || null : null;

    const { error } = await supabaseAdmin.from("whatsapp_sessions").upsert(
      {
        ref_code: data.refCode,
        source_surface: data.sourceSurface,
        package_id: data.packageId || null,
        locale: data.locale || "en",
        landing_page:
          data.landingPage || request.headers.get("referer") || null,
        referrer: marketingConsent ? data.referrer || null : null,
        utm_source: marketingConsent ? data.utmSource || null : null,
        utm_medium: marketingConsent ? data.utmMedium || null : null,
        utm_campaign: marketingConsent ? data.utmCampaign || null : null,
        utm_term: marketingConsent ? data.utmTerm || null : null,
        utm_content: marketingConsent ? data.utmContent || null : null,
        gclid,
        gbraid,
        wbraid,
        fbc,
        fbp,
        external_id: externalId,
        ga_client_id: gaClientId,
        ga_session_id: gaSessionId,
        ip_address: storedIp,
        user_agent: userAgent,
        marketing_consent: marketingConsent,
      },
      { onConflict: "ref_code", ignoreDuplicates: true },
    );

    if (error) {
      console.error("[WhatsApp Session] Insert failed:", error.message);
      return NextResponse.json(
        { error: "Failed to persist session" },
        { status: 500 },
      );
    }

    return NextResponse.json({ success: true, refCode: data.refCode });
  } catch (err) {
    console.error("[WhatsApp Session] Unexpected error:", err);
    return NextResponse.json(
      { error: "Failed to record WhatsApp session" },
      { status: 500 },
    );
  }
}
