import { Resend, type WebhookEventPayload } from "resend";
import {
  renderInboundReplyHtml,
  sendAdminInboundAlertEmail,
} from "@/lib/resend";
import type { SiteSettings } from "@/lib/settings-service";
import { supabaseAdmin } from "@/lib/supabase";
import { generateAiEmailReply } from "./ai-responder";
import {
  checkSenderRateLimit,
  evaluateInboundGuardrails,
  parseEmailAddress,
  stripHtmlToText,
} from "./guardrails";
import type {
  InboundEmailRecord,
  NormalizedInboundEmail,
  ThreadContextMessage,
} from "./types";

export interface ProcessInboundResult {
  handled: boolean;
  status: string;
  recordId?: string;
  reason?: string;
  replyId?: string | null;
  draftId?: string | null;
}

function getResendClient(settings: SiteSettings): Resend {
  const apiKey = settings.resend_api_key || process.env.RESEND_API_KEY;
  if (!apiKey || apiKey === "demo-resend-key") {
    throw new Error("Resend API key is not configured.");
  }
  return new Resend(apiKey);
}

/**
 * Fetches full inbound email body, headers, and optional thread history from Resend
 * for BOTH `inbox.email.received` (Resend Inbox) and `email.received` (Resend Receiving).
 */
async function fetchAndNormalizeInboundEvent(
  event: WebhookEventPayload,
  resend: Resend,
): Promise<NormalizedInboundEmail | null> {
  if (event.type === "inbox.email.received") {
    const inboxId = event.data.inbox_id;
    const threadId = event.data.thread_id;
    const emailId = event.data.email_id;

    // Skip outbound events if any ever arrive on this hook
    if (event.data.email?.direction === "outbound") {
      return null;
    }

    const [{ data: msg, error: msgError }, threadListRes] = await Promise.all([
      resend.inboxes.threads.emails.get({ inboxId, threadId, emailId }),
      resend.inboxes.threads.emails
        .list({ inboxId, threadId, limit: 10 })
        .catch(() => ({ data: null, error: null })),
    ]);

    if (msgError || !msg) {
      throw new Error(
        `Failed to fetch Resend Inbox email ${emailId}: ${msgError?.message || "not found"}`,
      );
    }

    if (msg.direction === "outbound") {
      return null;
    }

    const parsedFrom = parseEmailAddress(msg.from);
    const textBody = (msg.text || stripHtmlToText(msg.html) || "").trim();

    const threadHistory: ThreadContextMessage[] = (
      threadListRes?.data?.data || []
    )
      .filter((m) => m.id !== emailId)
      .map((m) => ({
        direction: m.direction,
        from: m.from,
        subject: m.subject,
        text: (m.text || stripHtmlToText(m.html) || "").trim(),
        receivedAt: m.received_at,
      }));

    return {
      resendEmailId: emailId,
      resendInboxId: inboxId,
      resendThreadId: threadId,
      eventType: "inbox.email.received",
      messageId: msg.message_id || null,
      fromRaw: msg.from,
      fromEmail: parsedFrom.email,
      fromName: parsedFrom.name,
      toEmails: Array.isArray(msg.to) ? msg.to : [],
      subject: msg.subject || "(No subject)",
      textBody,
      htmlBody: msg.html || null,
      headers: {},
      threadHistory,
    };
  }

  if (event.type === "email.received") {
    const emailId = event.data.email_id;
    const { data: msg, error: msgError } =
      await resend.emails.receiving.get(emailId);

    if (msgError || !msg) {
      throw new Error(
        `Failed to fetch Resend receiving email ${emailId}: ${msgError?.message || "not found"}`,
      );
    }

    const parsedFrom = parseEmailAddress(msg.from || event.data.from);
    const textBody = (msg.text || stripHtmlToText(msg.html) || "").trim();

    return {
      resendEmailId: emailId,
      resendInboxId: null,
      resendThreadId: null,
      eventType: "email.received",
      messageId: msg.message_id || event.data.message_id || null,
      fromRaw: msg.from || event.data.from,
      fromEmail: parsedFrom.email,
      fromName: parsedFrom.name,
      toEmails: Array.isArray(msg.to) ? msg.to : event.data.to || [],
      subject: msg.subject || event.data.subject || "(No subject)",
      textBody,
      htmlBody: msg.html || null,
      headers: (msg.headers as Record<string, string>) || {},
      threadHistory: [],
    };
  }

  return null;
}

/**
 * Dispatches a threaded reply via Resend Inbox API (preferred) or standard Resend Emails API.
 */
async function dispatchThreadedReply(params: {
  resend: Resend;
  settings: SiteSettings;
  inboxId: string | null;
  threadId: string | null;
  emailId: string;
  toEmail: string;
  messageId: string | null;
  replySubject: string;
  replyText: string;
  replyHtml: string;
}): Promise<{ replyId: string | null }> {
  const {
    resend,
    settings,
    inboxId,
    threadId,
    emailId,
    toEmail,
    messageId,
    replySubject,
    replyText,
    replyHtml,
  } = params;

  // 1. Native Resend Inbox reply (automatically threads inside Resend Inbox & sets In-Reply-To/References)
  if (inboxId && threadId) {
    const { data, error } = await resend.inboxes.threads.emails.reply({
      inboxId,
      threadId,
      emailId,
      subject: replySubject,
      html: replyHtml,
      text: replyText,
      headers: {
        "X-IstanbulPortrait-Auto": "ai-reply",
      },
    });

    if (error) {
      throw new Error(`Resend Inbox reply failed: ${error.message}`);
    }
    return { replyId: data?.id || null };
  }

  // 2. Fallback: Standard Resend Receiving -> threaded outbound email via resend.emails.send
  const fromEmail = settings.contact_email || "info@istanbulportrait.com";
  const fromName = settings.site_name || "Istanbul Portrait";
  const headers: Record<string, string> = {
    "X-IstanbulPortrait-Auto": "ai-reply",
  };
  if (messageId) {
    headers["In-Reply-To"] = messageId;
    headers.References = messageId;
  }

  const { data, error } = await resend.emails.send({
    from: `${fromName} <${fromEmail}>`,
    to: [toEmail],
    replyTo: fromEmail,
    subject: replySubject,
    html: replyHtml,
    text: replyText,
    headers,
  });

  if (error) {
    throw new Error(`Resend send reply failed: ${error.message}`);
  }
  return { replyId: data?.id || null };
}

/**
 * Main webhook workflow for Resend `inbox.email.received` and `email.received` events.
 * Guarantees idempotency, loop prevention, rate limiting, live website grounding, and audit logging.
 */
export async function processResendInboundEvent(
  event: WebhookEventPayload,
  settings: SiteSettings,
): Promise<ProcessInboundResult> {
  if (
    event.type !== "inbox.email.received" &&
    event.type !== "email.received"
  ) {
    return { handled: false, status: "ignored_event", reason: event.type };
  }

  const resend = getResendClient(settings);
  const email = await fetchAndNormalizeInboundEvent(event, resend);
  if (!email) {
    return {
      handled: false,
      status: "ignored_outbound",
      reason: "outbound_message",
    };
  }

  // 1. Atomic Idempotency Claim (UNIQUE resend_email_id prevents duplicate replies on webhook retry)
  const { data: insertedRow, error: insertError } = await supabaseAdmin
    .from("inbound_emails")
    .insert([
      {
        resend_email_id: email.resendEmailId,
        resend_inbox_id: email.resendInboxId,
        resend_thread_id: email.resendThreadId,
        event_type: email.eventType,
        message_id: email.messageId,
        from_email: email.fromEmail,
        from_name: email.fromName,
        to_emails: email.toEmails,
        subject: email.subject,
        text_body: email.textBody,
        html_body: email.htmlBody,
        status: "received",
      },
    ])
    .select("id")
    .single();

  if (insertError) {
    if (insertError.code === "23505") {
      return {
        handled: true,
        status: "duplicate",
        reason: "already_processed",
      };
    }
    throw new Error(
      `Failed to claim inbound email row: ${insertError.message}`,
    );
  }

  const recordId: string = insertedRow.id;

  const updateRecord = async (patch: Record<string, unknown>) => {
    await supabaseAdmin
      .from("inbound_emails")
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq("id", recordId);
  };

  try {
    // 2. Deterministic Anti-Loop & Automated-Sender Guardrails
    const guard = evaluateInboundGuardrails({
      fromEmail: email.fromEmail,
      subject: email.subject,
      headers: email.headers,
      settings,
    });

    if (guard.blocked) {
      await updateRecord({
        status: "skipped",
        category: "spam_or_automated",
        skip_reason: guard.reason || "guardrail_blocked",
      });
      return {
        handled: true,
        status: "skipped",
        recordId,
        reason: guard.reason,
      };
    }

    // 3. Per-Sender 24h Rate Limit
    const rate = await checkSenderRateLimit(
      email.fromEmail,
      settings.ai_auto_reply_max_per_sender_24h,
    );
    if (!rate.allowed) {
      await updateRecord({
        status: "needs_human",
        skip_reason: `rate_limit_exceeded (${rate.recentReplies} replies in 24h)`,
      });
      if (settings.ai_auto_reply_notify_admin) {
        await sendAdminInboundAlertEmail({
          fromEmail: email.fromEmail,
          fromName: email.fromName,
          subject: email.subject,
          category: "rate_limited",
          summary: `Sender reached ${rate.recentReplies} auto-replies in 24h. Manual reply required.`,
          status: "needs_human",
          reason: "rate_limit_exceeded",
          settings,
        });
      }
      return {
        handled: true,
        status: "needs_human",
        recordId,
        reason: "rate_limit_exceeded",
      };
    }

    // 4. Generate Grounded Multilingual AI Reply via Gemini
    const { decision, matchedBookingId } = await generateAiEmailReply({
      email,
      settings,
    });

    if (decision.category === "spam_or_automated") {
      await updateRecord({
        detected_locale: decision.detected_locale,
        category: decision.category,
        ai_confidence: decision.confidence,
        ai_summary: decision.summary,
        matched_booking_id: matchedBookingId,
        status: "skipped",
        skip_reason: decision.needs_human_reason || "ai_classified_spam",
      });
      return {
        handled: true,
        status: "skipped",
        recordId,
        reason: "ai_classified_spam",
      };
    }

    const replyHtml = decision.reply_text
      ? renderInboundReplyHtml({
          replyText: decision.reply_text,
          subject: decision.reply_subject,
          locale: decision.detected_locale,
          settings,
        })
      : null;

    // 5. Decide Auto-Reply vs Draft vs Needs Human
    const canSendAutomatically =
      settings.ai_auto_reply_enabled &&
      settings.ai_auto_reply_mode === "auto" &&
      decision.should_auto_reply &&
      Boolean(decision.reply_text) &&
      Boolean(replyHtml);

    if (canSendAutomatically && replyHtml) {
      const { replyId } = await dispatchThreadedReply({
        resend,
        settings,
        inboxId: email.resendInboxId,
        threadId: email.resendThreadId,
        emailId: email.resendEmailId,
        toEmail: email.fromEmail,
        messageId: email.messageId,
        replySubject: decision.reply_subject,
        replyText: decision.reply_text,
        replyHtml,
      });

      await updateRecord({
        detected_locale: decision.detected_locale,
        category: decision.category,
        ai_confidence: decision.confidence,
        ai_summary: decision.summary,
        reply_subject: decision.reply_subject,
        reply_text: decision.reply_text,
        reply_html: replyHtml,
        resend_reply_id: replyId,
        matched_booking_id: matchedBookingId,
        status: "replied",
        replied_at: new Date().toISOString(),
      });

      return {
        handled: true,
        status: "replied",
        recordId,
        replyId,
      };
    }

    // Draft or Needs-Human path: create native Resend Inbox Draft if this came from Resend Inbox!
    let resendDraftId: string | null = null;
    if (
      email.resendInboxId &&
      email.resendThreadId &&
      decision.reply_text &&
      replyHtml
    ) {
      const { data: draftData, error: draftErr } =
        await resend.inboxes.drafts.create({
          inboxId: email.resendInboxId,
          threadId: email.resendThreadId,
          replyToEmailId: email.resendEmailId,
          subject: decision.reply_subject,
          html: replyHtml,
          text: decision.reply_text,
        });
      if (!draftErr && draftData?.id) {
        resendDraftId = draftData.id;
      } else if (draftErr) {
        console.warn("Resend Inbox draft creation skipped:", draftErr.message);
      }
    }

    const finalStatus = decision.should_auto_reply ? "draft" : "needs_human";
    const skipReason = !settings.ai_auto_reply_enabled
      ? "auto_reply_disabled"
      : settings.ai_auto_reply_mode === "draft"
        ? "draft_mode_enabled"
        : decision.needs_human_reason || "escalated_to_human";

    await updateRecord({
      detected_locale: decision.detected_locale,
      category: decision.category,
      ai_confidence: decision.confidence,
      ai_summary: decision.summary,
      reply_subject: decision.reply_subject,
      reply_text: decision.reply_text,
      reply_html: replyHtml,
      resend_draft_id: resendDraftId,
      matched_booking_id: matchedBookingId,
      status: finalStatus,
      skip_reason: skipReason,
    });

    if (settings.ai_auto_reply_notify_admin) {
      await sendAdminInboundAlertEmail({
        fromEmail: email.fromEmail,
        fromName: email.fromName,
        subject: email.subject,
        category: decision.category,
        summary: decision.summary,
        status: finalStatus,
        reason: skipReason,
        settings,
      });
    }

    return {
      handled: true,
      status: finalStatus,
      recordId,
      draftId: resendDraftId,
      reason: skipReason,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("Error processing inbound email:", message);
    await updateRecord({
      status: "failed",
      error_message: message.slice(0, 1000),
    });
    return {
      handled: true,
      status: "failed",
      recordId,
      reason: message,
    };
  }
}

/**
 * Approves & sends an AI-generated or admin-edited reply for an existing `inbound_emails` row.
 */
export async function sendApprovedInboundReply(params: {
  record: InboundEmailRecord;
  replySubject: string;
  replyText: string;
  settings: SiteSettings;
}): Promise<{ replyId: string | null; replyHtml: string }> {
  const { record, replySubject, replyText, settings } = params;
  const resend = getResendClient(settings);

  const replyHtml = renderInboundReplyHtml({
    replyText,
    subject: replySubject,
    locale: record.detected_locale || "en",
    settings,
  });

  const { replyId } = await dispatchThreadedReply({
    resend,
    settings,
    inboxId: record.resend_inbox_id,
    threadId: record.resend_thread_id,
    emailId: record.resend_email_id,
    toEmail: record.from_email,
    messageId: record.message_id,
    replySubject,
    replyText,
    replyHtml,
  });

  // Clean up any Resend Inbox draft that was replaced by this sent reply
  if (record.resend_inbox_id && record.resend_draft_id) {
    await resend.inboxes.drafts
      .remove({
        inboxId: record.resend_inbox_id,
        draftId: record.resend_draft_id,
      })
      .catch(() => {});
  }

  await supabaseAdmin
    .from("inbound_emails")
    .update({
      reply_subject: replySubject,
      reply_text: replyText,
      reply_html: replyHtml,
      resend_reply_id: replyId,
      status: "replied",
      error_message: null,
      replied_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", record.id);

  return { replyId, replyHtml };
}
