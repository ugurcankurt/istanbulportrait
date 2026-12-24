"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  ChevronLeft,
  Clock,
  Image as ImageIcon,
  Loader2,
  Lock,
  MapPin,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { useYandexMetrica } from "@/components/analytics/yandex-metrica";
import { BookingSuccess } from "@/components/booking-success";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { useCurrency } from "@/contexts/currency-context";
import type { AddonDB } from "@/lib/addons-service";
import {
  generateEventId,
  getExternalId,
  getValidFbc,
  getValidFbp,
  saveUserDataForAdvancedMatching,
  setAnalyticsUserId,
  syncFacebookAdvancedMatching,
  trackAddPaymentInfo,
  trackBeginCheckout,
  trackPaymentEvent,
  trackPurchase,
} from "@/lib/analytics";
import type { TimeSurcharge } from "@/lib/availability-service";
import { CORE_PAGE_LOCALIZED_SLUGS } from "@/lib/core-page-slugs";
import type { DiscountDB } from "@/lib/discount-service";
import { extractPhotosCount } from "@/lib/features-parser";
import type { PackageDB } from "@/lib/packages-service";
import { getPackagePricing, matchActiveSurcharge } from "@/lib/pricing";
import type { BookingFormData, PackageId } from "@/lib/validations";
import { createBookingSchema } from "@/lib/validations";

// ─── Step 1: Booking Summary ──────────────────────────────────────────────────

function Step1Summary({
  t,
  tPricing,
  tui,
  locale,
  preFilledBookingData,
  packageInfo,
  selectedPackage,
  promoCodeInput,
  setPromoCodeInput,
  appliedPromo,
  setAppliedPromo,
  promoError,
  isLoadingPromo,
  handleApplyPromo,
  onSubmit,
  isSubmitting,
  timeSurcharges,
  availableAddons,
  activeDiscounts,
  tCheckout,
}: {
  t: (k: string, v?: any) => string;
  tPricing: (k: string, v?: any) => string;
  tui: (k: string) => string;
  tCheckout: (k: string) => string;
  locale: string;
  preFilledBookingData: BookingFormData;
  packageInfo: any;
  selectedPackage: PackageId;
  promoCodeInput: string;
  setPromoCodeInput: (v: string) => void;
  appliedPromo: { code: string; percentage: number } | null;
  setAppliedPromo: (v: { code: string; percentage: number } | null) => void;
  promoError: string;
  isLoadingPromo: boolean;
  handleApplyPromo: () => void;
  onSubmit: () => void;
  isSubmitting: boolean;
  timeSurcharges?: TimeSurcharge[];
  availableAddons?: AddonDB[];
  activeDiscounts?: DiscountDB[] | null;
}) {
  const { formatPrice } = useCurrency();
  const activeSurcharge = matchActiveSurcharge(
    preFilledBookingData?.bookingTime,
    timeSurcharges,
  );
  const surchargePercentage = activeSurcharge
    ? activeSurcharge.surcharge_percentage
    : 0;

  const isPerPerson = (preFilledBookingData as any)?.isPerPerson;
  const peopleCount = preFilledBookingData?.peopleCount;

  const rawPricing = getPackagePricing(
    selectedPackage,
    (preFilledBookingData as any)?.basePrice ||
      preFilledBookingData?.totalAmount ||
      0,
    (preFilledBookingData as any)?.activeDiscounts ?? activeDiscounts ?? null,
    appliedPromo,
    preFilledBookingData?.bookingDate,
    peopleCount,
    undefined,
    undefined,
    surchargePercentage,
    (preFilledBookingData as any)?.yieldMultiplier || 1.0,
    availableAddons,
    (preFilledBookingData as any)?.selectedAddons || [],
    isPerPerson,
    (preFilledBookingData as any)?.addonQuantities || {},
  );

  const pricing = {
    ...rawPricing,
    rawBasePrice: formatPrice(rawPricing.rawBasePrice),
    timeSurchargeAmount: formatPrice(rawPricing.timeSurchargeAmount),
    yieldAmount: formatPrice(Math.abs(rawPricing.yieldAmount)),
    originalPrice: formatPrice(rawPricing.originalPrice),
    totalPrice: formatPrice(rawPricing.totalPrice),
    discountAmount: formatPrice(rawPricing.discountAmount),
    promoAmount: rawPricing.promoAmount
      ? formatPrice(rawPricing.promoAmount)
      : undefined,
    depositAmount: formatPrice(rawPricing.depositAmount),
    remainingAmount: formatPrice(rawPricing.remainingAmount),
    taxAmount: formatPrice(rawPricing.taxAmount),
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      toolname="confirm_photoshoot_booking"
      tooldescription="Confirm and finalize the Istanbul photoshoot reservation. No credit card or upfront deposit is required; full payment is made in cash on the photoshoot day."
      className="flex flex-col h-full"
    >
      <div className="flex-1 overflow-y-auto space-y-3 pb-2 min-h-0">
        {/* Package info row */}
        <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-serif font-normal text-base sm:text-lg text-foreground truncate">
                {packageInfo?.name}
              </p>
              <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-1">
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Clock className="w-3 h-3 text-primary shrink-0" />
                  {packageInfo?.duration}
                </span>
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <ImageIcon className="w-3 h-3 text-primary shrink-0" />
                  {packageInfo?.photos}
                </span>
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <MapPin className="w-3 h-3 text-primary shrink-0" />
                  {packageInfo?.locations}
                </span>
              </div>
            </div>
            <Badge className="bg-primary/10 text-primary border-primary/20 text-xs shrink-0">
              {tui("selected")}
            </Badge>
          </div>
        </div>

        {/* Booking details */}
        <div className="rounded-2xl border border-border/50 bg-background overflow-hidden mt-4">
          <div className="grid grid-cols-2 divide-x divide-y divide-border/50">
            {[
              {
                label: t("labels.customer"),
                value: preFilledBookingData?.customerName,
              },
              {
                label: t("labels.date"),
                value: preFilledBookingData?.bookingDate,
              },
              {
                label: t("labels.time"),
                value: preFilledBookingData?.bookingTime,
              },
              { label: t("labels.package"), value: packageInfo?.name },
              ...((preFilledBookingData as any)?.isPerPerson &&
              preFilledBookingData?.peopleCount
                ? [
                    {
                      label: t("labels.people_count"),
                      value: `${preFilledBookingData.peopleCount} ${preFilledBookingData.peopleCount === 1 ? t("person") : t("people")}`,
                    },
                  ]
                : []),
            ].map((row, i) => (
              <div key={i} className="px-3 py-2">
                <p className="text-xs text-muted-foreground uppercase tracking-wide">
                  {row.label}
                </p>
                <p className="text-xs font-semibold mt-0.5 truncate">
                  {row.value}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Promo code */}
        <div className="rounded-2xl border border-border/50 bg-background overflow-hidden p-4 space-y-3 mt-4">
          <label htmlFor="promo-code-input" className="text-sm font-semibold">
            {t("promo_code") || "Promo Code"}
          </label>
          <div className="flex gap-2">
            <Input
              id="promo-code-input"
              name="promoCode"
              toolparamdescription="Optional discount promo code (for example SPRING20)"
              value={promoCodeInput}
              onChange={(e) => setPromoCodeInput(e.target.value.toUpperCase())}
              placeholder="e.g. SPRING20"
              disabled={!!appliedPromo}
              className="rounded-xl h-11 bg-muted/40 border-none focus:bg-background focus:ring-1 focus:ring-primary/30"
            />
            {!appliedPromo ? (
              <Button
                type="button"
                onClick={handleApplyPromo}
                disabled={!promoCodeInput.trim() || isLoadingPromo}
                className="h-11 rounded-xl"
              >
                {isLoadingPromo ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  t("apply") || "Apply"
                )}
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                className="h-11 rounded-xl"
                onClick={() => {
                  setAppliedPromo(null);
                  setPromoCodeInput("");
                }}
              >
                {t("remove") || "Remove"}
              </Button>
            )}
          </div>
          {promoError && (
            <p className="text-xs text-destructive">{promoError}</p>
          )}
        </div>

        {/* Pricing breakdown */}
        <div className="rounded-2xl border border-border/50 bg-background overflow-hidden mt-4">
          <div className="px-3 py-2 space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">
                {tPricing("raw_base_price") || "Package Price"}
              </span>
              <span>{pricing.rawBasePrice}</span>
            </div>

            {rawPricing.timeSurchargeAmount !== 0 && (
              <div className="flex justify-between text-xs text-amber-600 dark:text-amber-500">
                <span>{tPricing("time_surcharge") || "Time Surcharge"}</span>
                <span>+{pricing.timeSurchargeAmount}</span>
              </div>
            )}

            {(rawPricing.addonsAmount || 0) > 0 && (
              <div className="flex justify-between text-xs font-medium text-emerald-600 dark:text-emerald-500">
                <span>{tCheckout("form.addons") || "Add-ons"}</span>
                <span>+{formatPrice(rawPricing.addonsAmount || 0)}</span>
              </div>
            )}

            <Separator className="my-1 border-dashed" />

            <div className="flex justify-between text-xs font-medium">
              <span className="text-muted-foreground">
                {tPricing("subtotal")}
              </span>
              <span>{pricing.originalPrice}</span>
            </div>
            {pricing.isDiscounted && pricing.appliedDiscountPercentage > 0 && (
              <div className="flex justify-between text-xs text-success">
                <span>
                  {t("seasonal_discount_applied", {
                    percentage: (
                      pricing.appliedDiscountPercentage * 100
                    ).toFixed(0),
                  })}
                </span>
                <span>-{pricing.discountAmount}</span>
              </div>
            )}
            {pricing.promoAmount && (
              <div className="flex justify-between text-xs text-blue-600 dark:text-blue-400">
                <span>
                  {t("promo_code") || "Promo Code"} ({pricing.promoCode})
                </span>
                <span>-{pricing.promoAmount}</span>
              </div>
            )}
            <Separator className="my-1" />
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold">
                {tPricing("final_total")}
              </span>
              <span className="text-lg font-bold text-primary">
                {pricing.totalPrice}
              </span>
            </div>
          </div>

          <p className="text-xs text-muted-foreground text-center py-1.5">
            {tPricing("tax_inclusive")} ({pricing.taxAmount} {tPricing("vat")})
          </p>
        </div>
      </div>

      {/* CTA */}
      <div className="pt-4 shrink-0 space-y-2">
        <Button
          type="submit"
          disabled={isSubmitting}
          className="w-full h-14 rounded-2xl font-bold text-base shadow-sm"
        >
          {isSubmitting ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            t("buttons.complete_booking") || "Complete Booking"
          )}
        </Button>
        <p className="text-xs text-center text-muted-foreground flex items-center justify-center gap-1.5">
          <Lock className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>
            {locale === "de"
              ? "0 € heute fällig · Keine Karte nötig · Barzahlung am Shooting-Tag"
              : locale === "fr"
                ? "0 € aujourd'hui · Sans carte · Paiement en espèces le jour J"
                : locale === "es"
                  ? "0 € hoy · Sin tarjeta · Pago en efectivo el día de la sesión"
                  : locale === "ru"
                    ? "0 € сегодня · Без карты · Оплата наличными в день съёмки"
                    : locale === "ro"
                      ? "0 € astăzi · Fără card · Plată numerar în ziua ședinței"
                      : "€0 due today · No card required · Pay in cash on shoot day"}
          </span>
        </p>
      </div>
    </form>
  );
}

// ─── Main CheckoutForm ────────────────────────────────────────────────────────

export function CheckoutForm({
  timeSurcharges = [],
  availableAddons = [],
  activeDiscounts = null,
  packages = [],
  contactEmail,
  contactPhone,
}: {
  timeSurcharges?: TimeSurcharge[];
  availableAddons?: AddonDB[];
  activeDiscounts?: DiscountDB[] | null;
  packages?: PackageDB[];
  contactEmail?: string | null;
  contactPhone?: string | null;
}) {
  const { formatPrice, currency } = useCurrency();
  const searchParams = useSearchParams();
  const router = useRouter();
  const locale = useLocale();
  const packagesPath = `/${locale}/${CORE_PAGE_LOCALIZED_SLUGS.packages[locale] || "packages"}`;
  const t = useTranslations("checkout");
  const tui = useTranslations("ui");
  const tValidation = useTranslations("validation");
  const tPricing = useTranslations("pricing");
  const tCheckout = useTranslations("checkout");

  const [selectedPackage, setSelectedPackage] = useState<PackageId | null>(
    null,
  );
  const [bookingId, setBookingId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [preFilledBookingData, setPreFilledBookingData] =
    useState<BookingFormData | null>(null);

  const activeSurcharge = matchActiveSurcharge(
    preFilledBookingData?.bookingTime,
    timeSurcharges,
  );
  const computedSurchargePercentage = activeSurcharge
    ? activeSurcharge.surcharge_percentage
    : 0;
  const [showSuccess, setShowSuccess] = useState(false);
  // Promo code states
  const [promoCodeInput, setPromoCodeInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<{
    code: string;
    percentage: number;
  } | null>(null);
  const [promoError, setPromoError] = useState("");
  const [isLoadingPromo, setIsLoadingPromo] = useState(false);
  const [_turinvoiceOrder, _setTurinvoiceOrder] = useState<{
    idOrder: number;
    paymentUrl: string;
    amountTRY: number;
    amountEUR: number;
    exchangeRate: number;
  } | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<any>(null);
  const [eventId, setEventId] = useState<string>("");
  const { trackPurchase: trackYandexPurchase } = useYandexMetrica();
  const _pricing = selectedPackage
    ? getPackagePricing(
        selectedPackage,
        (preFilledBookingData as any)?.basePrice ||
          preFilledBookingData?.totalAmount ||
          0,
        (preFilledBookingData as any)?.activeDiscounts ??
          activeDiscounts ??
          null,
        appliedPromo,
        preFilledBookingData?.bookingDate,
        (preFilledBookingData as any)?.peopleCount,
        undefined,
        undefined,
        computedSurchargePercentage,
        (preFilledBookingData as any)?.yieldMultiplier || 1.0,
        availableAddons,
        (preFilledBookingData as any)?.selectedAddons || [],
        (preFilledBookingData as any)?.isPerPerson,
        (preFilledBookingData as any)?.addonQuantities || {},
      )
    : null;

  const handleApplyPromo = async () => {
    if (!promoCodeInput.trim() || !selectedPackage) return;

    setIsLoadingPromo(true);
    setPromoError("");

    try {
      const response = await fetch(
        `/api/booking/validate-promo?code=${encodeURIComponent(promoCodeInput.trim().toUpperCase())}&packageId=${selectedPackage}`,
      );
      const data = await response.json();

      if (!response.ok) {
        setPromoError(data.error || "Invalid promo code");
        setAppliedPromo(null);
        return;
      }

      setAppliedPromo({
        code: data.code,
        percentage: data.discount_percentage,
      });
      setPromoError("");
    } catch (_error) {
      setPromoError("Failed to validate promo code");
      setAppliedPromo(null);
    } finally {
      setIsLoadingPromo(false);
    }
  };

  const bookingSchemaWithTranslations = createBookingSchema(tValidation);

  const bookingForm = useForm<BookingFormData>({
    resolver: zodResolver(bookingSchemaWithTranslations),
    defaultValues: {
      packageId: "",
      customerName: "",
      customerEmail: "",
      customerPhone: "",
      bookingDate: "",
      bookingTime: "",
      notes: "",
      totalAmount: 0,
    },
  });

  useEffect(() => {
    setEventId((prev) => prev || generateEventId());
  }, []);

  useEffect(() => {
    let cancelled = false;

    const bookingIdParam = searchParams.get("bookingId");
    const packageParam = searchParams.get("package") as PackageId | null;

    const applyBookingData = (
      bookingData: BookingFormData & { bookingId?: string },
    ) => {
      if (bookingData.bookingId) {
        setBookingId(String(bookingData.bookingId));
      }
      setPreFilledBookingData(bookingData);
      for (const key of Object.keys(bookingData)) {
        bookingForm.setValue(
          key as keyof BookingFormData,
          bookingData[key as keyof BookingFormData],
        );
      }
      const nextPackageId = (packageParam || bookingData.packageId) as
        | PackageId
        | undefined;
      if (nextPackageId) {
        setSelectedPackage(nextPackageId);
      } else {
        router.replace(packagesPath);
      }
    };

    const storedBookingData =
      typeof window !== "undefined"
        ? sessionStorage.getItem("bookingData")
        : null;

    if (storedBookingData) {
      try {
        const storedData = JSON.parse(storedBookingData);
        const matchesRequestedBooking =
          !bookingIdParam ||
          (storedData &&
            typeof storedData === "object" &&
            storedData.bookingId === bookingIdParam);

        if (
          matchesRequestedBooking &&
          storedData &&
          typeof storedData === "object" &&
          (storedData.packageId || packageParam)
        ) {
          applyBookingData(storedData);
          return () => {
            cancelled = true;
          };
        }
      } catch (error) {
        console.error("Error loading booking data from sessionStorage:", error);
      }
    }

    if (bookingIdParam) {
      const tokenParam = searchParams.get("token");
      const restoreDraft = async () => {
        try {
          const tokenQuery = tokenParam
            ? `&token=${encodeURIComponent(tokenParam)}`
            : "";
          const res = await fetch(
            `/api/booking/create-draft?bookingId=${encodeURIComponent(bookingIdParam)}&locale=${encodeURIComponent(locale)}${tokenQuery}`,
          );
          if (cancelled) return;

          if (!res.ok) {
            const errBody = await res.json().catch(() => ({}));
            toast.error(
              errBody?.error ||
                t("expired") ||
                "Reservation expired. Please select a new time.",
            );
            router.replace(packagesPath);
            return;
          }

          const data = await res.json();
          if (cancelled) return;

          if (data?.success && data?.bookingData) {
            try {
              sessionStorage.setItem(
                "bookingData",
                JSON.stringify(data.bookingData),
              );
            } catch {
              // Ignore storage quota / private mode failures
            }
            applyBookingData(data.bookingData);
          } else {
            router.replace(packagesPath);
          }
        } catch (error) {
          console.error("Error hydrating draft booking:", error);
          if (!cancelled) {
            router.replace(packagesPath);
          }
        }
      };

      void restoreDraft();
      return () => {
        cancelled = true;
      };
    }

    router.replace(packagesPath);
    return () => {
      cancelled = true;
    };
  }, [searchParams, bookingForm, router, locale, t, packagesPath]);

  // Auto-apply promo code from URL or recovered draft
  useEffect(() => {
    const coupon =
      searchParams.get("coupon") ||
      (preFilledBookingData as { appliedPromoCode?: string } | null)
        ?.appliedPromoCode;
    if (
      coupon &&
      selectedPackage &&
      !appliedPromo &&
      !isLoadingPromo &&
      !promoError &&
      !promoCodeInput
    ) {
      const upperCoupon = String(coupon).toUpperCase();
      setPromoCodeInput(upperCoupon);

      const autoApply = async () => {
        setIsLoadingPromo(true);
        setPromoError("");
        try {
          const response = await fetch(
            `/api/booking/validate-promo?code=${encodeURIComponent(upperCoupon)}&packageId=${selectedPackage}`,
          );
          const data = await response.json();
          if (!response.ok) {
            setPromoError(data.error || "Invalid promo code from URL");
            return;
          }
          setAppliedPromo({
            code: data.code,
            percentage: data.discount_percentage,
          });
        } catch (_error) {
          setPromoError("Failed to validate promo code");
        } finally {
          setIsLoadingPromo(false);
        }
      };

      autoApply();
    }
  }, [
    searchParams,
    selectedPackage,
    appliedPromo,
    isLoadingPromo,
    promoError,
    promoCodeInput,
    preFilledBookingData,
  ]);

  const matchedPkg = selectedPackage
    ? packages.find((p) => p.slug === selectedPackage)
    : undefined;
  const matchedTitle = matchedPkg
    ? (matchedPkg.title as Record<string, string>)?.[locale] ||
      (matchedPkg.title as Record<string, string>)?.en
    : undefined;
  const matchedDuration = matchedPkg
    ? (matchedPkg.duration as Record<string, string>)?.[locale] ||
      (matchedPkg.duration as Record<string, string>)?.en
    : undefined;
  const matchedFeatures = matchedPkg
    ? (matchedPkg.features as Record<string, string[]>)?.[locale] ||
      (matchedPkg.features as Record<string, string[]>)?.en
    : undefined;

  const packageInfo = selectedPackage
    ? {
        name:
          (preFilledBookingData as any)?.packageDisplayName ||
          matchedTitle ||
          selectedPackage,
        price: preFilledBookingData?.totalAmount || matchedPkg?.price || 0,
        duration:
          (preFilledBookingData as any)?.packageDuration ||
          matchedDuration ||
          "",
        photos:
          (preFilledBookingData as any)?.packagePhotos ||
          (matchedFeatures ? extractPhotosCount(matchedFeatures) : ""),
        locations:
          (preFilledBookingData as any)?.packageLocations ||
          matchedPkg?.locations ||
          "",
        features: ((preFilledBookingData as any)?.packageFeatures?.length
          ? (preFilledBookingData as any).packageFeatures
          : matchedFeatures || []) as string[],
        currency: "EUR",
      }
    : null;

  const hasTrackedCheckout = useRef(false);

  useEffect(() => {
    if (
      selectedPackage &&
      packageInfo &&
      eventId &&
      !hasTrackedCheckout.current
    ) {
      hasTrackedCheckout.current = true;
      trackBeginCheckout(
        selectedPackage,
        packageInfo.name,
        packageInfo.price,
        packageInfo.currency,
        eventId,
        (preFilledBookingData as any)?.yieldReason || "standard",
        preFilledBookingData?.bookingDate || undefined,
      );
    }
  }, [
    selectedPackage,
    packageInfo?.name, // Use name instead of entire object to prevent unnecessary re-evaluations
    packageInfo?.price,
    packageInfo?.currency,
    eventId,
    (preFilledBookingData as any)?.yieldReason,
  ]);

  const customerEmail = bookingForm.watch("customerEmail");
  const customerPhone = bookingForm.watch("customerPhone");
  const customerName = bookingForm.watch("customerName");

  useEffect(() => {
    const initFBWithAdvancedMatching = async () => {
      if (!customerEmail && !customerPhone) return;

      const [firstName, ...lastNameParts] = (customerName || "").split(" ");
      const amUserData = {
        email: customerEmail,
        phone: customerPhone,
        firstName: firstName || undefined,
        lastName: lastNameParts.join(" ") || undefined,
      };
      saveUserDataForAdvancedMatching(amUserData);
      await syncFacebookAdvancedMatching(amUserData);
    };

    initFBWithAdvancedMatching();
  }, [customerEmail, customerPhone, customerName]);

  const handleCashPaymentSubmit = async () => {
    if (!selectedPackage || !packageInfo) return;

    setIsLoading(true);
    const bookingData = bookingForm.getValues();

    const pricingCalc = getPackagePricing(
      selectedPackage,
      (preFilledBookingData as any)?.basePrice ||
        preFilledBookingData?.totalAmount ||
        0,
      (preFilledBookingData as any)?.activeDiscounts ?? activeDiscounts ?? null,
      appliedPromo,
      bookingData.bookingDate,
      (preFilledBookingData as any)?.peopleCount,
      undefined,
      undefined,
      computedSurchargePercentage,
      (preFilledBookingData as any)?.yieldMultiplier || 1.0,
      availableAddons,
      (preFilledBookingData as any)?.selectedAddons || [],
      (preFilledBookingData as any)?.isPerPerson,
      (preFilledBookingData as any)?.addonQuantities || {},
    );

    // Track Add Payment Info with coupon-adjusted final price
    trackAddPaymentInfo(
      selectedPackage,
      packageInfo.name,
      pricingCalc.totalPrice,
      "cash",
      packageInfo.currency || "EUR",
      undefined,
      (preFilledBookingData as any)?.yieldReason || "standard",
    );

    try {
      const fbc = getValidFbc();
      const fbp = getValidFbp();
      const gaClientActive =
        typeof window !== "undefined" &&
        Boolean((window as any).google_tag_manager);

      const bookingResponse = await fetch("/api/booking/create-confirmed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          appliedPromo,
          ...bookingData,

          selectedAddons: (preFilledBookingData as any)?.selectedAddons || [],
          addonQuantities: (preFilledBookingData as any)?.addonQuantities || {},
          basePrice: (preFilledBookingData as any)?.basePrice,
          isPerPerson: (preFilledBookingData as any)?.isPerPerson,
          activeDiscount:
            (preFilledBookingData as any)?.activeDiscounts ??
            activeDiscounts ??
            null,
          totalAmount: pricingCalc.totalPrice,
          paymentId: `cash_${Date.now()}`,
          conversationId: `cash_${Date.now()}`,
          provider: "cash",
          providerResponse: { method: "cash" },
          eventId,
          externalId: getExternalId(),
          bookingId: bookingId || undefined,
          locale,
          fbc,
          fbp,
          gaClientActive,
          yieldMultiplier:
            (preFilledBookingData as any)?.yieldMultiplier || 1.0,
          yieldReason: (preFilledBookingData as any)?.yieldReason || "standard",
        }),
      });

      if (!bookingResponse.ok) {
        const errorData = await bookingResponse.json().catch(() => ({}));
        if (bookingResponse.status === 409) {
          toast.error(
            errorData?.error ||
              t("expired") ||
              "Reservation expired. Please select a new time.",
          );
          sessionStorage.removeItem("bookingData");
          if (selectedPackage) {
            trackPaymentEvent(
              selectedPackage,
              pricingCalc.totalPrice || preFilledBookingData?.totalAmount || 0,
              "failure",
            );
          }
          router.replace(packagesPath);
          return;
        }
        throw new Error(
          errorData?.error || t("error.booking_failed") || "Booking failed",
        );
      }

      const bookingResult = await bookingResponse.json();
      setBookingId(bookingResult.booking.id);
      setConfirmedBooking(bookingResult.booking);
      setShowSuccess(true);
      toast.success(t("success.payment_successful") || "Booking successful");
      sessionStorage.removeItem("bookingData");

      const actualTotal = bookingResult.booking.totalAmount;
      const nameParts = bookingData.customerName.split(" ");
      const firstName = nameParts[0];
      const lastName = nameParts.length > 1 ? nameParts.slice(1).join(" ") : "";

      trackPaymentEvent(selectedPackage, actualTotal, "success");
      setAnalyticsUserId(bookingResult.booking.analyticsUserId);
      trackPurchase(
        bookingResult.booking.id,
        selectedPackage,
        packageInfo.name,
        actualTotal,
        "EUR",
        {
          email: bookingData.customerEmail,
          phone: bookingData.customerPhone,
          firstName,
          lastName,
        },
        eventId,
        (preFilledBookingData as any)?.yieldReason || "standard",
        bookingData.bookingDate || undefined,
      );
      // Mark this booking as already tracked so SuccessTracker won't double-fire
      sessionStorage.setItem(
        `purchase_tracked_${bookingResult.booking.id}`,
        "1",
      );
      trackYandexPurchase(
        bookingResult.booking.id,
        selectedPackage,
        actualTotal,
      );

      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("booking_confirmed", {
            detail: {
              customerName: bookingData.customerName,
              bookingDate: bookingData.bookingDate,
              packageId: selectedPackage,
            },
          }),
        );
      }
    } catch (error) {
      console.error("Booking creation error:", error);
      toast.error(t("error.booking_failed") || "Booking failed");
      if (selectedPackage)
        trackPaymentEvent(
          selectedPackage,
          preFilledBookingData?.totalAmount || 0,
          "failure",
        );
    } finally {
      setIsLoading(false);
    }
  };

  const hasAutoConfirmedRef = useRef(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: Auto-confirm once when AI agent requests autoconfirm=1
  useEffect(() => {
    if (
      searchParams.get("autoconfirm") === "1" &&
      preFilledBookingData &&
      selectedPackage &&
      eventId &&
      !isLoadingPromo &&
      !isLoading &&
      !showSuccess &&
      !hasAutoConfirmedRef.current
    ) {
      hasAutoConfirmedRef.current = true;
      handleCashPaymentSubmit();
    }
  }, [
    searchParams,
    preFilledBookingData,
    selectedPackage,
    eventId,
    isLoadingPromo,
    isLoading,
    showSuccess,
  ]);

  // ── Success screen ──
  if (showSuccess && bookingId && selectedPackage) {
    return (
      <div className="fixed inset-0 z-[9999] bg-background overflow-y-auto">
        <BookingSuccess
          bookingId={bookingId}
          packageId={selectedPackage}
          customerData={preFilledBookingData || undefined}
          confirmedBooking={confirmedBooking}
          contactEmail={contactEmail}
          contactPhone={contactPhone}
        />
      </div>
    );
  }

  // ── Not ready ──
  if (!preFilledBookingData || !selectedPackage) {
    return (
      <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-background">
        <p className="text-muted-foreground text-sm animate-pulse">
          {t("loading_booking")}
        </p>
      </div>
    );
  }

  const _handleExpire = () => {
    toast.error(
      t("expired") || "Reservation expired. Please select a new time.",
    );
    router.push(packagesPath);
  };

  return (
    <div className="fixed inset-0 z-[9999] flex flex-col bg-background overflow-hidden">
      {/* ── Mini Header ── */}
      <header className="shrink-0 flex items-center justify-between px-4 py-3 pt-[calc(0.75rem+env(safe-area-inset-top))] border-b bg-background/95 backdrop-blur">
        <Link
          href={packagesPath}
          className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
          <span className="hidden sm:inline">
            {t("buttons.back") || "Back"}
          </span>
        </Link>

        <h1 className="text-sm sm:text-base font-serif font-normal text-foreground absolute left-1/2 -translate-x-1/2">
          {t("title")}
        </h1>

        <div className="flex items-center gap-1.5">
          <Lock className="w-3.5 h-3.5 text-success" />
          <span className="text-xs text-muted-foreground hidden sm:inline">
            {t("security.ssl_encrypted")}
          </span>
        </div>
      </header>

      {/* ── Step Content ── */}
      <div className="flex-1 overflow-y-auto px-4 py-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] min-h-0 tabular-nums">
        <div className="max-w-lg mx-auto h-full flex flex-col">
          <Step1Summary
            t={t}
            tPricing={tPricing}
            tui={tui}
            tCheckout={tCheckout}
            locale={locale}
            preFilledBookingData={preFilledBookingData}
            packageInfo={packageInfo}
            selectedPackage={selectedPackage}
            promoCodeInput={promoCodeInput}
            setPromoCodeInput={setPromoCodeInput}
            appliedPromo={appliedPromo}
            setAppliedPromo={setAppliedPromo}
            promoError={promoError}
            isLoadingPromo={isLoadingPromo}
            handleApplyPromo={handleApplyPromo}
            onSubmit={handleCashPaymentSubmit}
            isSubmitting={isLoading}
            timeSurcharges={timeSurcharges}
            availableAddons={availableAddons}
            activeDiscounts={activeDiscounts}
          />
        </div>
      </div>
    </div>
  );
}
