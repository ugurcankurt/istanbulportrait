"use client";

import { ArrowRight, CheckCircle2, Loader2, Mail } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { TravelDatePicker } from "@/components/travel-date-picker";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";

const TRAVEL_DATE_COPY: Record<
  string,
  { placeholder: string; ariaLabel: string; clearLabel: string }
> = {
  en: {
    placeholder: "Arrival date (optional)",
    ariaLabel: "Planned Istanbul arrival date (optional)",
    clearLabel: "Clear travel date",
  },
  ru: {
    placeholder: "Дата прилёта (необязательно)",
    ariaLabel: "Планируемая дата прилёта в Стамбул (необязательно)",
    clearLabel: "Очистить дату",
  },
  de: {
    placeholder: "Ankunftsdatum (optional)",
    ariaLabel: "Geplantes Ankunftsdatum in Istanbul (optional)",
    clearLabel: "Datum löschen",
  },
  fr: {
    placeholder: "Date d'arrivée (optionnel)",
    ariaLabel: "Date d'arrivée prévue à Istanbul (optionnel)",
    clearLabel: "Effacer la date",
  },
  es: {
    placeholder: "Fecha de llegada (opcional)",
    ariaLabel: "Fecha prevista de llegada a Estambul (opcional)",
    clearLabel: "Borrar fecha",
  },
  ro: {
    placeholder: "Data sosirii (opțional)",
    ariaLabel: "Data estimată de sosire în Istanbul (opțional)",
    clearLabel: "Șterge data",
  },
};

export function NewsletterSection() {
  const t = useTranslations("ui");
  const locale = useLocale();
  const travelDateCopy = TRAVEL_DATE_COPY[locale] || TRAVEL_DATE_COPY.en;

  const getTrans = (key: string, fallback: string) => {
    try {
      return t(key);
    } catch {
      return fallback;
    }
  };

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [travelDate, setTravelDate] = useState("");
  const [marketingConsent, setMarketingConsent] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !marketingConsent) return;

    setIsLoading(true);
    try {
      const res = await fetch("/api/subscribe", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          firstName,
          lastName,
          email,
          locale,
          travelDate,
          marketingConsent,
          leadSource: travelDate ? "travel_guide" : "newsletter",
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to subscribe");
      }

      import("@/lib/analytics").then(
        ({ saveUserDataForAdvancedMatching, trackLead }) => {
          saveUserDataForAdvancedMatching({
            email,
            firstName,
            lastName,
          });
          trackLead(
            "newsletter",
            "Newsletter Subscription",
            0,
            "EUR",
            undefined,
            "newsletter",
          );
        },
      );

      setIsSuccess(true);
      toast.success(
        getTrans(
          "newsletter_success",
          "You've successfully subscribed. Check your email for your promo code!",
        ),
      );
      setEmail("");
    } catch (error: unknown) {
      toast.error(
        (error instanceof Error ? error.message : "") ||
          getTrans(
            "newsletter_error",
            "An error occurred. Please try again later.",
          ),
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <section className="relative py-14 sm:py-20">
      <div className="container relative z-10 px-4 max-w-5xl mx-auto">
        <Card className="relative overflow-hidden rounded-2xl border-border/70 christmas:border-[#d4af37]/25 bg-card shadow-[var(--shadow-md)]">
          <CardContent className="p-8 sm:p-12 md:p-16 relative z-10">
            <div className="text-center mb-10 space-y-3.5">
              <p className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-widest text-primary">
                <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{getTrans("newsletter_badge", "Special Offer")}</span>
              </p>
              <h2 className="text-fluid-h2 font-serif font-normal text-foreground text-balance">
                {getTrans("newsletter_title", "Get Your Exclusive Promo Code")}
              </h2>
              <p className="text-muted-foreground text-base md:text-lg max-w-[60ch] mx-auto leading-relaxed">
                {getTrans(
                  "newsletter_subtitle",
                  "Subscribe to our newsletter to receive an instant discount code for your next photoshoot, plus seasonal updates and early access to new packages.",
                )}
              </p>
            </div>

            <div className="max-w-xl mx-auto">
              {isSuccess ? (
                <div className="flex flex-col items-center justify-center p-8 text-center bg-primary/5 border border-primary/20 rounded-2xl animate-in zoom-in-95 duration-300">
                  <div className="w-14 h-14 bg-primary/15 rounded-full flex items-center justify-center mb-4">
                    <CheckCircle2 className="w-7 h-7 text-primary" />
                  </div>
                  <h3 className="text-xl font-serif font-normal mb-2 text-foreground">
                    {getTrans(
                      "newsletter_success_title",
                      "You're on the list!",
                    )}
                  </h3>
                  <p className="text-muted-foreground text-sm">
                    {getTrans(
                      "newsletter_success_desc",
                      "We just sent your promo code to your inbox. Enjoy your discount!",
                    )}
                  </p>
                </div>
              ) : (
                <form
                  onSubmit={handleSubmit}
                  className="flex flex-col gap-3.5"
                  toolname="subscribe_newsletter"
                  tooldescription="Subscribe to the Istanbul Portrait newsletter to receive an instant discount promo code and seasonal photoshoot updates."
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <Input
                      type="text"
                      name="firstName"
                      autoComplete="given-name"
                      toolparamdescription="Subscriber's first name"
                      placeholder={getTrans(
                        "newsletter_first_name",
                        "First Name",
                      )}
                      className="h-12 rounded-lg bg-background border-input text-base"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      disabled={isLoading}
                    />
                    <Input
                      type="text"
                      name="lastName"
                      autoComplete="family-name"
                      toolparamdescription="Subscriber's last name"
                      placeholder={getTrans(
                        "newsletter_last_name",
                        "Last Name",
                      )}
                      className="h-12 rounded-lg bg-background border-input text-base"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      disabled={isLoading}
                    />
                  </div>

                  <div className="relative">
                    <Input
                      type="email"
                      name="email"
                      autoComplete="email"
                      toolparamdescription="Subscriber's email address to receive the exclusive promo code"
                      placeholder={getTrans(
                        "newsletter_placeholder",
                        "Enter your email address...",
                      )}
                      className="pl-11 h-12 rounded-lg bg-background border-input text-base"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      disabled={isLoading}
                    />
                    <Mail
                      aria-hidden="true"
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none"
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3.5 items-stretch">
                    <div className="flex-1">
                      <TravelDatePicker
                        value={travelDate}
                        onChange={setTravelDate}
                        placeholder={travelDateCopy.placeholder}
                        ariaLabel={travelDateCopy.ariaLabel}
                        clearLabel={travelDateCopy.clearLabel}
                        disabled={isLoading}
                        className="h-12 text-base md:text-sm"
                      />
                    </div>
                    <Button
                      type="submit"
                      size="lg"
                      className="h-12 rounded-full px-7 font-medium shrink-0 sm:w-auto w-full shadow-[var(--shadow-sm)]"
                      disabled={isLoading || !marketingConsent}
                    >
                      {isLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <>
                          {getTrans("newsletter_button", "Subscribe Now")}
                          <ArrowRight className="w-4 h-4 ml-1.5 rtl:rotate-180" />
                        </>
                      )}
                    </Button>
                  </div>

                  <div className="flex items-start justify-center gap-2.5 pt-1">
                    <Checkbox
                      id="newsletter-consent"
                      name="marketingConsent"
                      checked={marketingConsent}
                      onCheckedChange={(checked) =>
                        setMarketingConsent(Boolean(checked))
                      }
                      className="mt-0.5"
                    />
                    <label
                      htmlFor="newsletter-consent"
                      className="text-xs text-muted-foreground cursor-pointer select-none leading-relaxed text-left"
                    >
                      {getTrans(
                        "newsletter_disclaimer",
                        "By subscribing, you agree to receive our free Istanbul photo guide & promo code emails. Unsubscribe in one click anytime.",
                      )}
                    </label>
                  </div>
                </form>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
