import type { SiteSettings } from "@/lib/settings-service";
import { supabaseAdmin } from "@/lib/supabase";

export interface ParsedAddress {
  email: string;
  name: string | null;
}

/**
 * Extracts normalized lowercase email + optional display name from RFC 5322 sender strings
 * such as `Jane Doe <jane@example.com>` or `jane@example.com`.
 */
export function parseEmailAddress(raw?: string | null): ParsedAddress {
  const input = (raw || "").trim();
  if (!input) return { email: "", name: null };

  const angleMatch = input.match(/^(.*?)<([^<>@\s]+@[^<>@\s]+)>$/);
  if (angleMatch) {
    const cleanName = angleMatch[1].replace(/^["'\s]+|["'\s]+$/g, "").trim();
    return {
      email: angleMatch[2].trim().toLowerCase(),
      name: cleanName || null,
    };
  }

  const bareMatch = input.match(/([^\s<>@]+@[^\s<>@]+)/);
  if (bareMatch) {
    return {
      email: bareMatch[1].trim().toLowerCase(),
      name: null,
    };
  }

  return { email: input.toLowerCase(), name: null };
}

/**
 * Converts HTML email bodies into clean readable plain text for AI processing.
 */
export function stripHtmlToText(html?: string | null): string {
  if (!html) return "";
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<(br|\/p|\/div|\/li|\/tr|\/h[1-6])\b[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

const AUTOMATED_LOCAL_PART_PATTERNS = [
  /^no-?reply$/i,
  /^do-?not-?reply$/i,
  /^mailer-daemon$/i,
  /^postmaster$/i,
  /^bounces?$/i,
  /^daemon$/i,
  /^auto(mated|responder|reply)?$/i,
  /^notifications?$/i,
  /^alerts?$/i,
  /^newsletter$/i,
  /^updates?$/i,
  /^receipts?$/i,
  /^billing$/i,
  /^invoices?$/i,
  /^security$/i,
  /^verify$/i,
  /^verification$/i,
  /^feedback-?loop$/i,
  /^dmarc/i,
  /^abuse$/i,
];

const AUTOMATED_SUBJECT_PATTERNS = [
  /\b(out of office|automatic reply|auto[- ]?reply|vacation reply|away from office)\b/i,
  /\b(delivery status notification|undeliverable|mail delivery failed|returned mail|failure notice)\b/i,
  /\b(otomatik yanıt|ofis dışında|teslim edilemedi)\b/i,
  /\b(abwesenheitsnotiz|automatische antwort|réponse automatique|respuesta automática|автоматический ответ)\b/i,
  /^(🎉 new booking:|🟢 new lead:)/i,
];

function getHeaderInsensitive(
  headers: Record<string, string>,
  name: string,
): string | null {
  const lower = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === lower && v) {
      return String(v).trim();
    }
  }
  return null;
}

export interface GuardrailResult {
  blocked: boolean;
  reason?: string;
}

/**
 * Deterministic anti-loop & anti-autoresponder checks that run BEFORE calling Gemini
 * so automated bounces, newsletters, or self-sent messages never trigger infinite loops.
 */
export function evaluateInboundGuardrails(params: {
  fromEmail: string;
  subject: string;
  headers: Record<string, string>;
  settings: SiteSettings;
}): GuardrailResult {
  const { fromEmail, subject, headers, settings } = params;
  const sender = fromEmail.trim().toLowerCase();

  if (!sender?.includes("@")) {
    return { blocked: true, reason: "invalid_sender_email" };
  }

  const [localPart, domain] = sender.split("@");

  // 1. Self-loop prevention (never reply to our own domain or configured studio emails)
  const ownEmails = new Set(
    [
      settings.contact_email,
      settings.admin_email,
      process.env.NEXT_PUBLIC_ADMIN_EMAIL,
    ]
      .filter(Boolean)
      .map((e) => String(e).trim().toLowerCase()),
  );

  if (ownEmails.has(sender)) {
    return { blocked: true, reason: "self_sender_loop_guard" };
  }

  let ownHost = "istanbulportrait.com";
  try {
    if (settings.app_base_url) {
      ownHost = new URL(settings.app_base_url).hostname
        .replace(/^www\./, "")
        .toLowerCase();
    }
  } catch {
    // keep default
  }

  if (domain === ownHost || domain.endsWith(`.${ownHost}`)) {
    return { blocked: true, reason: "own_domain_loop_guard" };
  }

  // 2. RFC 3834 & bulk/list email headers
  const autoSubmitted = getHeaderInsensitive(headers, "auto-submitted");
  if (autoSubmitted && autoSubmitted.toLowerCase() !== "no") {
    return { blocked: true, reason: `header_auto_submitted:${autoSubmitted}` };
  }

  const precedence = getHeaderInsensitive(headers, "precedence");
  if (
    precedence &&
    /^(bulk|junk|list|auto_reply)$/i.test(precedence.toLowerCase())
  ) {
    return { blocked: true, reason: `header_precedence:${precedence}` };
  }

  const autoSuppress = getHeaderInsensitive(
    headers,
    "x-auto-response-suppress",
  );
  if (autoSuppress && /(all|oof|auto|dr)/i.test(autoSuppress)) {
    return { blocked: true, reason: "header_x_auto_response_suppress" };
  }

  const listUnsubscribe = getHeaderInsensitive(headers, "list-unsubscribe");
  const listId = getHeaderInsensitive(headers, "list-id");
  if (listUnsubscribe || listId) {
    return { blocked: true, reason: "mailing_list_or_newsletter" };
  }

  const xAutoReplied = getHeaderInsensitive(headers, "x-istanbulportrait-auto");
  if (xAutoReplied) {
    return { blocked: true, reason: "internal_auto_reply_header" };
  }

  // 3. No-reply / daemon / automated sender local-part patterns
  if (AUTOMATED_LOCAL_PART_PATTERNS.some((re) => re.test(localPart))) {
    return { blocked: true, reason: `automated_sender:${localPart}` };
  }

  // 4. Out-of-office / bounce / internal notification subject patterns
  if (AUTOMATED_SUBJECT_PATTERNS.some((re) => re.test(subject))) {
    return { blocked: true, reason: "automated_or_oof_subject" };
  }

  return { blocked: false };
}

/**
 * Per-sender 24-hour rate limit using the indexed `inbound_emails` table.
 * Prevents an automated external sender from exhausting Gemini / Resend quotas.
 */
export async function checkSenderRateLimit(
  fromEmail: string,
  maxRepliesPer24h: number,
): Promise<{ allowed: boolean; recentReplies: number }> {
  const limit = Math.max(1, Math.min(20, maxRepliesPer24h || 3));
  const sinceIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  const { count, error } = await supabaseAdmin
    .from("inbound_emails")
    .select("id", { count: "exact", head: true })
    .ilike("from_email", fromEmail.trim().toLowerCase())
    .eq("status", "replied")
    .gte("created_at", sinceIso);

  if (error) {
    console.warn("Rate limit check warning:", error.message);
    return { allowed: true, recentReplies: 0 };
  }

  const recentReplies = count ?? 0;
  return {
    allowed: recentReplies < limit,
    recentReplies,
  };
}
