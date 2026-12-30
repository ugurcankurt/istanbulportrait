import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isServerAdmin } from "@/lib/auth-server";
import { generateAiEmailReply } from "@/lib/inbound-email/ai-responder";
import {
  evaluateInboundGuardrails,
  parseEmailAddress,
} from "@/lib/inbound-email/guardrails";
import { renderInboundReplyHtml } from "@/lib/resend";
import { settingsService } from "@/lib/settings-service";

const simulateSchema = z.object({
  from: z.string().trim().min(3).max(200),
  subject: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(5000),
  customInstructions: z.string().max(4000).optional(),
});

/**
 * Dry-run AI Auto-Reply simulator for Admin Dashboard.
 * Tests guardrails, live Supabase knowledge base grounding, and Gemini reply output
 * WITHOUT sending any real email or mutating the database.
 */
export async function POST(request: NextRequest) {
  try {
    if (!(await isServerAdmin())) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rawBody = await request.json();
    const parsed = simulateSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid simulation input", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const settings = await settingsService.getSettings();
    const parsedFrom = parseEmailAddress(parsed.data.from);

    const guard = evaluateInboundGuardrails({
      fromEmail: parsedFrom.email,
      subject: parsed.data.subject,
      headers: {},
      settings,
    });

    if (guard.blocked) {
      return NextResponse.json({
        blocked: true,
        reason: guard.reason,
        decision: null,
        replyHtml: null,
      });
    }

    const { decision, matchedBookingId } = await generateAiEmailReply({
      email: {
        resendEmailId: "simulation",
        resendInboxId: null,
        resendThreadId: null,
        eventType: "inbox.email.received",
        messageId: null,
        fromRaw: parsed.data.from,
        fromEmail: parsedFrom.email,
        fromName: parsedFrom.name,
        toEmails: [settings.contact_email || "info@istanbulportrait.com"],
        subject: parsed.data.subject,
        textBody: parsed.data.body,
        htmlBody: null,
        headers: {},
        threadHistory: [],
      },
      settings,
      customInstructionsOverride: parsed.data.customInstructions,
    });

    const replyHtml = decision.reply_text
      ? renderInboundReplyHtml({
          replyText: decision.reply_text,
          subject: decision.reply_subject,
          locale: decision.detected_locale,
          settings,
        })
      : null;

    return NextResponse.json({
      blocked: false,
      matchedBookingId,
      decision,
      replyHtml,
    });
  } catch (error) {
    console.error("POST /api/admin/inbox/simulate error:", error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Simulation failed",
      },
      { status: 500 },
    );
  }
}
