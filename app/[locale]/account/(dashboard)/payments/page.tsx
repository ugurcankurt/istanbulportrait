import {
  CreditCard as CardIcon,
  CheckCircle,
  Clock,
  Receipt,
} from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { redirect } from "@/i18n/routing";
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

export default async function CustomerPaymentsPage() {
  const [user, locale, t, tSuccess] = await Promise.all([
    getServerUser(),
    getLocale(),
    getTranslations("account.payments"),
    getTranslations("success"),
  ]);
  if (!user) {
    redirect({ href: "/account/login", locale });
    return null;
  }

  const supabase = await createServerSupabaseAdminClient();
  const orFilters = [`user_id.eq."${escapePostgrestValue(user.id)}"`];
  if (user.email) {
    orFilters.push(`user_email.ilike."${escapePostgrestValue(user.email)}"`);
  }

  // Fetch non-draft bookings alongside localized package titles
  const [{ data: bookings }, { data: packages }] = await Promise.all([
    supabase
      .from("bookings")
      .select(`
        id,
        package_id,
        total_amount,
        status,
        selected_addon_details,
        payments (
          id,
          amount,
          currency,
          status,
          provider,
          created_at
        )
      `)
      .or(orFilters.join(","))
      .neq("status", "draft")
      .order("created_at", { ascending: false }),
    supabase.from("packages").select("id, slug, title"),
  ]);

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
              <Receipt className="h-10 w-10 text-primary" />
            </div>
            <h2 className="text-xl font-serif font-normal text-foreground mb-2">
              {t("noTransactions")}
            </h2>
            <p className="text-muted-foreground max-w-md text-sm">
              {t("noRecords")}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-8">
          {/* biome-ignore lint/suspicious/noExplicitAny: Data is dynamic */}
          {bookings.map((booking: any) => {
            const isCancelled =
              String(booking.status || "").toLowerCase() === "cancelled";
            const packageTitle =
              packageTitleMap.get(booking.package_id) ||
              String(booking.package_id || "").replace(/-/g, " ");
            const successfulPayments =
              // biome-ignore lint/suspicious/noExplicitAny: Data is dynamic
              booking.payments?.filter((p: any) =>
                ["success", "completed", "paid"].includes(
                  p.status?.toLowerCase(),
                ),
              ) || [];
            const totalPaid = successfulPayments.reduce(
              // biome-ignore lint/suspicious/noExplicitAny: Data is dynamic
              (sum: number, p: any) => sum + Number(p.amount),
              0,
            );
            const remainingBalance = isCancelled
              ? 0
              : Math.max(0, Number(booking.total_amount) - totalPaid);

            return (
              <Card
                key={booking.id}
                className="overflow-hidden rounded-2xl border-border/50 shadow-sm hover:shadow-md transition-shadow"
              >
                <div className="bg-gradient-to-br from-primary/5 to-transparent p-5 sm:p-6 border-b border-border/50 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <Badge variant="outline" className="bg-background">
                        {packageTitle}
                      </Badge>
                      {isCancelled && (
                        <Badge
                          variant="outline"
                          className="bg-destructive/10 text-destructive border-destructive/20 capitalize"
                        >
                          {booking.status}
                        </Badge>
                      )}
                      {booking.selected_addon_details &&
                        booking.selected_addon_details.length > 0 &&
                        booking.selected_addon_details.map(
                          // biome-ignore lint/suspicious/noExplicitAny: Data is dynamic
                          (addon: any, idx: number) => (
                            <Badge
                              key={addon.id || `${addon.name}-${idx}`}
                              variant="secondary"
                              className="bg-primary/10 text-primary border border-primary/20 text-xs font-medium"
                            >
                              +{addon.name}
                              {addon.quantity && addon.quantity > 1
                                ? ` (x${addon.quantity})`
                                : ""}
                            </Badge>
                          ),
                        )}
                    </div>
                    <p className="text-sm font-medium text-muted-foreground">
                      Booking ID:{" "}
                      <span className="font-mono text-foreground/80">
                        {booking.id.split("_").pop() || booking.id}
                      </span>
                    </p>
                  </div>

                  <div className="w-full lg:w-auto grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6 bg-background p-4 rounded-xl border border-border/50 tabular-nums">
                    <div>
                      <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold mb-1">
                        {t("totalAmount")}
                      </p>
                      <p className="text-xl font-bold">
                        {formatCurrency(booking.total_amount, "EUR")}
                      </p>
                    </div>

                    <div className="sm:border-l sm:border-border sm:pl-6">
                      <p className="text-xs text-emerald-500 uppercase tracking-wider font-semibold mb-1">
                        {tSuccess("amount_paid")}
                      </p>
                      <p className="text-xl font-bold text-emerald-500">
                        {formatCurrency(totalPaid, "EUR")}
                      </p>
                    </div>

                    <div className="sm:border-l sm:border-border sm:pl-6">
                      <p className="text-xs text-amber-500 uppercase tracking-wider font-semibold mb-1">
                        {t("balanceDue")}
                      </p>
                      <p className="text-xl font-bold text-amber-500">
                        {formatCurrency(remainingBalance, "EUR")}
                      </p>
                    </div>
                  </div>
                </div>

                <CardContent className="p-0">
                  {booking.payments && booking.payments.length > 0 ? (
                    <div className="divide-y divide-border/50">
                      {/* biome-ignore lint/suspicious/noExplicitAny: Data is dynamic */}
                      {booking.payments.map((payment: any) => (
                        <div
                          key={payment.id}
                          className="p-5 flex justify-between items-center gap-4 bg-card hover:bg-muted/30 transition-colors"
                        >
                          <div className="flex items-center space-x-4 min-w-0">
                            <div
                              className={`p-3 rounded-xl shrink-0 ${["success", "completed", "paid"].includes(payment.status?.toLowerCase()) ? "bg-emerald-500/10 text-emerald-600" : "bg-muted text-muted-foreground"}`}
                            >
                              {["success", "completed", "paid"].includes(
                                payment.status?.toLowerCase(),
                              ) ? (
                                <CheckCircle className="w-5 h-5" />
                              ) : (
                                <Clock className="w-5 h-5" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-foreground flex items-center gap-2">
                                <CardIcon className="w-4 h-4 text-muted-foreground shrink-0" />
                                <span className="capitalize truncate">
                                  {payment.provider} Payment
                                </span>
                              </p>
                              <p className="text-sm text-muted-foreground mt-0.5 tabular-nums">
                                {new Date(payment.created_at).toLocaleString(
                                  dateLocale,
                                  {
                                    month: "short",
                                    day: "numeric",
                                    year: "numeric",
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  },
                                )}
                              </p>
                            </div>
                          </div>
                          <div className="text-right shrink-0 tabular-nums">
                            <p className="text-lg font-bold">
                              {formatCurrency(
                                payment.amount,
                                payment.currency || "EUR",
                              )}
                            </p>
                            <Badge
                              variant={
                                ["success", "completed", "paid"].includes(
                                  payment.status?.toLowerCase(),
                                )
                                  ? "secondary"
                                  : "outline"
                              }
                              className={
                                ["success", "completed", "paid"].includes(
                                  payment.status?.toLowerCase(),
                                )
                                  ? "bg-emerald-500/10 text-emerald-600 mt-1"
                                  : "mt-1 capitalize"
                              }
                            >
                              {payment.status}
                            </Badge>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-8 text-center flex flex-col items-center justify-center">
                      <div className="bg-muted p-4 rounded-full mb-4">
                        <Clock className="w-6 h-6 text-muted-foreground" />
                      </div>
                      <p className="text-muted-foreground font-medium">
                        {t("noRecords")}
                      </p>
                      <p className="text-sm text-muted-foreground mt-1">
                        Payments are typically processed at the time of booking
                        or in person.
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
