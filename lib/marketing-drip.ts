import {
  type MarketingCampaignKey,
  sendMarketingDripEmail,
} from "@/lib/marketing-emails";
import { promoService } from "@/lib/promo-service";
import type { SiteSettings } from "@/lib/settings-service";
import { supabaseAdmin } from "@/lib/supabase";

export interface LeadDripRow {
  id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  lead_source: string;
  locale: string | null;
  travel_date: string | null;
  marketing_consent: boolean;
  unsubscribed_at: string | null;
  drip_stage: number;
  last_drip_sent_at: string | null;
  converted_booking_id: string | null;
  raw_data: Record<string, unknown> | null;
  created_at: string;
}

export interface DripCycleSummary {
  dryRun: boolean;
  convertedMarked: number;
  travelDripSent: number;
  recoveryDripSent: number;
  skipped: number;
  failed: number;
  preview: Array<{
    leadId: string;
    email: string;
    campaignType: "travel_guide" | "booking_recovery";
    campaignKey: MarketingCampaignKey;
    locale: string;
    travelDate: string | null;
  }>;
}

function getIstanbulTodayStr(): string {
  return new Date().toLocaleDateString("en-CA", {
    timeZone: "Europe/Istanbul",
  });
}

function diffDaysFromToday(isoDate: string, todayStr: string): number {
  const targetMs = new Date(`${isoDate}T00:00:00Z`).getTime();
  const todayMs = new Date(`${todayStr}T00:00:00Z`).getTime();
  return Math.round((targetMs - todayMs) / (24 * 60 * 60 * 1000));
}

async function getFirstActivePromo(): Promise<{
  code: string;
  percentage: number;
} | null> {
  try {
    const promos = await promoService.getAllPromoCodes();
    const now = Date.now();
    for (const promo of promos) {
      if (!promo.is_active) continue;
      if (promo.max_uses !== null && promo.current_uses >= promo.max_uses)
        continue;
      if (promo.start_date && now < new Date(promo.start_date).getTime())
        continue;
      if (promo.end_date && now > new Date(promo.end_date).getTime()) continue;
      return {
        code: promo.code,
        percentage: promo.discount_percentage,
      };
    }
  } catch (err) {
    console.warn("Could not load active promo code for marketing drip:", err);
  }
  return null;
}

/**
 * Executes one idempotent cycle of System 1 (Istanbul Travel-Date Drip)
 * and System 2 (3-Step Booking-Started Recovery Drip).
 *
 * Guarantees:
 * - Never emails unsubscribed users
 * - Automatically marks & skips anyone who already completed a booking
 * - Deduplicates per email + campaign_key across retries/duplicate leads
 * - Only processes recent booking_started leads (<= 14 days old) with non-past dates
 */
export async function runMarketingDripCycle(params: {
  settings: SiteSettings;
  dryRun?: boolean;
  maxEmailsPerRun?: number;
}): Promise<DripCycleSummary> {
  const { settings, dryRun = false, maxEmailsPerRun = 35 } = params;
  const summary: DripCycleSummary = {
    dryRun,
    convertedMarked: 0,
    travelDripSent: 0,
    recoveryDripSent: 0,
    skipped: 0,
    failed: 0,
    preview: [],
  };

  const todayStr = getIstanbulTodayStr();
  const fourteenDaysAgoIso = new Date(
    Date.now() - 14 * 24 * 60 * 60 * 1000,
  ).toISOString();

  // 1. Load active unconverted, non-unsubscribed leads
  const { data: rawLeads, error: leadsError } = await supabaseAdmin
    .from("leads")
    .select(
      "id, first_name, last_name, email, phone, lead_source, locale, travel_date, marketing_consent, unsubscribed_at, drip_stage, last_drip_sent_at, converted_booking_id, raw_data, created_at",
    )
    .is("unsubscribed_at", null)
    .is("converted_booking_id", null)
    .not("email", "is", null)
    .neq("email", "")
    .order("created_at", { ascending: false })
    .limit(500);

  if (leadsError || !rawLeads || rawLeads.length === 0) {
    return summary;
  }

  const leads = rawLeads as LeadDripRow[];

  // 2. Collect unique normalized emails to check against:
  //    a) confirmed/completed bookings (auto-stop converted leads)
  //    b) unsubscribed emails across any older lead row (global email suppression)
  //    c) previously sent marketing_email_logs (idempotency & deduplication)
  const uniqueEmails = Array.from(
    new Set(
      leads
        .map((l) => l.email?.trim().toLowerCase())
        .filter((e): e is string => Boolean(e)),
    ),
  );

  const [
    { data: confirmedBookings },
    { data: suppressedRows },
    { data: sentLogs },
    activePromo,
  ] = await Promise.all([
    supabaseAdmin
      .from("bookings")
      .select("id, user_email")
      .in("status", ["confirmed", "completed"])
      .not("user_email", "is", null),
    supabaseAdmin
      .from("leads")
      .select("email")
      .not("unsubscribed_at", "is", null),
    supabaseAdmin
      .from("marketing_email_logs")
      .select("lead_id, email, campaign_key, status")
      .in("status", ["sent"]),
    getFirstActivePromo(),
  ]);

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

  const unsubscribedEmails = new Set<string>(
    ((suppressedRows as Array<{ email: string | null }> | null) || [])
      .map((r) => r.email?.trim().toLowerCase())
      .filter((e): e is string => Boolean(e)),
  );

  const sentEmailCampaigns = new Set<string>();
  const sentLeadCampaigns = new Set<string>();
  for (const log of (sentLogs as Array<{
    lead_id: string | null;
    email: string;
    campaign_key: string;
  }> | null) || []) {
    const norm = log.email?.trim().toLowerCase();
    if (norm) sentEmailCampaigns.add(`${norm}::${log.campaign_key}`);
    if (log.lead_id)
      sentLeadCampaigns.add(`${log.lead_id}::${log.campaign_key}`);
  }

  // Filter leads that belong to our candidate set and auto-mark conversions
  const emailSet = new Set(uniqueEmails);
  const convertedLeadUpdates: Array<{ id: string; bookingId: string }> = [];

  for (const lead of leads) {
    const emailNorm = lead.email?.trim().toLowerCase() || "";
    if (!emailNorm || !emailSet.has(emailNorm)) continue;

    const matchedBookingId = confirmedByEmail.get(emailNorm);
    if (matchedBookingId) {
      convertedLeadUpdates.push({ id: lead.id, bookingId: matchedBookingId });
    }
  }

  if (!dryRun && convertedLeadUpdates.length > 0) {
    for (const item of convertedLeadUpdates) {
      await supabaseAdmin
        .from("leads")
        .update({
          converted_booking_id: item.bookingId,
          updated_at: new Date().toISOString(),
        })
        .eq("id", item.id);
    }
  }
  summary.convertedMarked = convertedLeadUpdates.length;

  let totalSentThisRun = 0;
  const processedEmailThisRun = new Set<string>();

  for (const lead of leads) {
    if (totalSentThisRun >= maxEmailsPerRun) break;

    const emailNorm = lead.email?.trim().toLowerCase() || "";
    if (!emailNorm?.includes("@")) continue;

    // Skip converted, globally unsubscribed, or already emailed in this same run
    if (
      confirmedByEmail.has(emailNorm) ||
      unsubscribedEmails.has(emailNorm) ||
      processedEmailThisRun.has(emailNorm)
    ) {
      summary.skipped++;
      continue;
    }

    // Respect minimum 20h cooldown between any two marketing drip touches to the same lead
    if (lead.last_drip_sent_at) {
      const hoursSinceLast =
        (Date.now() - new Date(lead.last_drip_sent_at).getTime()) /
        (60 * 60 * 1000);
      if (hoursSinceLast < 20) {
        continue;
      }
    }

    const locale =
      lead.locale ||
      (typeof lead.raw_data?.locale === "string" ? lead.raw_data.locale : "en");

    let selectedCampaign: {
      type: "travel_guide" | "booking_recovery";
      key: MarketingCampaignKey;
      nextStage: number;
    } | null = null;

    // ─── SYSTEM 1: Travel-Date Drip (travel_guide / newsletter / resend_audience with explicit consent)
    if (
      settings.marketing_drip_enabled &&
      (lead.lead_source === "travel_guide" ||
        lead.lead_source === "newsletter" ||
        lead.lead_source === "resend_audience") &&
      lead.marketing_consent
    ) {
      if (lead.travel_date) {
        const daysUntil = diffDaysFromToday(lead.travel_date, todayStr);
        if (daysUntil >= 4 && daysUntil <= 14) {
          if (
            !sentEmailCampaigns.has(`${emailNorm}::travel_14d`) &&
            !sentLeadCampaigns.has(`${lead.id}::travel_14d`)
          ) {
            selectedCampaign = {
              type: "travel_guide",
              key: "travel_14d",
              nextStage: Math.max(lead.drip_stage, 2),
            };
          }
        } else if (daysUntil >= 0 && daysUntil <= 3) {
          if (
            !sentEmailCampaigns.has(`${emailNorm}::travel_3d`) &&
            !sentLeadCampaigns.has(`${lead.id}::travel_3d`)
          ) {
            selectedCampaign = {
              type: "travel_guide",
              key: "travel_3d",
              nextStage: Math.max(lead.drip_stage, 3),
            };
          }
        }
      } else if (
        lead.lead_source === "travel_guide" ||
        lead.lead_source === "newsletter"
      ) {
        // 3-day friendly follow-up for new subscribers who haven't entered a travel date yet
        // (capped to leads created within the last 30 days to avoid unexpectedly emailing old dormant contacts)
        const ageHours =
          (Date.now() - new Date(lead.created_at).getTime()) / (60 * 60 * 1000);
        if (
          ageHours >= 72 &&
          ageHours <= 30 * 24 &&
          !sentEmailCampaigns.has(`${emailNorm}::travel_nodate_3d`) &&
          !sentLeadCampaigns.has(`${lead.id}::travel_nodate_3d`)
        ) {
          selectedCampaign = {
            type: "travel_guide",
            key: "travel_nodate_3d",
            nextStage: Math.max(lead.drip_stage, 2),
          };
        }
      }
    }

    // ─── SYSTEM 2: 3-Step Booking-Started Recovery Drip (1h -> 24h -> 72h, only leads <= 14 days old)
    if (
      !selectedCampaign &&
      settings.booking_recovery_drip_enabled &&
      lead.lead_source === "booking_started" &&
      lead.created_at >= fourteenDaysAgoIso
    ) {
      // Skip if the requested shoot date already passed
      if (lead.travel_date && lead.travel_date < todayStr) {
        summary.skipped++;
        continue;
      }

      const ageHours =
        (Date.now() - new Date(lead.created_at).getTime()) / (60 * 60 * 1000);

      if (
        ageHours >= 1 &&
        ageHours < 24 &&
        !sentEmailCampaigns.has(`${emailNorm}::recovery_1h`) &&
        !sentLeadCampaigns.has(`${lead.id}::recovery_1h`)
      ) {
        selectedCampaign = {
          type: "booking_recovery",
          key: "recovery_1h",
          nextStage: 1,
        };
      } else if (
        ageHours >= 24 &&
        ageHours < 72 &&
        !sentEmailCampaigns.has(`${emailNorm}::recovery_24h`) &&
        !sentLeadCampaigns.has(`${lead.id}::recovery_24h`)
      ) {
        selectedCampaign = {
          type: "booking_recovery",
          key: "recovery_24h",
          nextStage: 2,
        };
      } else if (
        ageHours >= 72 &&
        !sentEmailCampaigns.has(`${emailNorm}::recovery_72h`) &&
        !sentLeadCampaigns.has(`${lead.id}::recovery_72h`)
      ) {
        selectedCampaign = {
          type: "booking_recovery",
          key: "recovery_72h",
          nextStage: 3,
        };
      }
    }

    if (!selectedCampaign) continue;

    processedEmailThisRun.add(emailNorm);

    if (dryRun) {
      summary.preview.push({
        leadId: lead.id,
        email: emailNorm,
        campaignType: selectedCampaign.type,
        campaignKey: selectedCampaign.key,
        locale,
        travelDate: lead.travel_date,
      });
      totalSentThisRun++;
      continue;
    }

    const packageName =
      typeof lead.raw_data?.packageName === "string"
        ? lead.raw_data.packageName
        : null;

    const includePromo =
      selectedCampaign.key === "travel_14d" ||
      selectedCampaign.key === "travel_3d" ||
      selectedCampaign.key === "recovery_72h";

    try {
      const { emailId, subject } = await sendMarketingDripEmail({
        email: emailNorm,
        firstName: lead.first_name,
        locale,
        campaignKey: selectedCampaign.key,
        settings,
        packageName,
        targetDate: lead.travel_date,
        promoCode: includePromo ? activePromo?.code || null : null,
        promoPercentage: includePromo ? activePromo?.percentage || null : null,
      });

      const nowIso = new Date().toISOString();

      await Promise.all([
        supabaseAdmin.from("marketing_email_logs").upsert(
          [
            {
              lead_id: lead.id,
              email: emailNorm,
              campaign_type: selectedCampaign.type,
              campaign_key: selectedCampaign.key,
              locale,
              subject,
              resend_email_id: emailId,
              status: "sent",
              sent_at: nowIso,
            },
          ],
          { onConflict: "lead_id,campaign_key" },
        ),
        supabaseAdmin
          .from("leads")
          .update({
            drip_stage: selectedCampaign.nextStage,
            last_drip_sent_at: nowIso,
            updated_at: nowIso,
          })
          .eq("id", lead.id),
      ]);

      sentEmailCampaigns.add(`${emailNorm}::${selectedCampaign.key}`);
      sentLeadCampaigns.add(`${lead.id}::${selectedCampaign.key}`);
      totalSentThisRun++;

      if (selectedCampaign.type === "travel_guide") {
        summary.travelDripSent++;
      } else {
        summary.recoveryDripSent++;
      }
    } catch (err) {
      summary.failed++;
      const message =
        err instanceof Error ? err.message : "Failed to dispatch drip email";
      console.error(
        `Marketing drip send failed for ${lead.id} (${selectedCampaign.key}):`,
        message,
      );

      await supabaseAdmin.from("marketing_email_logs").upsert(
        [
          {
            lead_id: lead.id,
            email: emailNorm,
            campaign_type: selectedCampaign.type,
            campaign_key: selectedCampaign.key,
            locale,
            subject: selectedCampaign.key,
            status: "failed",
            error_message: message.slice(0, 500),
            sent_at: new Date().toISOString(),
          },
        ],
        { onConflict: "lead_id,campaign_key" },
      );
    }
  }

  return summary;
}
