import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isServerAdmin } from "@/lib/auth-server";
import { generateAiEmailReply } from "@/lib/inbound-email/ai-responder";
import { sendApprovedInboundReply } from "@/lib/inbound-email/processor";
import type { InboundEmailRecord } from "@/lib/inbound-email/types";
import { renderInboundReplyHtml } from "@/lib/resend";
import { settingsService } from "@/lib/settings-service";
import { createServerSupabaseAdminClient } from "@/lib/supabase/server";

const replyActionSchema = z.object({
  action: z.enum(["send", "regenerate", "mark_skipped"]),
  replySubject: z.string().trim().min(1).max(200).optional(),
  replyText: z.string().trim().min(1).max(10000).optional(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    if (!(await isServerAdmin())) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const rawBody = await request.json();
    const parsed = replyActionSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request payload", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const supabase = await createServerSupabaseAdminClient();
    const { data: record, error } = await supabase
      .from("inbound_emails")
      .select("*")
      .eq("id", id)
      .single();

    if (error || !record) {
      return NextResponse.json(
        { error: "Inbound email record not found" },
        { status: 404 },
      );
    }

    const emailRecord = record as InboundEmailRecord;
    const settings = await settingsService.getSettings();

    if (parsed.data.action === "mark_skipped") {
      await supabase
        .from("inbound_emails")
        .update({
          status: "skipped",
          skip_reason: "marked_handled_by_admin",
          updated_at: new Date().toISOString(),
        })
        .eq("id", id);

      return NextResponse.json({ success: true, status: "skipped" });
    }

    if (parsed.data.action === "regenerate") {
      const { decision, matchedBookingId } = await generateAiEmailReply({
        email: {
          resendEmailId: emailRecord.resend_email_id,
          resendInboxId: emailRecord.resend_inbox_id,
          resendThreadId: emailRecord.resend_thread_id,
          eventType:
            emailRecord.event_type === "email.received"
              ? "email.received"
              : "inbox.email.received",
          messageId: emailRecord.message_id,
          fromRaw: emailRecord.from_name
            ? `${emailRecord.from_name} <${emailRecord.from_email}>`
            : emailRecord.from_email,
          fromEmail: emailRecord.from_email,
          fromName: emailRecord.from_name,
          toEmails: emailRecord.to_emails || [],
          subject: emailRecord.subject || "(No subject)",
          textBody: emailRecord.text_body || "",
          htmlBody: emailRecord.html_body,
          headers: {},
          threadHistory: [],
        },
        settings,
      });

      const replyHtml = decision.reply_text
        ? renderInboundReplyHtml({
            replyText: decision.reply_text,
            subject: decision.reply_subject,
            locale: decision.detected_locale,
            settings,
          })
        : null;

      await supabase
        .from("inbound_emails")
        .update({
          detected_locale: decision.detected_locale,
          category: decision.category,
          ai_confidence: decision.confidence,
          ai_summary: decision.summary,
          reply_subject: decision.reply_subject,
          reply_text: decision.reply_text,
          reply_html: replyHtml,
          matched_booking_id: matchedBookingId,
          status: decision.should_auto_reply ? "draft" : "needs_human",
          error_message: null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id);

      return NextResponse.json({
        success: true,
        decision,
        replyHtml,
      });
    }

    // action === "send"
    const finalSubject =
      parsed.data.replySubject ||
      emailRecord.reply_subject ||
      `Re: ${emailRecord.subject || "Your Inquiry"}`;
    const finalText = parsed.data.replyText || emailRecord.reply_text || "";

    if (!finalText) {
      return NextResponse.json(
        { error: "Reply text cannot be empty" },
        { status: 400 },
      );
    }

    const { replyId, replyHtml } = await sendApprovedInboundReply({
      record: emailRecord,
      replySubject: finalSubject,
      replyText: finalText,
      settings,
    });

    return NextResponse.json({
      success: true,
      status: "replied",
      replyId,
      replyHtml,
    });
  } catch (error) {
    console.error("POST /api/admin/inbox/[id]/reply error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to process action",
      },
      { status: 500 },
    );
  }
}
