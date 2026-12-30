import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  createServerAdminClient,
  getAdminErrorStatus,
  requireServerAdmin,
} from "@/lib/auth-server";
import { logError, sanitizeErrorForProduction } from "@/lib/errors";

export async function GET(request: NextRequest) {
  try {
    await requireServerAdmin();

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim() || "";
    const status = searchParams.get("status") || "all";
    const limit = Math.min(
      100,
      Math.max(1, parseInt(searchParams.get("limit") || "30", 10)),
    );

    const supabase = await createServerAdminClient();

    let query = supabase
      .from("whatsapp_sessions")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(limit);

    if (status === "unconverted") {
      query = query.is("converted_booking_id", null);
    } else if (status === "converted") {
      query = query.not("converted_booking_id", "is", null);
    }

    if (search) {
      const safe = search.replace(/[%_,()]/g, "");
      if (safe) {
        query = query.or(
          `ref_code.ilike.%${safe}%,package_id.ilike.%${safe}%,utm_source.ilike.%${safe}%,utm_campaign.ilike.%${safe}%`,
        );
      }
    }

    const { data: sessions, error } = await query;

    if (error) {
      throw error;
    }

    const list = sessions || [];
    const summary = {
      total: list.length,
      unconverted: list.filter((s) => !s.converted_booking_id).length,
      converted: list.filter((s) => Boolean(s.converted_booking_id)).length,
      withGoogleClick: list.filter((s) =>
        Boolean(s.gclid || s.gbraid || s.wbraid),
      ).length,
      withMetaClick: list.filter((s) => Boolean(s.fbc || s.fbp)).length,
    };

    return NextResponse.json({
      success: true,
      sessions: list,
      summary,
    });
  } catch (error) {
    logError(error, {
      endpoint: "admin/whatsapp-sessions",
      action: "list_sessions",
    });

    return NextResponse.json(
      { error: sanitizeErrorForProduction(error) },
      { status: getAdminErrorStatus(error) },
    );
  }
}
