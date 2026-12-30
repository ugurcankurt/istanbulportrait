import { type NextRequest, NextResponse } from "next/server";
import { Resend, type WebhookEventPayload } from "resend";
import { processResendInboundEvent } from "@/lib/inbound-email/processor";
import { settingsService } from "@/lib/settings-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Resend Inbound Webhook Endpoint
 * Handles both `inbox.email.received` (Resend Inbox) and `email.received` (Resend Receiving).
 *
 * Configure in Resend Dashboard -> Webhooks:
 *   URL: https://istanbulportrait.com/api/webhooks/resend-inbound
 *   Events: inbox.email.received (and/or email.received)
 *   Copy Signing Secret (`whsec_...`) into Admin Settings -> Resend Webhook Secret or RESEND_WEBHOOK_SECRET env var.
 */
export async function POST(request: NextRequest) {
  try {
    // 1. Read raw body as exact text BEFORE any JSON parsing (required for Svix HMAC verification)
    const rawPayload = await request.text();

    const svixId = request.headers.get("svix-id");
    const svixTimestamp = request.headers.get("svix-timestamp");
    const svixSignature = request.headers.get("svix-signature");

    if (!svixId || !svixTimestamp || !svixSignature) {
      return NextResponse.json(
        { error: "Missing required Svix webhook signature headers" },
        { status: 400 },
      );
    }

    const settings = await settingsService.getSettings();
    const webhookSecret =
      settings.resend_webhook_secret || process.env.RESEND_WEBHOOK_SECRET;
    const resendApiKey = settings.resend_api_key || process.env.RESEND_API_KEY;

    if (!webhookSecret) {
      console.error(
        "Resend inbound webhook received but RESEND_WEBHOOK_SECRET is not configured.",
      );
      return NextResponse.json(
        { error: "Webhook signing secret not configured" },
        { status: 500 },
      );
    }

    const resend = new Resend(resendApiKey || "re_verify_only");

    // 2. Cryptographically verify webhook signature via Resend SDK
    let event: WebhookEventPayload;
    try {
      event = resend.webhooks.verify({
        payload: rawPayload,
        headers: {
          id: svixId,
          timestamp: svixTimestamp,
          signature: svixSignature,
        },
        webhookSecret: webhookSecret.trim(),
      });
    } catch (verifyErr) {
      console.error(
        "Resend webhook signature verification failed:",
        verifyErr instanceof Error ? verifyErr.message : String(verifyErr),
      );
      return NextResponse.json(
        { error: "Invalid webhook signature" },
        { status: 400 },
      );
    }

    // 3. Process inbound email event
    const result = await processResendInboundEvent(event, settings);

    return NextResponse.json(
      {
        received: true,
        eventType: event.type,
        ...result,
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("Resend inbound webhook fatal error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}
