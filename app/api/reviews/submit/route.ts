import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getServerUser } from "@/lib/auth-server";
import { verifyReviewToken } from "@/lib/booking-token";
import { revalidatePackageReviewPages } from "@/lib/package-reviews-service";
import { checkRateLimit, getClientIP } from "@/lib/rate-limit";
import { GOOGLE_BUSINESS_REVIEW_URL } from "@/lib/seo-utils";
import { supabaseAdmin } from "@/lib/supabase";

const submitReviewSchema = z.object({
  bookingId: z.string().trim().min(1, "Booking ID is required").max(120),
  token: z.string().trim().max(200).optional(),
  customerName: z
    .string()
    .trim()
    .min(2, "Display name must be at least 2 characters")
    .max(80, "Display name is too long"),
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(120).optional().default(""),
  comment: z
    .string()
    .trim()
    .min(10, "Please write at least 10 characters about your photoshoot")
    .max(2000, "Review is too long (max 2000 characters)"),
  locale: z.enum(["en", "ru", "es", "fr", "de", "ro"]).optional().default("en"),
});

const googleShareSchema = z.object({
  bookingId: z.string().trim().min(1).max(120),
  token: z.string().trim().max(200).optional(),
});

async function authorizeBookingReviewer(
  bookingId: string,
  token?: string,
): Promise<{
  authorized: boolean;
  booking?: {
    id: string;
    package_id: string;
    user_id: string | null;
    user_name: string;
    user_email: string;
    country_code: string | null;
    booking_date: string;
    status: string;
  };
}> {
  const { data: booking, error } = await supabaseAdmin
    .from("bookings")
    .select(
      "id, package_id, user_id, user_name, user_email, country_code, booking_date, status",
    )
    .eq("id", bookingId)
    .maybeSingle();

  if (error || !booking) {
    return { authorized: false };
  }

  if (token && verifyReviewToken(bookingId, token)) {
    return { authorized: true, booking };
  }

  const user = await getServerUser();
  if (user) {
    const isOwner =
      (booking.user_id && booking.user_id === user.id) ||
      (user.email &&
        booking.user_email &&
        user.email.toLowerCase() === booking.user_email.toLowerCase());
    if (isOwner) {
      return { authorized: true, booking };
    }
  }

  return { authorized: false };
}

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIP(request);
    const rate = await checkRateLimit(`review_submit:${ip}`, {
      windowMs: 60 * 60 * 1000,
      maxRequests: 10,
    });
    if (!rate.success) {
      return NextResponse.json(
        { error: "Too many review requests. Please try again later." },
        { status: 429 },
      );
    }

    const rawBody = await request.json();
    const parsed = submitReviewSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Invalid review submission",
        },
        { status: 400 },
      );
    }

    const { bookingId, token, customerName, rating, title, comment, locale } =
      parsed.data;

    const auth = await authorizeBookingReviewer(bookingId, token);
    if (!auth.authorized || !auth.booking) {
      return NextResponse.json(
        {
          error:
            "This review link is invalid or expired. Please sign in to your account or use the link from your email.",
        },
        { status: 403 },
      );
    }

    if (auth.booking.status !== "completed") {
      return NextResponse.json(
        {
          error:
            "Reviews can only be submitted after your photoshoot booking is completed.",
        },
        { status: 400 },
      );
    }

    // Resolve canonical package slug in case booking.package_id holds a UUID or legacy slug
    let packageSlug = auth.booking.package_id;
    const { data: pkgRow } = await supabaseAdmin
      .from("packages")
      .select("slug")
      .or(`slug.eq.${auth.booking.package_id},id.eq.${auth.booking.package_id}`)
      .maybeSingle();
    if (pkgRow?.slug) {
      packageSlug = pkgRow.slug;
    }

    // Prevent duplicate reviews per booking
    const { data: existing } = await supabaseAdmin
      .from("package_reviews")
      .select("id")
      .eq("booking_id", bookingId)
      .maybeSingle();

    if (existing) {
      return NextResponse.json(
        {
          error:
            "A verified review has already been submitted for this booking.",
        },
        { status: 409 },
      );
    }

    const { data: inserted, error: insertError } = await supabaseAdmin
      .from("package_reviews")
      .insert({
        booking_id: bookingId,
        package_slug: packageSlug,
        customer_name: customerName,
        customer_email: auth.booking.user_email,
        customer_country: auth.booking.country_code || null,
        rating,
        title: title || null,
        comment,
        locale,
        status: "published",
        is_verified: true,
        shoot_date: auth.booking.booking_date || null,
      })
      .select("id, package_slug")
      .single();

    if (insertError) {
      console.error("Error inserting verified package review:", insertError);
      return NextResponse.json(
        { error: "Failed to save your review. Please try again." },
        { status: 500 },
      );
    }

    // Revalidate package pages across all 6 locales + alert search engines via IndexNow
    revalidatePackageReviewPages(packageSlug).catch((err) => {
      console.error("Background package review revalidation error:", err);
    });

    return NextResponse.json({
      success: true,
      reviewId: inserted.id,
      packageSlug: inserted.package_slug,
      googleReviewUrl: GOOGLE_BUSINESS_REVIEW_URL,
    });
  } catch (err) {
    console.error("Review submission route error:", err);
    return NextResponse.json(
      { error: "Unexpected error submitting review." },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const rawBody = await request.json();
    const parsed = googleShareSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const auth = await authorizeBookingReviewer(
      parsed.data.bookingId,
      parsed.data.token,
    );
    if (!auth.authorized) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    await supabaseAdmin
      .from("package_reviews")
      .update({ shared_to_google: true })
      .eq("booking_id", parsed.data.bookingId);

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Failed to record share" },
      { status: 500 },
    );
  }
}
