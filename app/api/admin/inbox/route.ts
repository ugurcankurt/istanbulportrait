import { type NextRequest, NextResponse } from "next/server";
import { isServerAdmin } from "@/lib/auth-server";
import { sanitizeErrorForProduction } from "@/lib/errors";
import { createServerSupabaseAdminClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  try {
    if (!(await isServerAdmin())) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") || "all";
    const search = (searchParams.get("search") || "").trim();
    const limit = Math.min(
      100,
      Math.max(1, parseInt(searchParams.get("limit") || "50", 10)),
    );

    const supabase = await createServerSupabaseAdminClient();

    let query = supabase
      .from("inbound_emails")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .limit(limit);

    if (status && status !== "all") {
      query = query.eq("status", status);
    }

    if (search) {
      const safe = search.replace(/[%_,]/g, "");
      query = query.or(
        `from_email.ilike.%${safe}%,from_name.ilike.%${safe}%,subject.ilike.%${safe}%,ai_summary.ilike.%${safe}%`,
      );
    }

    const [{ data: emails, error, count }, { data: allStatuses }] =
      await Promise.all([
        query,
        supabase.from("inbound_emails").select("status"),
      ]);

    if (error) {
      // Surface clean message if migration has not been executed yet
      if (error.code === "42P01") {
        return NextResponse.json({
          emails: [],
          total: 0,
          migrationRequired: true,
          stats: { total: 0, replied: 0, pending: 0, skipped: 0, failed: 0 },
        });
      }
      return NextResponse.json(
        { error: sanitizeErrorForProduction(error) },
        { status: 500 },
      );
    }

    const statusRows = (allStatuses || []) as Array<{ status: string }>;
    const stats = {
      total: statusRows.length,
      replied: statusRows.filter((r) => r.status === "replied").length,
      pending: statusRows.filter(
        (r) => r.status === "draft" || r.status === "needs_human",
      ).length,
      skipped: statusRows.filter((r) => r.status === "skipped").length,
      failed: statusRows.filter((r) => r.status === "failed").length,
    };

    return NextResponse.json({
      emails: emails || [],
      total: count || 0,
      migrationRequired: false,
      stats,
    });
  } catch (error) {
    console.error("GET /api/admin/inbox error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}
