import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isServerAdmin } from "@/lib/auth-server";
import { runMarketingDripCycle } from "@/lib/marketing-drip";
import { syncResendContactsWithLeads } from "@/lib/resend-audience-sync";
import { settingsService } from "@/lib/settings-service";
import { createServerSupabaseAdminClient } from "@/lib/supabase/server";

const runActionSchema = z.object({
  action: z.enum(["dry_run", "run_now", "sync_resend"]),
});

export async function GET(request: NextRequest) {
  try {
    if (!(await isServerAdmin())) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const supabase = await createServerSupabaseAdminClient();
    const filter = request.nextUrl.searchParams.get("filter") || "all";
    const search = request.nextUrl.searchParams.get("search")?.trim() || "";

    let leadsQuery = supabase
      .from("leads")
      .select(
        "id, first_name, last_name, email, phone, lead_source, locale, travel_date, marketing_consent, unsubscribed_at, drip_stage, last_drip_sent_at, converted_booking_id, raw_data, created_at",
      )
      .order("created_at", { ascending: false })
      .limit(120);

    if (filter === "travel_guide") {
      leadsQuery = leadsQuery.in("lead_source", ["travel_guide", "newsletter"]);
    } else if (filter === "resend_audience") {
      leadsQuery = leadsQuery.eq("lead_source", "resend_audience");
    } else if (filter === "booking_started") {
      leadsQuery = leadsQuery.eq("lead_source", "booking_started");
    } else if (filter === "converted") {
      leadsQuery = leadsQuery.not("converted_booking_id", "is", null);
    } else if (filter === "unsubscribed") {
      leadsQuery = leadsQuery.not("unsubscribed_at", "is", null);
    }

    if (search) {
      const safe = search.replace(/[%_,"()]/g, "");
      if (safe) {
        leadsQuery = leadsQuery.or(
          `email.ilike.%${safe}%,first_name.ilike.%${safe}%,last_name.ilike.%${safe}%`,
        );
      }
    }

    const [{ data: leads }, { data: allStats }, { data: logs }] =
      await Promise.all([
        leadsQuery,
        supabase
          .from("leads")
          .select(
            "lead_source, travel_date, marketing_consent, unsubscribed_at, converted_booking_id",
          ),
        supabase
          .from("marketing_email_logs")
          .select("*")
          .order("sent_at", { ascending: false })
          .limit(60),
      ]);

    const rows = (allStats || []) as Array<{
      lead_source: string;
      travel_date: string | null;
      marketing_consent: boolean;
      unsubscribed_at: string | null;
      converted_booking_id: string | null;
    }>;

    const stats = {
      totalLeads: rows.length,
      travelGuideLeads: rows.filter(
        (r) =>
          r.lead_source === "travel_guide" ||
          r.lead_source === "newsletter" ||
          r.lead_source === "resend_audience",
      ).length,
      resendAudienceLeads: rows.filter(
        (r) => r.lead_source === "resend_audience",
      ).length,
      recoveryOpenLeads: rows.filter(
        (r) =>
          r.lead_source === "booking_started" &&
          !r.converted_booking_id &&
          !r.unsubscribed_at,
      ).length,
      convertedLeads: rows.filter((r) => Boolean(r.converted_booking_id))
        .length,
      unsubscribedLeads: rows.filter((r) => Boolean(r.unsubscribed_at)).length,
      emailsSent: (logs || []).filter((l) => l.status === "sent").length,
    };

    return NextResponse.json({
      leads: leads || [],
      logs: logs || [],
      stats,
    });
  } catch (error) {
    console.error("GET /api/admin/marketing error:", error);
    return NextResponse.json(
      { error: "Failed to load marketing dashboard" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    if (!(await isServerAdmin())) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rawBody = await request.json();
    const parsed = runActionSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }

    const settings = await settingsService.getSettings();

    if (parsed.data.action === "sync_resend") {
      const syncSummary = await syncResendContactsWithLeads({
        settings,
        pushMissingToResend: true,
        maxPushPerRun: 50,
      });
      return NextResponse.json({ success: true, syncSummary });
    }

    const summary = await runMarketingDripCycle({
      settings,
      dryRun: parsed.data.action === "dry_run",
      maxEmailsPerRun: 35,
    });

    return NextResponse.json({ success: true, summary });
  } catch (error) {
    console.error("POST /api/admin/marketing error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to run drip cycle",
      },
      { status: 500 },
    );
  }
}
