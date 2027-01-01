import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Image as ImageIcon,
  Package,
  Sparkles,
  Star,
} from "lucide-react";
import NextLink from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Link } from "@/i18n/routing";
import { getServerUser } from "@/lib/auth-server";
import { formatCurrency } from "@/lib/currency";
import { createServerSupabaseAdminClient } from "@/lib/supabase/server";

function escapePostgrestValue(val: string): string {
  return val.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

const DATE_LOCALE_MAP: Record<string, string> = {
  en: "en-US",
  ru: "ru-RU",
  es: "es-ES",
  fr: "fr-FR",
  de: "de-DE",
  ro: "ro-RO",
};

const STATUS_BADGE_STYLES: Record<string, string> = {
  confirmed:
    "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20",
  completed: "bg-primary/10 text-primary border-primary/20",
  cancelled: "bg-destructive/10 text-destructive border-destructive/20",
  pending:
    "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20",
};

export default async function CustomerDashboardPage() {
  const [user, locale, t] = await Promise.all([
    getServerUser(),
    getLocale(),
    getTranslations("account.dashboard"),
  ]);
  if (!user) return null;

  const supabase = await createServerSupabaseAdminClient();

  const orFilters = [`user_id.eq."${escapePostgrestValue(user.id)}"`];
  if (user.email) {
    orFilters.push(`user_email.ilike."${escapePostgrestValue(user.email)}"`);
  }

  // Fetch non-draft bookings belonging to this customer alongside package titles and submitted reviews
  const [{ data: bookings }, { data: packages }] = await Promise.all([
    supabase
      .from("bookings")
      .select("*")
      .or(orFilters.join(","))
      .neq("status", "draft")
      .order("booking_date", { ascending: false }),
    supabase.from("packages").select("id, slug, title"),
  ]);

  const bookingIds = (bookings || []).map((b: { id: string }) => b.id);
  const { data: submittedReviews } =
    bookingIds.length > 0
      ? await supabase
          .from("package_reviews")
          .select("booking_id, rating")
          .in("booking_id", bookingIds)
      : { data: [] };

  const reviewByBookingId = new Map<string, number>();
  for (const r of (submittedReviews as Array<{
    booking_id: string;
    rating: number;
  }> | null) || []) {
    reviewByBookingId.set(r.booking_id, Number(r.rating));
  }

  const reviewCtaByLocale: Record<string, { leave: string; reviewed: string }> =
    {
      en: { leave: "Leave a Verified Review", reviewed: "Reviewed" },
      de: { leave: "Bewertung schreiben", reviewed: "Bewertet" },
      fr: { leave: "Laisser un avis vérifié", reviewed: "Avis envoyé" },
      es: { leave: "Dejar reseña verificada", reviewed: "Reseñado" },
      ru: { leave: "Оставить отзыв", reviewed: "Отзыв оставлен" },
      ro: { leave: "Lasă o recenzie", reviewed: "Recenzat" },
    };
  const reviewCta = reviewCtaByLocale[locale] || reviewCtaByLocale.en;

  const packageTitleMap = new Map<string, string>();
  for (const pkg of (packages as Array<{
    id: string;
    slug: string;
    title?: Record<string, string>;
  }> | null) || []) {
    const localized =
      pkg.title?.[locale] ||
      pkg.title?.en ||
      Object.values(pkg.title || {})[0] ||
      pkg.slug.replace(/-/g, " ");
    packageTitleMap.set(pkg.id, localized);
    packageTitleMap.set(pkg.slug, localized);
  }

  const dateLocale = DATE_LOCALE_MAP[locale] || "en-US";

  return (
    <div className="space-y-8">
      <div className="bg-card p-7 sm:p-8 rounded-2xl border border-border/70 shadow-[var(--shadow-sm)]">
        <h1 className="text-3xl sm:text-4xl font-serif font-normal text-foreground tracking-tight">
          {t("title")}
        </h1>
        <p className="text-muted-foreground mt-2.5 text-base sm:text-lg max-w-2xl leading-relaxed">
          {t("description")}
        </p>
      </div>

      {!bookings || bookings.length === 0 ? (
        <Card className="border-dashed bg-muted/20 border-2">
          <CardContent className="flex flex-col items-center justify-center py-20 text-center">
            <div className="bg-primary/10 p-5 rounded-full mb-5">
              <Calendar className="h-10 w-10 text-primary" />
            </div>
            <h2 className="text-xl font-serif font-normal text-foreground mb-2">
              {t("noReservations")}
            </h2>
            <p className="text-muted-foreground max-w-md text-sm">
              {t("noReservationsDesc")}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {/* biome-ignore lint/suspicious/noExplicitAny: Data is dynamic */}
          {bookings.map((booking: any) => {
            const date = new Date(booking.booking_date);
            const status = String(booking.status || "confirmed").toLowerCase();
            const isCancelled = status === "cancelled";
            const packageTitle =
              packageTitleMap.get(booking.package_id) ||
              String(booking.package_id || "").replace(/-/g, " ");

            return (
              <Card
                key={booking.id}
                className="group overflow-hidden flex flex-col rounded-2xl border-border/70 bg-card shadow-[var(--shadow-sm)] hover:shadow-[var(--shadow-md)] hover:border-primary/25 transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 py-0 gap-0"
              >
                <div className="bg-muted/25 p-5 border-b border-border/60">
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <p className="text-xs font-medium text-primary line-clamp-1">
                      {packageTitle}
                    </p>
                    <Badge
                      variant="outline"
                      className={`text-[10px] capitalize shrink-0 ${STATUS_BADGE_STYLES[status] || ""}`}
                    >
                      {status}
                    </Badge>
                  </div>
                  <h2 className="text-xl font-serif font-normal text-foreground tracking-tight tabular-nums">
                    {date.toLocaleDateString(dateLocale, {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </h2>
                </div>

                <CardContent className="p-5 flex-1 space-y-4 tabular-nums">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-secondary/30 p-2.5 rounded-lg flex items-center">
                      <Clock className="w-4 h-4 mr-2 text-primary shrink-0" />
                      <span className="text-sm font-medium">
                        {booking.booking_time}
                      </span>
                    </div>
                    <div className="bg-secondary/30 p-2.5 rounded-lg flex items-center">
                      <Package className="w-4 h-4 mr-2 text-primary shrink-0" />
                      <span className="text-sm font-medium">
                        {booking.people_count || 1} {t("people")}
                      </span>
                    </div>
                  </div>

                  {booking.selected_addon_details &&
                    booking.selected_addon_details.length > 0 && (
                      <div className="space-y-1.5 pt-2 border-t border-border/40">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                          <Sparkles className="w-3.5 h-3.5 text-primary" />
                          <span>{t("extraServices")}</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {booking.selected_addon_details.map(
                            // biome-ignore lint/suspicious/noExplicitAny: Data is dynamic
                            (addon: any, idx: number) => (
                              <Badge
                                key={addon.id || `${addon.name}-${idx}`}
                                variant="secondary"
                                className="text-xs bg-primary/10 text-primary border border-primary/20 font-medium"
                              >
                                +{addon.name}
                                {addon.quantity && addon.quantity > 1
                                  ? ` (x${addon.quantity})`
                                  : ""}
                              </Badge>
                            ),
                          )}
                        </div>
                      </div>
                    )}

                  <div className="pt-1 flex justify-between items-end">
                    <div>
                      <p className="text-xs text-muted-foreground font-medium mb-0.5">
                        {t("totalAmount")}
                      </p>
                      <p className="text-lg font-semibold text-foreground">
                        {formatCurrency(booking.total_amount, "EUR")}
                      </p>
                    </div>
                  </div>
                </CardContent>

                <div className="p-5 pt-0 mt-auto space-y-2">
                  {isCancelled ? (
                    <Button
                      className="w-full rounded-lg h-10 capitalize"
                      variant="outline"
                      disabled
                    >
                      {status}
                    </Button>
                  ) : booking.drive_folder_id ? (
                    <Button
                      className="w-full rounded-lg h-10 bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground transition-colors"
                      nativeButton={false}
                      render={
                        <Link
                          href={{
                            pathname: "/account/gallery/[bookingId]",
                            params: { bookingId: booking.id },
                          }}
                        >
                          <ImageIcon className="w-4 h-4 mr-2" />
                          {t("viewGallery")}
                          <ArrowRight className="w-4 h-4 ml-auto opacity-60 group-hover:opacity-100 transition-opacity" />
                        </Link>
                      }
                    />
                  ) : (
                    <Button
                      className="w-full rounded-lg h-10"
                      variant="outline"
                      disabled
                    >
                      <Clock className="w-4 h-4 mr-2" />
                      {t("photosProcessing")}
                    </Button>
                  )}

                  {status === "completed" &&
                    (reviewByBookingId.has(booking.id) ? (
                      <div className="flex items-center justify-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 py-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>
                          {reviewCta.reviewed} (
                          {reviewByBookingId.get(booking.id)}★)
                        </span>
                      </div>
                    ) : (
                      <NextLink
                        href={`/${locale}/review/${encodeURIComponent(booking.id)}`}
                        className="inline-flex items-center justify-center gap-1.5 w-full rounded-lg h-9 border border-primary/30 text-primary hover:bg-primary/10 text-xs font-medium transition-colors"
                      >
                        <Star className="w-3.5 h-3.5" />
                        <span>{reviewCta.leave}</span>
                      </NextLink>
                    ))}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
