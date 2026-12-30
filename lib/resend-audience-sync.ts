import { Resend } from "resend";
import type { SiteSettings } from "@/lib/settings-service";
import { supabaseAdmin } from "@/lib/supabase";

export interface ResendSyncSummary {
  audienceId: string | null;
  resendContactsFound: number;
  importedToSupabase: number;
  unsubscribesSyncedFromResend: number;
  pushedToResend: number;
  unsubscribesSyncedToResend: number;
  convertedLinked: number;
}

interface ResendContactItem {
  id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  created_at: string;
  unsubscribed: boolean;
}

async function fetchAllResendContacts(
  resend: Resend,
  audienceId?: string | null,
  maxPages = 10,
): Promise<ResendContactItem[]> {
  const byEmail = new Map<string, ResendContactItem>();

  const loadList = async (withAudience: boolean) => {
    let after: string | undefined;
    for (let page = 0; page < maxPages; page++) {
      const options: {
        audienceId?: string;
        limit: number;
        after?: string;
      } = {
        limit: 100,
      };
      if (withAudience && audienceId) {
        options.audienceId = audienceId;
      }
      if (after) {
        options.after = after;
      }

      const { data, error } = await resend.contacts.list(options);
      if (error || !data) {
        if (error) {
          console.warn(
            `Resend contacts.list (${withAudience ? "audience" : "global"}) warning:`,
            error.message,
          );
        }
        break;
      }

      const items = (data.data || []) as ResendContactItem[];
      for (const item of items) {
        const norm = item.email?.trim().toLowerCase();
        if (!norm) continue;
        const existing = byEmail.get(norm);
        // Preserve unsubscribed=true if marked unsubscribed in either scope
        if (!existing || (item.unsubscribed && !existing.unsubscribed)) {
          byEmail.set(norm, { ...item, email: norm });
        }
      }

      if (!data.has_more || items.length === 0) break;
      after = items[items.length - 1]?.id;
      if (!after) break;
    }
  };

  if (audienceId) {
    await loadList(true);
  }
  await loadList(false);

  return Array.from(byEmail.values());
}

/**
 * Two-way synchronization between Resend Contacts/Audience and Supabase `public.leads`.
 * - Pulls every contact collected in Resend into `public.leads` (`lead_source = 'resend_audience'`)
 * - Propagates Resend unsubscribes to Supabase (and Supabase unsubscribes back to Resend)
 * - Pushes opted-in website leads (`travel_guide`, `newsletter`) into Resend Audience
 * - Auto-links any imported Resend contact that already has a confirmed/completed booking
 */
export async function syncResendContactsWithLeads(params: {
  settings: SiteSettings;
  pushMissingToResend?: boolean;
  maxPushPerRun?: number;
}): Promise<ResendSyncSummary> {
  const { settings, pushMissingToResend = true, maxPushPerRun = 25 } = params;

  const apiKey = settings.resend_api_key || process.env.RESEND_API_KEY;
  if (!apiKey || apiKey === "demo-resend-key") {
    throw new Error("Resend API key is not configured");
  }

  const resend = new Resend(apiKey);
  let audienceId = settings.resend_audience_id?.trim() || null;

  // Auto-discover the first segment/audience if not explicitly set in settings
  if (!audienceId) {
    try {
      const { data: segmentsData } = await resend.segments.list();
      const firstSegment = segmentsData?.data?.[0];
      if (firstSegment?.id) {
        audienceId = firstSegment.id;
      }
    } catch {
      // Continue with global contacts if segments.list is unavailable
    }
  }

  const summary: ResendSyncSummary = {
    audienceId,
    resendContactsFound: 0,
    importedToSupabase: 0,
    unsubscribesSyncedFromResend: 0,
    pushedToResend: 0,
    unsubscribesSyncedToResend: 0,
    convertedLinked: 0,
  };

  const [resendContacts, { data: existingLeads }, { data: confirmedBookings }] =
    await Promise.all([
      fetchAllResendContacts(resend, audienceId),
      supabaseAdmin
        .from("leads")
        .select(
          "id, email, first_name, last_name, lead_source, marketing_consent, unsubscribed_at, converted_booking_id",
        )
        .not("email", "is", null)
        .neq("email", ""),
      supabaseAdmin
        .from("bookings")
        .select("id, user_email")
        .in("status", ["confirmed", "completed"])
        .not("user_email", "is", null),
    ]);

  summary.resendContactsFound = resendContacts.length;

  const confirmedByEmail = new Map<string, string>();
  for (const row of (confirmedBookings as Array<{
    id: string;
    user_email: string;
  }> | null) || []) {
    const norm = row.user_email?.trim().toLowerCase();
    if (norm && !confirmedByEmail.has(norm)) {
      confirmedByEmail.set(norm, row.id);
    }
  }

  type LeadLite = {
    id: string;
    email: string;
    first_name: string | null;
    last_name: string | null;
    lead_source: string;
    marketing_consent: boolean;
    unsubscribed_at: string | null;
    converted_booking_id: string | null;
  };

  const leadsByEmail = new Map<string, LeadLite[]>();
  for (const lead of (existingLeads as LeadLite[] | null) || []) {
    const norm = lead.email?.trim().toLowerCase();
    if (!norm) continue;
    const list = leadsByEmail.get(norm) || [];
    list.push(lead);
    leadsByEmail.set(norm, list);
  }

  const resendByEmail = new Map<string, ResendContactItem>();
  const nowIso = new Date().toISOString();
  const rowsToInsert: Array<Record<string, unknown>> = [];

  // 1. Pull Resend contacts -> Supabase leads
  for (const contact of resendContacts) {
    const emailNorm = contact.email.trim().toLowerCase();
    resendByEmail.set(emailNorm, contact);

    const existingRows = leadsByEmail.get(emailNorm);
    const matchedBookingId = confirmedByEmail.get(emailNorm) || null;

    if (!existingRows || existingRows.length === 0) {
      if (matchedBookingId) summary.convertedLinked++;
      rowsToInsert.push({
        first_name: contact.first_name || "",
        last_name: contact.last_name || "",
        email: emailNorm,
        phone: "",
        lead_source: "resend_audience",
        locale: "en",
        marketing_consent: !contact.unsubscribed,
        consent_at: contact.unsubscribed ? null : contact.created_at || nowIso,
        unsubscribed_at: contact.unsubscribed ? nowIso : null,
        converted_booking_id: matchedBookingId,
        raw_data: {
          resendContactId: contact.id,
          resendAudienceId: audienceId,
          syncedFrom: "resend",
        },
        created_at: contact.created_at || nowIso,
        updated_at: nowIso,
      });
    } else if (contact.unsubscribed) {
      const needsUnsubSync = existingRows.some((r) => !r.unsubscribed_at);
      if (needsUnsubSync) {
        await supabaseAdmin
          .from("leads")
          .update({
            unsubscribed_at: nowIso,
            marketing_consent: false,
            updated_at: nowIso,
          })
          .ilike("email", emailNorm);
        summary.unsubscribesSyncedFromResend++;
      }
    }
  }

  if (rowsToInsert.length > 0) {
    const { error: insertError } = await supabaseAdmin
      .from("leads")
      .insert(rowsToInsert);
    if (insertError) {
      console.error(
        "Failed to import Resend contacts into leads:",
        insertError,
      );
      throw new Error(`Supabase import failed: ${insertError.message}`);
    }
    summary.importedToSupabase = rowsToInsert.length;
  }

  // 2. Push opted-in website leads & Supabase unsubscribes -> Resend Audience
  if (pushMissingToResend && audienceId) {
    let pushed = 0;
    for (const [emailNorm, rows] of leadsByEmail.entries()) {
      const isUnsubscribedLocally = rows.some((r) =>
        Boolean(r.unsubscribed_at),
      );
      const existingResend = resendByEmail.get(emailNorm);

      // Propagate local unsubscribe back to Resend
      if (
        isUnsubscribedLocally &&
        existingResend &&
        !existingResend.unsubscribed
      ) {
        try {
          await resend.contacts.update({
            email: emailNorm,
            audienceId,
            unsubscribed: true,
          });
          summary.unsubscribesSyncedToResend++;
        } catch (err) {
          console.warn(
            `Failed to push unsubscribe to Resend for ${emailNorm}:`,
            err,
          );
        }
        continue;
      }

      // Push opted-in website leads missing in Resend Audience
      const hasOptedInLead = rows.some(
        (r) =>
          r.marketing_consent &&
          !r.unsubscribed_at &&
          (r.lead_source === "travel_guide" || r.lead_source === "newsletter"),
      );

      if (hasOptedInLead && !existingResend && pushed < maxPushPerRun) {
        const primary = rows[0];
        try {
          await resend.contacts.create({
            email: emailNorm,
            firstName: primary.first_name || "",
            lastName: primary.last_name || "",
            unsubscribed: false,
            audienceId,
          });
          pushed++;
          summary.pushedToResend++;
        } catch (err) {
          console.warn(
            `Failed to push opted-in lead to Resend (${emailNorm}):`,
            err,
          );
        }
      }
    }
  }

  return summary;
}
