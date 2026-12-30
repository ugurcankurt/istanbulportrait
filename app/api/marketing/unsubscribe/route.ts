import { type NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { verifyUnsubscribeToken } from "@/lib/booking-token";
import {
  getEmailBaseUrl,
  getEmailColors,
  renderEmailLayout,
} from "@/lib/resend";
import { settingsService } from "@/lib/settings-service";
import { supabaseAdmin } from "@/lib/supabase";

async function processUnsubscribe(email: string, token: string | null) {
  const normalized = email.trim().toLowerCase();
  if (!normalized || !verifyUnsubscribeToken(normalized, token)) {
    return { valid: false as const };
  }

  const nowIso = new Date().toISOString();

  // 1. Mark all lead rows for this email as unsubscribed in Supabase
  await supabaseAdmin
    .from("leads")
    .update({
      unsubscribed_at: nowIso,
      marketing_consent: false,
      updated_at: nowIso,
    })
    .ilike("email", normalized);

  // 2. Sync unsubscribe flag to Resend Audience if configured
  try {
    const settings = await settingsService.getSettings();
    const apiKey = settings.resend_api_key || process.env.RESEND_API_KEY;
    if (apiKey && apiKey !== "demo-resend-key" && settings.resend_audience_id) {
      const resend = new Resend(apiKey);
      await resend.contacts.update({
        email: normalized,
        audienceId: settings.resend_audience_id,
        unsubscribed: true,
      });
    }
  } catch (err) {
    // Non-fatal: Supabase unsubscribe is the source of truth for drip suppression
    console.warn("Resend audience unsubscribe sync warning:", err);
  }

  return { valid: true as const, email: normalized };
}

/**
 * RFC 8058 One-Click Unsubscribe endpoint (called automatically by Gmail / Apple Mail / Yahoo)
 */
export async function POST(request: NextRequest) {
  const email = request.nextUrl.searchParams.get("email") || "";
  const token = request.nextUrl.searchParams.get("token");

  const result = await processUnsubscribe(email, token);
  if (!result.valid) {
    return NextResponse.json(
      { error: "Invalid or expired unsubscribe link" },
      { status: 400 },
    );
  }

  return NextResponse.json({ success: true, unsubscribed: true });
}

/**
 * User-clicked unsubscribe confirmation page
 */
export async function GET(request: NextRequest) {
  const email = request.nextUrl.searchParams.get("email") || "";
  const token = request.nextUrl.searchParams.get("token");
  const locale = request.nextUrl.searchParams.get("locale") || "en";

  const settings = await settingsService.getSettings();
  const colors = getEmailColors(settings);
  const baseUrl = getEmailBaseUrl(settings);
  const result = await processUnsubscribe(email, token);

  const safeEmail = email
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  const content = result.valid
    ? `
      <h2 style="color: ${colors.text}; margin-top: 0; font-size: 24px;">You Have Been Unsubscribed</h2>
      <p style="font-size: 16px; line-height: 1.6; color: ${colors.textMuted};">
        <strong>${safeEmail}</strong> has been removed from our marketing and travel guide emails. You will no longer receive promotional follow-ups from us.
      </p>
      <p style="font-size: 14px; line-height: 1.6; color: ${colors.textMuted};">
        Note: If you have an active photoshoot booking, you will still receive essential transactional messages (such as your booking confirmation and photo gallery link).
      </p>
      <div style="text-align: center; margin: 32px 0;">
        <a href="${baseUrl}/${locale}" style="display: inline-block; background-color: ${colors.primary}; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 15px;">
          Return to ${settings.site_name || "Istanbul Portrait"}
        </a>
      </div>
    `
    : `
      <h2 style="color: ${colors.text}; margin-top: 0; font-size: 24px;">Invalid Unsubscribe Link</h2>
      <p style="font-size: 16px; line-height: 1.6; color: ${colors.textMuted};">
        This unsubscribe link is invalid or has expired. If you wish to opt out of marketing emails, please reply to any email or contact
        <a href="mailto:${settings.contact_email || "info@istanbulportrait.com"}" style="color: ${colors.primary}; font-weight: bold;">${settings.contact_email || "info@istanbulportrait.com"}</a>.
      </p>
    `;

  const html = renderEmailLayout(
    content,
    "Email Preferences",
    locale,
    settings,
  );
  return new NextResponse(html, {
    status: result.valid ? 200 : 400,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
