export type InboundEmailCategory =
  | "booking_inquiry"
  | "pricing_question"
  | "existing_booking"
  | "location_question"
  | "custom_request"
  | "spam_or_automated"
  | "needs_human";

export type InboundEmailStatus =
  | "received"
  | "replied"
  | "draft"
  | "skipped"
  | "needs_human"
  | "failed";

export interface InboundEmailRecord {
  id: string;
  resend_email_id: string;
  resend_inbox_id: string | null;
  resend_thread_id: string | null;
  event_type: string;
  message_id: string | null;
  from_email: string;
  from_name: string | null;
  to_emails: string[];
  subject: string | null;
  text_body: string | null;
  html_body: string | null;
  detected_locale: string;
  category: InboundEmailCategory | null;
  ai_confidence: number | null;
  ai_summary: string | null;
  reply_subject: string | null;
  reply_text: string | null;
  reply_html: string | null;
  resend_reply_id: string | null;
  resend_draft_id: string | null;
  status: InboundEmailStatus;
  skip_reason: string | null;
  error_message: string | null;
  matched_booking_id: string | null;
  replied_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ThreadContextMessage {
  direction: "inbound" | "outbound";
  from: string;
  subject: string | null;
  text: string;
  receivedAt: string;
}

export interface NormalizedInboundEmail {
  resendEmailId: string;
  resendInboxId: string | null;
  resendThreadId: string | null;
  eventType: "inbox.email.received" | "email.received";
  messageId: string | null;
  fromRaw: string;
  fromEmail: string;
  fromName: string | null;
  toEmails: string[];
  subject: string;
  textBody: string;
  htmlBody: string | null;
  headers: Record<string, string>;
  threadHistory: ThreadContextMessage[];
}

export interface AiReplyDecision {
  detected_locale: string;
  category: InboundEmailCategory;
  confidence: number;
  should_auto_reply: boolean;
  needs_human_reason: string | null;
  summary: string;
  reply_subject: string;
  reply_text: string;
}
