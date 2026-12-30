import { NextResponse } from "next/server";
import { runMarketingDripCycle } from "@/lib/marketing-drip";
import { syncResendContactsWithLeads } from "@/lib/resend-audience-sync";
import { settingsService } from "@/lib/settings-service";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Automated Vercel Cron endpoint (every 30 minutes) driving:
 * - System 1: Istanbul Travel-Date Lead Magnet Drip (14 days & 3 days before arrival)
 * - System 2: 3-Step Booking-Started Lead Recovery Drip (1h -> 24h -> 72h)
 */
export async function GET(request: Request) {
  try {
    const authHeader = request.headers.get("authorization");
    if (
      !process.env.CRON_SECRET ||
      authHeader !== `Bearer ${process.env.CRON_SECRET}`
    ) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const settings = await settingsService.getSettings();
    const apiKey = settings.resend_api_key || process.env.RESEND_API_KEY;
    if (!apiKey || apiKey === "demo-resend-key") {
      return NextResponse.json({
        skipped: true,
        reason: "Resend API key not configured",
      });
    }

    if (
      !settings.marketing_drip_enabled &&
      !settings.booking_recovery_drip_enabled
    ) {
      return NextResponse.json({
        skipped: true,
        reason: "Both marketing drip automations are currently paused",
      });
    }

    // Sync new Resend Audience contacts & unsubscribes before evaluating drip sends
    let resendSync = null;
    try {
      resendSync = await syncResendContactsWithLeads({
        settings,
        pushMissingToResend: true,
        maxPushPerRun: 20,
      });
    } catch (syncErr) {
      console.warn(
        "Resend contact pre-sync warning (continuing drip):",
        syncErr,
      );
    }

    const summary = await runMarketingDripCycle({
      settings,
      dryRun: false,
      maxEmailsPerRun: 35,
    });

    return NextResponse.json({
      success: true,
      resendSync,
      ...summary,
    });
  } catch (error) {
    console.error("CRON Error processing marketing drip:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}
