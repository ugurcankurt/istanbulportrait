import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createServerAdminClient,
  getAdminErrorStatus,
  requireServerAdmin,
} from "@/lib/auth-server";
import { signReviewToken } from "@/lib/booking-token";
import { revalidatePackageReviewPages } from "@/lib/package-reviews-service";
import { sendPackageReviewInviteEmail } from "@/lib/resend";
import { getBaseUrl } from "@/lib/seo-utils";
import { settingsService } from "@/lib/settings-service";

const updateStatusSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["pending", "published", "hidden"]),
});

const sendInviteSchema = z.object({
  bookingIds: z.array(z.string().min(1)).min(1).max(25),
});

export async function GET() {
  try {
    await requireServerAdmin();
    const supabase = await createServerAdminClient();
    const settings = await settingsService.getSettings();
    const baseUrl = getBaseUrl(settings.app_base_url);

    const [
      { data: reviews, error: reviewsError },
      { data: completedBookings, error: bookingsError },
      { data: packages },
    ] = await Promise.all([
      supabase
        .from("package_reviews")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200),
      supabase
        .from("bookings")
        .select(
          "id, package_id, user_name, user_email, user_phone, booking_date, locale, review_invite_sent_at",
        )
        .eq("status", "completed")
        .order("booking_date", { ascending: false })
        .limit(150),
      supabase.from("packages").select("id, slug, title"),
    ]);

    if (reviewsError) throw reviewsError;
    if (bookingsError) throw bookingsError;

    const packageTitleMap = new Map<string, string>();
    for (const pkg of (packages as Array<{
      id: string;
      slug: string;
      title?: Record<string, string>;
    }> | null) || []) {
      const titleEn = pkg.title?.en || pkg.slug;
      packageTitleMap.set(pkg.slug, titleEn);
      packageTitleMap.set(pkg.id, titleEn);
    }

    const reviewedBookingIds = new Set(
      (reviews || []).map((r: { booking_id: string }) => r.booking_id),
    );

    const eligibleBookings = (completedBookings || [])
      .filter((b: { id: string }) => !reviewedBookingIds.has(b.id))
      .map(
        (b: {
          id: string;
          package_id: string;
          user_name: string;
          user_email: string;
          user_phone: string;
          booking_date: string;
          locale: string | null;
          review_invite_sent_at: string | null;
        }) => {
          const loc = b.locale || "en";
          const token = signReviewToken(b.id);
          return {
            ...b,
            package_title:
              packageTitleMap.get(b.package_id) ||
              b.package_id.replace(/-/g, " "),
            review_url: `${baseUrl}/${loc}/review/${encodeURIComponent(b.id)}?token=${encodeURIComponent(token)}`,
          };
        },
      );

    const enrichedReviews = (reviews || []).map(
      (r: Record<string, unknown>) => ({
        ...r,
        package_title:
          packageTitleMap.get(String(r.package_slug || "")) ||
          String(r.package_slug || "").replace(/-/g, " "),
      }),
    );

    return NextResponse.json({
      success: true,
      reviews: enrichedReviews,
      eligibleBookings,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to load reviews",
      },
      { status: getAdminErrorStatus(error) },
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    await requireServerAdmin();
    const raw = await request.json();
    const parsed = updateStatusSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid payload" },
        { status: 400 },
      );
    }

    const supabase = await createServerAdminClient();
    const { data: updated, error } = await supabase
      .from("package_reviews")
      .update({ status: parsed.data.status })
      .eq("id", parsed.data.id)
      .select("id, package_slug, status")
      .single();

    if (error || !updated) {
      return NextResponse.json(
        { error: error?.message || "Review not found" },
        { status: 404 },
      );
    }

    await revalidatePackageReviewPages(updated.package_slug);

    return NextResponse.json({ success: true, review: updated });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to update review",
      },
      { status: getAdminErrorStatus(error) },
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await requireServerAdmin();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json(
        { error: "Review ID required" },
        { status: 400 },
      );
    }

    const supabase = await createServerAdminClient();
    const { data: deleted, error } = await supabase
      .from("package_reviews")
      .delete()
      .eq("id", id)
      .select("package_slug")
      .single();

    if (error || !deleted) {
      return NextResponse.json(
        { error: error?.message || "Review not found" },
        { status: 404 },
      );
    }

    await revalidatePackageReviewPages(deleted.package_slug);

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to delete review",
      },
      { status: getAdminErrorStatus(error) },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireServerAdmin();
    const raw = await request.json();
    const parsed = sendInviteSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid bookingIds" },
        { status: 400 },
      );
    }

    const supabase = await createServerAdminClient();
    const [settings, { data: bookings }, { data: packages }] =
      await Promise.all([
        settingsService.getSettings(),
        supabase
          .from("bookings")
          .select(
            "id, package_id, user_name, user_email, booking_date, locale, status",
          )
          .in("id", parsed.data.bookingIds)
          .eq("status", "completed"),
        supabase.from("packages").select("id, slug, title"),
      ]);

    const pkgMap = new Map<string, Record<string, string>>();
    for (const pkg of (packages as Array<{
      id: string;
      slug: string;
      title?: Record<string, string>;
    }> | null) || []) {
      if (pkg.title) {
        pkgMap.set(pkg.slug, pkg.title);
        pkgMap.set(pkg.id, pkg.title);
      }
    }

    let sentCount = 0;
    let failedCount = 0;
    const errors: string[] = [];

    for (const booking of bookings || []) {
      if (!booking.user_email?.includes("@")) {
        failedCount++;
        errors.push(`${booking.user_name}: missing valid email`);
        continue;
      }

      const loc = booking.locale || "en";
      const titles = pkgMap.get(booking.package_id);
      const packageTitle =
        titles?.[loc] || titles?.en || booking.package_id.replace(/-/g, " ");

      try {
        await sendPackageReviewInviteEmail({
          booking,
          packageTitle,
          settings,
        });

        await supabase
          .from("bookings")
          .update({ review_invite_sent_at: new Date().toISOString() })
          .eq("id", booking.id);

        sentCount++;
      } catch (err) {
        failedCount++;
        errors.push(
          `${booking.user_email}: ${err instanceof Error ? err.message : "send failed"}`,
        );
      }
    }

    return NextResponse.json({
      success: true,
      sentCount,
      failedCount,
      errors,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to send invites",
      },
      { status: getAdminErrorStatus(error) },
    );
  }
}
