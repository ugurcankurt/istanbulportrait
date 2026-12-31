import { NextResponse } from "next/server";
import { Resend } from "resend";
import { z } from "zod";
import { sendMarketingDripEmail } from "@/lib/marketing-emails";
import { promoService } from "@/lib/promo-service";
import {
  checkRateLimit,
  createRateLimitError,
  getClientIP,
} from "@/lib/rate-limit";
import { settingsService } from "@/lib/settings-service";
import { supabaseAdmin } from "@/lib/supabase";

const subscribeSchema = z.object({
  firstName: z.string().trim().max(100).optional().default(""),
  lastName: z.string().trim().max(100).optional().default(""),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Please provide a valid email address.")
    .max(254),
  locale: z.string().max(10).default("en"),
  travelDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid travel date format")
    .optional()
    .or(z.literal("")),
  leadSource: z
    .enum(["travel_guide", "newsletter"])
    .optional()
    .default("newsletter"),
  marketingConsent: z.boolean().optional().default(true),
  contextSlug: z.string().trim().max(160).optional(),
});

export async function POST(req: Request) {
  try {
    // 1. Rate limiting
    const ip = getClientIP(req);
    const { success: isAllowed, resetTime } = await checkRateLimit(
      `subscribe_${ip}`,
      {
        maxRequests: 5,
        windowMs: 15 * 60 * 1000,
      },
    );

    if (!isAllowed) {
      return createRateLimitError(resetTime);
    }

    // 2. Parse & validate request body
    const body = await req.json();
    const result = subscribeSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { error: result.error.issues[0]?.message || "Invalid input" },
        { status: 400 },
      );
    }

    const {
      firstName,
      lastName,
      email,
      locale,
      travelDate,
      leadSource,
      marketingConsent,
      contextSlug,
    } = result.data;

    if (!marketingConsent) {
      return NextResponse.json(
        { error: "Marketing email consent is required to receive the guide." },
        { status: 400 },
      );
    }

    const settings = await settingsService.getSettings();
    const apiKey =
      settings.resend_api_key ||
      process.env.RESEND_API_KEY ||
      "demo-resend-key";
    if (!apiKey || apiKey === "demo-resend-key") {
      throw new Error(
        "Resend API key is missing or invalid. Check your settings.",
      );
    }

    const resend = new Resend(apiKey);
    const nowIso = new Date().toISOString();
    const normalizedTravelDate = travelDate || null;

    // 3. Add/update contact in Resend Audience if configured
    if (settings.resend_audience_id) {
      try {
        await resend.contacts.create({
          email,
          firstName,
          lastName,
          unsubscribed: false,
          audienceId: settings.resend_audience_id,
        });
      } catch (contactError) {
        console.warn("Resend contact creation warning:", contactError);
      }
    }

    // 4. Upsert/save into public.leads with explicit GDPR/KVKK consent & travel_date
    let leadId: string | null = null;
    let alreadyWelcomed = false;
    try {
      const { data: existingLead } = await supabaseAdmin
        .from("leads")
        .select("id, first_name, last_name, drip_stage, last_drip_sent_at")
        .ilike("email", email)
        .in("lead_source", ["travel_guide", "newsletter", "resend_audience"])
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (existingLead?.id) {
        const { data: existingWelcome } = await supabaseAdmin
          .from("marketing_email_logs")
          .select("id")
          .ilike("email", email)
          .eq("campaign_key", "travel_welcome")
          .eq("status", "sent")
          .limit(1)
          .maybeSingle();
        alreadyWelcomed = Boolean(existingWelcome?.id);
      }

      const isDateUpdateOnly = Boolean(
        existingLead?.id && alreadyWelcomed && normalizedTravelDate,
      );

      const leadPayload = {
        first_name: firstName || existingLead?.first_name || "",
        last_name: lastName || existingLead?.last_name || "",
        email,
        lead_source: normalizedTravelDate ? "travel_guide" : leadSource,
        locale: locale || "en",
        travel_date: normalizedTravelDate,
        marketing_consent: true,
        consent_at: nowIso,
        unsubscribed_at: null,
        drip_stage: isDateUpdateOnly ? existingLead?.drip_stage || 1 : 1,
        last_drip_sent_at: isDateUpdateOnly
          ? existingLead?.last_drip_sent_at || null
          : nowIso,
        raw_data: {
          locale,
          travelDate: normalizedTravelDate,
          contextSlug: contextSlug || null,
          consentIp: ip,
        },
        updated_at: nowIso,
      };

      if (existingLead?.id) {
        leadId = existingLead.id;
        await supabaseAdmin
          .from("leads")
          .update(leadPayload)
          .eq("id", existingLead.id);
      } else {
        const { data: insertedLead } = await supabaseAdmin
          .from("leads")
          .insert([leadPayload])
          .select("id")
          .single();
        leadId = insertedLead?.id || null;
      }

      if (isDateUpdateOnly) {
        return NextResponse.json({
          success: true,
          dateUpdated: true,
          message:
            "Your Istanbul travel date has been saved! We will send you tailored sunrise tips before your trip.",
        });
      }
    } catch (e) {
      console.error("Failed to save subscriber to leads table:", e);
    }

    // 5. Pick the first active promo code (optional — guide still sends even if no promo is active)
    let selectedPromo: { code: string; discount_percentage: number } | null =
      null;
    try {
      const allPromos = await promoService.getAllPromoCodes();
      const now = Date.now();
      for (const promo of allPromos) {
        if (!promo.is_active) continue;
        if (promo.max_uses !== null && promo.current_uses >= promo.max_uses)
          continue;
        if (promo.start_date && now < new Date(promo.start_date).getTime())
          continue;
        if (promo.end_date && now > new Date(promo.end_date).getTime())
          continue;
        selectedPromo = promo;
        break;
      }
    } catch (promoErr) {
      console.warn("Could not fetch active promo code:", promoErr);
    }

    // 6. Dispatch Branded Travel Guide + Promo Welcome Email with RFC 8058 Unsubscribe header
    const { emailId, subject } = await sendMarketingDripEmail({
      email,
      firstName,
      locale,
      campaignKey: "travel_welcome",
      settings,
      targetDate: normalizedTravelDate,
      promoCode: selectedPromo?.code || null,
      promoPercentage: selectedPromo?.discount_percentage || null,
    });

    if (leadId) {
      await supabaseAdmin.from("marketing_email_logs").upsert(
        [
          {
            lead_id: leadId,
            email,
            campaign_type: "travel_guide",
            campaign_key: "travel_welcome",
            locale: locale || "en",
            subject,
            resend_email_id: emailId,
            status: "sent",
            sent_at: nowIso,
          },
        ],
        { onConflict: "lead_id,campaign_key" },
      );
    }

    return NextResponse.json({
      success: true,
      hasPromo: Boolean(selectedPromo),
      message: "Successfully subscribed and welcome guide dispatched.",
    });
  } catch (error) {
    console.error("Newsletter Subscription Error:", error);
    return NextResponse.json(
      {
        error:
          "An unexpected error occurred while subscribing. Please try again later.",
      },
      { status: 500 },
    );
  }
}
