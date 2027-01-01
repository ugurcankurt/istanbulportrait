import { AlertCircle, ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import NextLink from "next/link";
import { setRequestLocale } from "next-intl/server";
import { ReviewSubmissionForm } from "@/components/review-submission-form";
import { Card, CardContent } from "@/components/ui/card";
import { getServerUser } from "@/lib/auth-server";
import { verifyReviewToken } from "@/lib/booking-token";
import { formatReviewerDisplayName } from "@/lib/package-reviews-service";
import {
  GOOGLE_BUSINESS_REVIEW_URL,
  toStorageProxyPath,
} from "@/lib/seo-utils";
import { supabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Share Your Verified Review",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default async function PackageReviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; bookingId: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const [{ locale, bookingId }, resolvedSearch] = await Promise.all([
    params,
    searchParams,
  ]);
  setRequestLocale(locale);

  const token =
    typeof resolvedSearch.token === "string" ? resolvedSearch.token : undefined;

  const { data: booking } = await supabaseAdmin
    .from("bookings")
    .select(
      "id, package_id, user_id, user_name, user_email, booking_date, status",
    )
    .eq("id", bookingId)
    .maybeSingle();

  let authorized = false;
  if (booking) {
    if (token && verifyReviewToken(bookingId, token)) {
      authorized = true;
    } else {
      const user = await getServerUser();
      if (user) {
        authorized = Boolean(
          (booking.user_id && booking.user_id === user.id) ||
            (user.email &&
              booking.user_email &&
              user.email.toLowerCase() === booking.user_email.toLowerCase()),
        );
      }
    }
  }

  if (!booking || !authorized) {
    return (
      <div className="container mx-auto px-4 sm:px-6 py-16 sm:py-24 max-w-xl">
        <Card className="rounded-2xl border-border/70">
          <CardContent className="p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-destructive/10 text-destructive flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-serif font-normal text-foreground">
              Review Link Unavailable
            </h1>
            <p className="text-sm text-muted-foreground leading-relaxed">
              This verified review link is invalid or expired. Please use the
              link sent to your email or sign in to your customer portal.
            </p>
            <div className="pt-2">
              <NextLink
                href={`/${locale}/account/login`}
                className="inline-flex items-center gap-2 rounded-full bg-primary text-primary-foreground px-6 h-10 text-sm font-medium"
              >
                <ArrowLeft className="w-4 h-4" />
                Customer Portal
              </NextLink>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (booking.status !== "completed") {
    return (
      <div className="container mx-auto px-4 sm:px-6 py-16 sm:py-24 max-w-xl">
        <Card className="rounded-2xl border-border/70">
          <CardContent className="p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-serif font-normal text-foreground">
              Session Not Completed Yet
            </h1>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Verified package reviews open right after your Istanbul photoshoot
              is completed. We look forward to shooting with you!
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const [{ data: pkg }, { data: existingReview }] = await Promise.all([
    supabaseAdmin
      .from("packages")
      .select("slug, title, cover_image")
      .or(`slug.eq.${booking.package_id},id.eq.${booking.package_id}`)
      .maybeSingle(),
    supabaseAdmin
      .from("package_reviews")
      .select("rating, comment")
      .eq("booking_id", booking.id)
      .maybeSingle(),
  ]);

  const packageTitle =
    pkg?.title?.[locale] ||
    pkg?.title?.en ||
    booking.package_id.replace(/-/g, " ");
  const coverImage = pkg?.cover_image
    ? toStorageProxyPath(pkg.cover_image)
    : null;

  return (
    <div className="container mx-auto px-4 sm:px-6 py-12 sm:py-16 min-h-[75dvh]">
      <ReviewSubmissionForm
        bookingId={booking.id}
        token={token}
        locale={locale}
        packageTitle={packageTitle}
        packageCoverImage={coverImage}
        shootDate={booking.booking_date}
        defaultDisplayName={formatReviewerDisplayName(booking.user_name)}
        googleReviewUrl={GOOGLE_BUSINESS_REVIEW_URL}
        existingReview={
          existingReview
            ? {
                rating: Number(existingReview.rating),
                comment: String(existingReview.comment || ""),
              }
            : null
        }
      />
    </div>
  );
}
