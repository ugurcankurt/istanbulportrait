import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { hasMarketingConsent } from "@/lib/consent-server";

const SAFE_CLICK_ID = /^[a-zA-Z0-9_=-]{1,256}$/;
const SAFE_FBP = /^fb\.[0-9]\.[0-9]{13,}\.[0-9]+(\.[a-zA-Z0-9_=-]+)?$/;
const SAFE_FBC = /^fb\.[0-9]\.[0-9]{13,}\.[a-zA-Z0-9_=-]+(\.[a-zA-Z0-9_=-]+)?$/;

const attributionSchema = z.object({
  gclid: z.string().regex(SAFE_CLICK_ID).optional(),
  gbraid: z.string().regex(SAFE_CLICK_ID).optional(),
  wbraid: z.string().regex(SAFE_CLICK_ID).optional(),
  fbclid: z.string().regex(SAFE_CLICK_ID).optional(),
  fbc: z.string().regex(SAFE_FBC).optional(),
  fbp: z.string().regex(SAFE_FBP).optional(),
});

/**
 * First-party HTTP Set-Cookie promotion endpoint for ad attribution signals.
 *
 * Per Apple WebKit Safari ITP (iOS Safari / iOS Chrome) and Meta CAPI 2026 docs,
 * JS-set `document.cookie` entries are capped at 24h–7d, whereas first-party HTTP
 * `Set-Cookie` headers with `Secure; SameSite=Lax` preserve attribution across
 * multi-day travel planning windows.
 *
 * Strictly requires verified `user_consent === "accepted_all"` (`httpOnly` cookie).
 */
export async function POST(request: NextRequest) {
  if (!hasMarketingConsent(request)) {
    return NextResponse.json({ persisted: false, reason: "no_consent" });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = attributionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid attribution payload" },
      { status: 400 },
    );
  }

  const { gclid, gbraid, wbraid, fbclid, fbc, fbp } = parsed.data;
  const response = NextResponse.json({ persisted: true });

  const ninetyDays = 90 * 24 * 60 * 60;
  const cookieOpts = {
    maxAge: ninetyDays,
    path: "/",
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    httpOnly: false,
  };

  if (gclid) response.cookies.set("gclid", gclid, cookieOpts);
  if (gbraid) response.cookies.set("gbraid", gbraid, cookieOpts);
  if (wbraid) response.cookies.set("wbraid", wbraid, cookieOpts);

  if (fbclid) {
    response.cookies.set("_fbc", `fb.1.${Date.now()}.${fbclid}`, cookieOpts);
  } else if (fbc) {
    response.cookies.set("_fbc", fbc, cookieOpts);
  }

  const existingFbp = request.cookies.get("_fbp")?.value;
  const resolvedFbp =
    (existingFbp && SAFE_FBP.test(existingFbp) ? existingFbp : null) ||
    fbp ||
    `fb.1.${Date.now()}.${Math.floor(Math.random() * 10_000_000_000)}`;
  response.cookies.set("_fbp", resolvedFbp, cookieOpts);

  return response;
}
