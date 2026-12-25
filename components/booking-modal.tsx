"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { format } from "date-fns";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  Clock,
  User2,
  X,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { type UseFormReturn, useForm } from "react-hook-form";
import PhoneInput from "react-phone-number-input";
import { useDateFnsLocale } from "@/hooks/use-date-fns-locale";
import "react-phone-number-input/style.css";
import { useYandexMetrica } from "@/components/analytics/yandex-metrica";
import { BookingCard } from "@/components/booking-card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useCurrency } from "@/contexts/currency-context";
import type { AddonDB } from "@/lib/addons-service";
import {
  saveUserDataForAdvancedMatching,
  syncFacebookAdvancedMatching,
  trackLead,
  trackPackageAddToCart,
} from "@/lib/analytics";
import type { TimeSurcharge } from "@/lib/availability-service";
import { getLocalizedCheckoutPath } from "@/lib/core-page-slugs";
import type { DiscountDB } from "@/lib/discount-service";
import { getPackagePricing, matchActiveSurcharge } from "@/lib/pricing";
import { cn } from "@/lib/utils";
import type { BookingFormData } from "@/lib/validations";
import { createBookingSchema } from "@/lib/validations";

interface BookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedPackage: string | null;
  basePrice: number; // dynamically supplied from caller
  packageDisplayName: string; // dynamically supplied from caller
  initialDate?: string;
  initialTime?: string;
  initialPeopleCount?: number;
  packageDuration: string | number;
  packageLocations: number | string;
  packageFeatures: string[];
  packagePhotos: number | string;
  isPerPerson: boolean;
  activeDiscounts: DiscountDB[] | null;
  timeSurcharges?: TimeSurcharge[];
  whatsappNumber?: string;
  yieldMultiplier?: number;
  yieldReason?: string;
  availableAddons?: AddonDB[];
  initialSelectedAddons?: string[];
  initialAddonQuantities?: Record<string, number>;
}

// Parse YYYY-MM-DD in local timezone to avoid UTC off-by-one day shifts
const parseLocalDate = (dateStr?: string): Date | undefined => {
  if (!dateStr) return undefined;
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return undefined;
  return new Date(y, m - 1, d);
};

// Generate time slots from 6 AM to 6 PM
const generateTimeSlots = () => {
  const slots = [];
  for (let hour = 6; hour <= 20; hour++) {
    slots.push(`${hour.toString().padStart(2, "0")}:00`);
    slots.push(`${hour.toString().padStart(2, "0")}:30`);
  }
  return slots;
};

const _timeSlots = generateTimeSlots();

interface BookingModalFormContentProps {
  form: UseFormReturn<BookingFormData>;
  handleSubmit: (e?: React.BaseSyntheticEvent) => Promise<void>;
  t: (key: string) => string;
  tplaceholders: (key: string) => string;
}

function BookingModalFormContent({
  form,
  handleSubmit,
  t,
  tplaceholders,
}: BookingModalFormContentProps) {
  return (
    <div className="max-w-5xl mx-auto w-full">
      <Form {...form}>
        <form
          onSubmit={handleSubmit}
          className="space-y-8"
          toolname="complete_photoshoot_reservation"
          tooldescription="Enter customer contact details and special notes to proceed to checkout for the selected Istanbul photoshoot package."
        >
          {/* Customer Details Section */}
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="customerName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-bold uppercase text-muted-foreground tracking-wide">
                      {t("form.name")}
                    </FormLabel>
                    <FormControl>
                      <Input
                        className="h-12 text-base sm:text-sm rounded-xl bg-muted/40 border-none focus:bg-background focus:ring-1 focus:ring-primary/30 transition-[background-color,box-shadow]"
                        placeholder={tplaceholders("enter_full_name")}
                        toolparamdescription="Customer's full name for the photoshoot reservation"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className="text-xs" />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="customerEmail"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-bold uppercase text-muted-foreground tracking-wide">
                      {t("form.email")}
                    </FormLabel>
                    <FormControl>
                      <Input
                        className="h-12 text-base sm:text-sm rounded-xl bg-muted/40 border-none focus:bg-background focus:ring-1 focus:ring-primary/30 transition-[background-color,box-shadow]"
                        type="email"
                        placeholder={tplaceholders("enter_email")}
                        toolparamdescription="Customer's email address for booking confirmation and photo delivery"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className="text-xs" />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="customerPhone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-bold uppercase text-muted-foreground tracking-wide">
                    {t("form.phone")}
                  </FormLabel>
                  <FormControl>
                    <PhoneInput
                      value={field.value}
                      onChange={field.onChange}
                      defaultCountry="TR"
                      placeholder={tplaceholders("phone_number")}
                      numberInputProps={{
                        name: "customerPhone",
                        toolparamdescription:
                          "Customer's WhatsApp or mobile phone number with country code",
                      }}
                      countrySelectProps={{
                        name: "customerPhoneCountry",
                        toolparamdescription:
                          "Country ISO code for customer phone number",
                      }}
                      className="flex h-12 w-full rounded-xl bg-muted/40 border-none focus-within:bg-background focus-within:ring-1 focus-within:ring-primary/30 focus-within:ring-offset-0 transition-[background-color,box-shadow] font-medium px-4"
                    />
                  </FormControl>
                  <FormMessage className="text-[11px]" />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-bold uppercase text-muted-foreground tracking-wide">
                    {t("form.notes")}
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder={tplaceholders("special_requests")}
                      toolparamdescription="Optional special requests, preferred locations, or outfit notes for the photographer"
                      className="min-h-[100px] text-base sm:text-sm rounded-xl bg-muted/40 border-none focus:bg-background focus:ring-1 focus:ring-primary/30 transition-[background-color,box-shadow] resize-none"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage className="text-[11px]" />
                </FormItem>
              )}
            />
          </div>
        </form>
      </Form>
    </div>
  );
}

export function BookingModal({
  isOpen,
  onClose,
  selectedPackage,
  basePrice,
  packageDisplayName,
  initialDate,
  initialTime,
  initialPeopleCount = 1,
  packageDuration,
  packageLocations,
  packageFeatures,
  packagePhotos,
  isPerPerson,
  activeDiscounts,
  timeSurcharges,
  whatsappNumber,
  yieldMultiplier = 1.0,
  yieldReason = "standard",
  availableAddons = [],
  initialSelectedAddons = [],
  initialAddonQuantities = {},
}: BookingModalProps) {
  const locale = useLocale();
  const { formatPrice, rate } = useCurrency();
  const router = useRouter();
  const searchParams = useSearchParams();
  const t = useTranslations("checkout");
  const tPackages = useTranslations("packages");
  const _tui = useTranslations("ui");
  const tplaceholders = useTranslations("placeholders");
  const tValidation = useTranslations("validation");

  const [_showTimeSelection, setShowTimeSelection] = useState(false);
  const [peopleCount, setPeopleCount] = useState<number>(1);
  const [isNavigating, setIsNavigating] = useState(false);
  const hasTrackedOpen = useRef(false);

  const [localYieldMultiplier, setLocalYieldMultiplier] =
    useState(yieldMultiplier);
  const [localYieldReason, setLocalYieldReason] = useState(yieldReason);

  useEffect(() => {
    setLocalYieldMultiplier(yieldMultiplier);
    setLocalYieldReason(yieldReason);
  }, [yieldMultiplier, yieldReason]);

  // Get the appropriate date-fns locale
  const dateFnsLocale = useDateFnsLocale();

  // Create schema with translations
  const bookingSchemaWithTranslations = createBookingSchema(tValidation);
  const { trackBookingStart, trackPackageView } = useYandexMetrica();
  const [step, setStep] = useState<"selection" | "details" | "summary">(
    "details",
  );

  // Custom hook logic for < 1024px (tablet & mobile) because Tailwind 'lg' breakpoint is 1024px.
  // The inline booking card is hidden below 1024px, so we must show the selection step in the modal.
  const [isTabletOrMobile, setIsTabletOrMobile] = useState(false);

  useEffect(() => {
    const checkSize = () => setIsTabletOrMobile(window.innerWidth < 1024);
    checkSize();
    window.addEventListener("resize", checkSize);
    return () => window.removeEventListener("resize", checkSize);
  }, []);

  // Set initial step for mobile/tablet
  useEffect(() => {
    if (isOpen && isTabletOrMobile) {
      // Start at selection for clarity since inline selection was hidden
      setStep("selection");
    } else if (isOpen) {
      setStep("details");
    }
  }, [isOpen, isTabletOrMobile]);

  const form = useForm<BookingFormData>({
    resolver: zodResolver(bookingSchemaWithTranslations),
    defaultValues: {
      packageId: selectedPackage || "",
      customerName: "",
      customerEmail: "",
      customerPhone: "",
      bookingDate: initialDate || "",
      bookingTime: initialTime || "",
      notes: "",
      totalAmount: 0,
      peopleCount: initialPeopleCount || 1,
      selectedAddons: initialSelectedAddons,
      addonQuantities: initialAddonQuantities,
    },
  });

  const [selectedAddons, setSelectedAddons] = useState<string[]>(
    initialSelectedAddons,
  );
  const [addonQuantities, setAddonQuantities] = useState<
    Record<string, number>
  >(initialAddonQuantities);

  // Sync initial props when modal opens or props change
  useEffect(() => {
    if (isOpen) {
      if (initialDate) {
        form.setValue("bookingDate", initialDate);
        setShowTimeSelection(true);
      }
      if (initialTime) {
        form.setValue("bookingTime", initialTime);
      }
      if (initialPeopleCount) {
        form.setValue("peopleCount", initialPeopleCount);
        setPeopleCount(initialPeopleCount);
      }
      if (selectedPackage) {
        form.setValue("packageId", selectedPackage);
      }
      setSelectedAddons(initialSelectedAddons);
      form.setValue("selectedAddons", initialSelectedAddons);
      setAddonQuantities(initialAddonQuantities || {});
      form.setValue("addonQuantities", initialAddonQuantities || {});
    }
  }, [
    isOpen,
    initialDate,
    initialTime,
    initialPeopleCount,
    selectedPackage,
    form,
    initialSelectedAddons,
    initialAddonQuantities,
  ]);

  // Update form values when selectedPackage changes
  // Calculate pricing based on selected package and date
  const [pricing, setPricing] = useState<{
    totalPrice: number;
    originalPrice: number;
    isDiscounted: boolean;
    discountPercentage: number;
    depositAmount: number;
    remainingAmount: number;
  } | null>(null);

  const watchedBookingDate = form.watch("bookingDate");
  const watchedBookingTime = form.watch("bookingTime");

  // Update pricing when package or date changes
  useEffect(() => {
    if (selectedPackage) {
      form.setValue("packageId", selectedPackage);
      const dateValue = watchedBookingDate;

      // Use people count for packages with per-person pricing, undefined for others
      const _count = isPerPerson ? peopleCount : undefined;
      const tValue = watchedBookingTime;
      const activeSurcharge = matchActiveSurcharge(tValue, timeSurcharges);
      const surchargePercentage = activeSurcharge
        ? activeSurcharge.surcharge_percentage
        : 0;

      const priceBreakdown = getPackagePricing(
        selectedPackage,
        basePrice, // Passed from parent
        activeDiscounts,
        null,
        dateValue,
        peopleCount,
        undefined,
        undefined,
        surchargePercentage,
        localYieldMultiplier,
        availableAddons,
        selectedAddons,
        isPerPerson,
        addonQuantities,
      );

      setPricing({
        totalPrice: priceBreakdown.totalPrice,
        originalPrice: priceBreakdown.originalPrice,
        isDiscounted: priceBreakdown.isDiscounted,
        discountPercentage: priceBreakdown.appliedDiscountPercentage,
        depositAmount: priceBreakdown.depositAmount,
        remainingAmount: priceBreakdown.remainingAmount,
      });

      form.setValue("totalAmount", priceBreakdown.totalPrice); // Full price is stored in form

      // Set peopleCount for per-person packages
      if (isPerPerson) {
        form.setValue("peopleCount", peopleCount);
      }
    }
  }, [
    selectedPackage,
    watchedBookingDate,
    watchedBookingTime,
    peopleCount,
    selectedAddons,
    addonQuantities,
    form,
    availableAddons,
    basePrice,
    timeSurcharges,
    localYieldMultiplier,
    isPerPerson,
    activeDiscounts,
  ]); // Watch date, time, peopleCount, and addons changes

  const packageInfo =
    selectedPackage && basePrice
      ? {
          name: packageDisplayName || tPackages(`${selectedPackage}.title`), // Fallback just in case
          price: pricing?.totalPrice || basePrice,
          originalPrice: pricing?.originalPrice || basePrice,
          isDiscounted: pricing?.isDiscounted || false,
          discountPercentage: pricing?.discountPercentage || 0,
          depositAmount: pricing?.depositAmount || 0,
          remainingAmount: pricing?.remainingAmount || 0,
          duration: packageDuration,
          photos: packagePhotos,
          locations: packageLocations,
          features: packageFeatures,
        }
      : null;

  // Track package view when modal opens
  useEffect(() => {
    if (!isOpen) {
      hasTrackedOpen.current = false;
    } else if (
      isOpen &&
      selectedPackage &&
      packageInfo &&
      !hasTrackedOpen.current
    ) {
      hasTrackedOpen.current = true;
      trackPackageView(selectedPackage);
      trackPackageAddToCart(
        selectedPackage,
        packageInfo.name,
        packageInfo.price,
        "EUR",
        undefined,
        localYieldReason,
      );
    }
  }, [
    isOpen,
    selectedPackage,
    packageInfo,
    trackPackageView,
    localYieldReason,
  ]);

  const handleSubmit = form.handleSubmit(
    async (data) => {
      // Track lead conversion - user filled booking form
      if (selectedPackage && packageInfo) {
        // Save user data for advanced matching (Lead/Purchase Enhanced Conversions)
        const nameParts = data.customerName.split(" ");
        const amUserData = {
          email: data.customerEmail,
          phone: data.customerPhone,
          firstName: nameParts[0],
          lastName: nameParts.length > 1 ? nameParts.slice(1).join(" ") : "",
        };
        saveUserDataForAdvancedMatching(amUserData);
        await syncFacebookAdvancedMatching(amUserData);

        // GA4 Lead Event
        trackLead(
          selectedPackage,
          packageInfo.name,
          packageInfo.price,
          "EUR",
          undefined,
          localYieldReason,
        );

        // Track Booking Start Event
        trackBookingStart(selectedPackage);

        // Save to Leads Table as 'abandoned_booking' (in case they don't finish checkout)
        fetch("/api/leads", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            firstName: nameParts[0],
            lastName: nameParts.length > 1 ? nameParts.slice(1).join(" ") : "",
            email: data.customerEmail,
            phone: data.customerPhone,
            leadSource: "booking_started",
            rawData: {
              packageId: selectedPackage,
              packageName: packageInfo.name,
              price: packageInfo.price,
              bookingDate: data.bookingDate
                ? format(
                    parseLocalDate(data.bookingDate) ||
                      new Date(data.bookingDate),
                    "yyyy-MM-dd",
                  )
                : "",
              bookingTime: data.bookingTime,
              locale: locale,
            },
          }),
        }).catch((e) => console.error("Failed to save lead:", e));

        // Note: InitiateCheckout is handled exclusively by checkout-form.tsx to prevent duplication

        try {
          setIsNavigating(true);

          const draftResponse = await fetch("/api/booking/create-draft", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ...data,
              totalAmount: pricing?.totalPrice || basePrice,
              selectedAddons,
              addonQuantities,
              locale,
            }),
          });

          const draftResult = await draftResponse.json();
          const extraInfo = {
            isPerPerson,
            activeDiscounts,
            packageDisplayName,
            packageDuration,
            packagePhotos,
            packageLocations,
            packageFeatures: packageFeatures || [],
            yieldMultiplier: localYieldMultiplier,
            yieldReason: localYieldReason,
          };
          const bookingDataToStore = draftResult.bookingId
            ? {
                ...data,
                ...extraInfo,
                totalAmount: pricing?.totalPrice || basePrice,
                basePrice,
                originalPrice: pricing?.originalPrice,
                bookingId: draftResult.bookingId,
                draftToken: draftResult.token,
                selectedAddons,
                addonQuantities,
              }
            : {
                ...data,
                ...extraInfo,
                totalAmount: pricing?.totalPrice || basePrice,
                basePrice,
                originalPrice: pricing?.originalPrice,
                selectedAddons,
                addonQuantities,
              };

          sessionStorage.setItem(
            "bookingData",
            JSON.stringify(bookingDataToStore),
          );

          form.reset();
          onClose();
          const checkoutParams = new URLSearchParams();
          if (draftResult.bookingId) {
            checkoutParams.set("bookingId", String(draftResult.bookingId));
          }
          if (draftResult.token) {
            checkoutParams.set("token", String(draftResult.token));
          }
          if (data.packageId) {
            checkoutParams.set("package", data.packageId);
          }
          const coupon = searchParams.get("coupon");
          if (coupon) {
            checkoutParams.set("coupon", coupon);
          }
          const qs = checkoutParams.toString();
          router.push(
            `/${locale}${getLocalizedCheckoutPath(locale)}${qs ? `?${qs}` : ""}`,
          );
        } catch (e) {
          console.error("Draft creation error:", e);
          sessionStorage.setItem(
            "bookingData",
            JSON.stringify({
              ...data,
              isPerPerson,
              activeDiscounts,
              packageDisplayName,
              packageDuration,
              packagePhotos,
              packageLocations,
              packageFeatures: packageFeatures || [],
              yieldMultiplier: localYieldMultiplier,
              yieldReason: localYieldReason,
              totalAmount: pricing?.totalPrice || basePrice,
              selectedAddons,
              addonQuantities,
              basePrice,
              originalPrice: pricing?.originalPrice,
            }),
          );
          form.reset();
          onClose();
          const checkoutParams = new URLSearchParams();
          if (data.packageId) {
            checkoutParams.set("package", data.packageId);
          }
          const coupon = searchParams.get("coupon");
          if (coupon) {
            checkoutParams.set("coupon", coupon);
          }
          const qs = checkoutParams.toString();
          router.push(
            `/${locale}${getLocalizedCheckoutPath(locale)}${qs ? `?${qs}` : ""}`,
          );
        } finally {
          setIsNavigating(false);
        }
      }
    },
    (errors) => {
      // Form validation errors
      console.error(errors);
    },
  );

  const handleClose = () => {
    form.reset();
    setShowTimeSelection(false);
    setIsNavigating(false);
    onClose();
  };

  if (!selectedPackage || !packageInfo) {
    return null;
  }

  // Using isTabletOrMobile to render the Selection Sheet for both mobile and tablet (< 1024px)
  if (isTabletOrMobile) {
    const selectedLocalDate = parseLocalDate(watchedBookingDate);

    return (
      <Sheet open={isOpen} onOpenChange={handleClose}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="h-[100dvh] w-screen p-0 flex flex-col rounded-none border-none inset-0"
        >
          <SheetHeader className="px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 border-b shrink-0 flex flex-row items-center justify-between gap-2 bg-background">
            <div className="w-11 shrink-0 flex items-center justify-start">
              {step === "details" && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Back to date & time"
                  onClick={() => setStep("selection")}
                  className="h-11 w-11 rounded-full bg-secondary/70 hover:bg-secondary text-foreground touch-manipulation"
                >
                  <ChevronLeft className="h-5 w-5 rtl:rotate-180" />
                </Button>
              )}
            </div>

            <div className="flex-1 min-w-0 text-center">
              <SheetTitle className="text-sm font-semibold text-foreground truncate">
                {packageInfo.name}
              </SheetTitle>
              <p className="text-[11px] font-medium text-muted-foreground tracking-wide">
                {step === "details"
                  ? `${t("booking_details")} · 2/2`
                  : `${t("form.date_time")} · 1/2`}
              </p>
              <SheetDescription className="sr-only">
                {step === "details"
                  ? t("modal_description")
                  : t("form.select_booking_details")}{" "}
                {packageInfo.name}
              </SheetDescription>
            </div>

            <div className="w-11 shrink-0 flex items-center justify-end">
              <SheetClose
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Close"
                    className="h-11 w-11 rounded-full bg-secondary/70 hover:bg-secondary text-foreground touch-manipulation"
                  />
                }
              >
                <X className="h-5 w-5" />
              </SheetClose>
            </div>
          </SheetHeader>

          <div
            className={cn(
              "flex-1 overflow-y-auto overscroll-contain",
              step === "selection"
                ? "pb-[calc(1rem+env(safe-area-inset-bottom))]"
                : "p-4 sm:p-6 space-y-5",
            )}
          >
            {step === "selection" ? (
              <div className="animate-in fade-in slide-in-from-bottom-2 duration-200">
                <BookingCard
                  idPrefix="modal-"
                  packageId={selectedPackage}
                  packageDisplayName={packageDisplayName}
                  basePrice={basePrice}
                  pricing={{
                    price: isPerPerson
                      ? packageInfo.price / (peopleCount || 1)
                      : packageInfo.price,
                    isDiscounted: packageInfo.isDiscounted,
                    discountPercentage: packageInfo.discountPercentage,
                    depositAmount: packageInfo.depositAmount,
                    remainingAmount: packageInfo.remainingAmount,
                    originalPrice: isPerPerson
                      ? packageInfo.originalPrice / (peopleCount || 1)
                      : packageInfo.originalPrice,
                  }}
                  displayPrice={
                    isPerPerson
                      ? packageInfo.price / (peopleCount || 1)
                      : packageInfo.price
                  }
                  selectedDate={selectedLocalDate}
                  setSelectedDate={(date) =>
                    form.setValue(
                      "bookingDate",
                      date ? format(date, "yyyy-MM-dd") : "",
                    )
                  }
                  selectedTime={watchedBookingTime}
                  setSelectedTime={(time) =>
                    form.setValue("bookingTime", time || "")
                  }
                  peopleCount={peopleCount}
                  setPeopleCount={setPeopleCount}
                  dateFnsLocale={dateFnsLocale}
                  tCheckout={t}
                  t={tPackages}
                  packageDuration={String(packageInfo.duration)}
                  isPerPerson={isPerPerson}
                  onCheckAvailability={() => setStep("details")}
                  isFlat={true}
                  activeDiscounts={activeDiscounts}
                  timeSurcharges={timeSurcharges}
                  isInsideModal={true}
                  whatsappNumber={whatsappNumber}
                  yieldReason={localYieldReason}
                  availableAddons={availableAddons}
                  selectedAddons={selectedAddons}
                  setSelectedAddons={setSelectedAddons}
                  addonQuantities={addonQuantities}
                  setAddonQuantities={setAddonQuantities}
                  onYieldChange={(multiplier, reason) => {
                    setLocalYieldMultiplier(multiplier);
                    setLocalYieldReason(reason);
                  }}
                />
              </div>
            ) : (
              <div className="animate-in fade-in slide-in-from-right-2 duration-200 space-y-5">
                {/* Compact Selected Summary Strip (tap to edit date/time) */}
                <button
                  type="button"
                  onClick={() => setStep("selection")}
                  className="w-full flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-muted/35 px-3.5 py-2.5 text-start transition-colors hover:bg-muted/60 touch-manipulation"
                >
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-foreground min-w-0">
                    {selectedLocalDate && (
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarIcon
                          className="h-3.5 w-3.5 text-primary shrink-0"
                          aria-hidden="true"
                        />
                        <span>
                          {format(selectedLocalDate, "PP", {
                            locale: dateFnsLocale,
                          })}
                        </span>
                      </span>
                    )}
                    {watchedBookingTime && (
                      <span className="inline-flex items-center gap-1.5 tabular-nums">
                        <Clock
                          className="h-3.5 w-3.5 text-primary shrink-0"
                          aria-hidden="true"
                        />
                        <span>{watchedBookingTime}</span>
                      </span>
                    )}
                    {isPerPerson && (
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <User2
                          className="h-3.5 w-3.5 text-primary shrink-0"
                          aria-hidden="true"
                        />
                        <span>{peopleCount}</span>
                      </span>
                    )}
                  </div>
                  <span className="text-sm font-serif font-semibold text-foreground shrink-0 tabular-nums">
                    {formatPrice(packageInfo.price)}
                  </span>
                </button>

                <BookingModalFormContent
                  form={form}
                  handleSubmit={handleSubmit}
                  t={t}
                  tplaceholders={tplaceholders}
                />
              </div>
            )}
          </div>

          {step !== "selection" && (
            <div className="shrink-0 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] bg-background border-t shadow-[0_-4px_10px_rgba(0,0,0,0.05)]">
              <div className="max-w-md mx-auto flex items-center justify-center gap-3">
                <Button
                  type="submit"
                  size="lg"
                  className="h-12 px-6 text-base font-semibold w-full rounded-full touch-manipulation"
                  onClick={handleSubmit}
                  disabled={isNavigating || form.formState.isSubmitting}
                >
                  {isNavigating || form.formState.isSubmitting ? (
                    <Spinner className="h-5 w-5 animate-spin" />
                  ) : (
                    t("buttons.complete_booking")
                  )}
                </Button>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent
        className="sm:max-w-xl w-full h-[92vh] md:h-[85vh] p-0 overflow-hidden flex flex-col gap-0 max-md:fixed max-md:inset-0 max-md:h-[100dvh] max-md:w-screen max-md:max-w-none max-md:rounded-none max-md:border-none max-md:translate-x-0 max-md:translate-y-0"
        showCloseButton={true}
      >
        <DialogHeader className="px-6 py-8 border-b bg-background text-center flex flex-col items-center justify-center">
          <span className="text-xs font-medium text-muted-foreground tracking-wide">
            {t("booking_details")}
          </span>
          <DialogTitle className="text-2xl sm:text-3xl font-serif font-normal leading-tight text-foreground tracking-tight mt-2 px-8">
            {packageDisplayName}
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto p-6 bg-muted/5">
          <BookingModalFormContent
            form={form}
            handleSubmit={handleSubmit}
            t={t}
            tplaceholders={tplaceholders}
          />
        </div>

        <DialogFooter className="p-6 border-t bg-background shadow-[0_-4px_10px_rgba(0,0,0,0.03)] flex flex-row items-center justify-center gap-4">
          <Button
            type="submit"
            className="h-12 sm:h-14 px-8 text-sm sm:text-base font-semibold tracking-wide w-full max-w-md"
            onClick={handleSubmit}
            disabled={isNavigating || form.formState.isSubmitting}
          >
            {isNavigating || form.formState.isSubmitting ? (
              <Spinner className="h-5 w-5 animate-spin" />
            ) : (
              t("buttons.complete_booking")
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
