"use client";

import { format } from "date-fns";
import {
  Banknote,
  Check,
  CheckCircle2,
  Clock,
  Heart,
  Image as ImageIcon,
  MapPin,
  Share2,
  Star,
  User2,
} from "lucide-react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { BookingCard } from "@/components/booking-card";
import { PackageGallery } from "@/components/package-gallery";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useDateFnsLocale } from "@/hooks/use-date-fns-locale";

const BookingModal = dynamic(
  () => import("@/components/booking-modal").then((mod) => mod.BookingModal),
  { ssr: false },
);

import { PackageReviews } from "@/components/package-reviews";
import { useCurrency } from "@/contexts/currency-context";
import type { AddonDB } from "@/lib/addons-service";
import { trackViewItem } from "@/lib/analytics";
import type { TimeSurcharge } from "@/lib/availability-service";
import type { DiscountDB } from "@/lib/discount-service";
import { extractPhotosCount } from "@/lib/features-parser";
import type { PackageDB } from "@/lib/packages-service";
import { getPackagePricing, matchActiveSurcharge } from "@/lib/pricing";
import { cn } from "@/lib/utils";
import type { AggregateRating, GoogleReview } from "@/types/reviews";

export interface PackageDetailsProps {
  packageData: PackageDB;
  aggregateRating: AggregateRating;
  studioGoogleRating?: AggregateRating;
  reviews: GoogleReview[];
  isFirstPartyReviews?: boolean;
  activeDiscounts: DiscountDB[] | null;
  timeSurcharges: TimeSurcharge[];
  availableAddons?: AddonDB[];
  whatsappNumber?: string;
}

export function PackageDetails({
  packageData,
  aggregateRating,
  studioGoogleRating,
  reviews,
  isFirstPartyReviews = false,
  activeDiscounts,
  timeSurcharges,
  availableAddons = [],
  whatsappNumber,
}: PackageDetailsProps) {
  const t = useTranslations("packages");
  const tReviews = useTranslations("reviews");
  const tui = useTranslations("ui");
  const tCheckout = useTranslations("checkout");
  const locale = useLocale();
  const { formatPrice, currency, convertPrice } = useCurrency();
  const router = useRouter();
  const dateFnsLocale = useDateFnsLocale();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [selectedTime, setSelectedTime] = useState<string | undefined>(
    undefined,
  );
  const [peopleCount, setPeopleCount] = useState<number>(1);
  const [selectedAddons, setSelectedAddons] = useState<string[]>([]);
  const [addonQuantities, setAddonQuantities] = useState<
    Record<string, number>
  >({});
  const [isSaved, setIsSaved] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [yieldMultiplier, setYieldMultiplier] = useState<number>(1.0);
  const [yieldReason, setYieldReason] = useState<string>("standard");
  const hasTrackedView = useRef(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("book") === "true") {
        setIsModalOpen(true);
      }
    }
  }, []);

  // Calculate surcharge if specific time is selected
  const activeSurcharge = matchActiveSurcharge(selectedTime, timeSurcharges);
  const surchargePercentage = activeSurcharge
    ? activeSurcharge.surcharge_percentage
    : 0;

  // Calculate generic unit pricing for display
  const basePrice = packageData ? Number(packageData.price) : 0;

  // Calculate full dynamic pricing including people count for the correct deposit logic
  const fullPricing = packageData
    ? getPackagePricing(
        packageData.slug as any,
        basePrice,
        activeDiscounts,
        null,
        selectedDate,
        peopleCount,
        undefined,
        undefined,
        surchargePercentage,
        yieldMultiplier,
        availableAddons,
        selectedAddons,
        packageData.is_per_person,
        addonQuantities,
      )
    : null;

  const displayPrice =
    packageData && fullPricing
      ? packageData.is_per_person && peopleCount > 0
        ? fullPricing.totalPrice / peopleCount
        : fullPricing.totalPrice
      : 0;

  const originalDisplayPrice =
    packageData && fullPricing
      ? packageData.is_per_person && peopleCount > 0
        ? fullPricing.originalPrice / peopleCount
        : fullPricing.originalPrice
      : 0;

  const pricing = {
    price: displayPrice,
    originalPrice: originalDisplayPrice,
    isDiscounted: fullPricing?.isDiscounted ?? false,
    discountPercentage: fullPricing?.appliedDiscountPercentage ?? 0,
    depositAmount: fullPricing?.depositAmount ?? 0,
    remainingAmount: fullPricing?.remainingAmount ?? 0,
  };

  const features = packageData
    ? packageData.features[locale] || packageData.features.en || []
    : [];
  const packageName = packageData
    ? packageData.title[locale] || packageData.title.en || packageData.slug
    : "";
  const packageDesc = packageData
    ? packageData.description[locale] || packageData.description.en || ""
    : "";
  const packageDur = packageData
    ? packageData.duration[locale] || packageData.duration.en || "1 Hour"
    : "1 Hour";
  const gallery = packageData
    ? packageData.gallery_images && packageData.gallery_images.length > 0
      ? packageData.gallery_images
      : packageData.cover_image
        ? [packageData.cover_image]
        : []
    : [];

  useEffect(() => {
    if (!packageData) return;
    if (!hasTrackedView.current) {
      hasTrackedView.current = true;
      trackViewItem(packageData.slug, packageName, pricing.price, "EUR");
    }
  }, [packageData, packageName, pricing.price]);

  useEffect(() => {
    if (!packageData) return;
    const savedPackages = JSON.parse(
      localStorage.getItem("saved_packages") || "[]",
    );
    setIsSaved(savedPackages.includes(packageData.slug));

    // Track visited packages for Hero personalization
    const visited = JSON.parse(
      localStorage.getItem("visited_packages") || "[]",
    );
    const updated = [
      { id: packageData.slug, timestamp: Date.now() },
      ...visited.filter((p: any) => p.id !== packageData.slug),
    ].slice(0, 4);
    localStorage.setItem("visited_packages", JSON.stringify(updated));
  }, [packageData]);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 40);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  if (!packageData || !fullPricing) return null;

  const toggleSave = () => {
    const savedPackages = JSON.parse(
      localStorage.getItem("saved_packages") || "[]",
    );
    let newSaved;
    if (isSaved) {
      newSaved = savedPackages.filter((id: string) => id !== packageData.slug);
      toast.success(tui("removed_from_saved"));
    } else {
      newSaved = [...savedPackages, packageData.slug];
      toast.success(tui("saved_to_favorites"));
    }
    localStorage.setItem("saved_packages", JSON.stringify(newSaved));
    setIsSaved(!isSaved);
  };

  const handleShare = async () => {
    const shareData = {
      title: packageName,
      text: packageDesc,
      url: window.location.href,
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(window.location.href);
        toast.success(tui("link_copied"));
      }
    } catch (err) {
      console.error("Error sharing:", err);
    }
  };

  return (
    <div className="flex flex-col bg-background">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 pt-3 pb-6 sm:py-6 lg:py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-y-4 sm:gap-y-6 md:gap-y-8 lg:gap-x-10 items-start">
          {/* --- UNIFIED RESPONSIVE HEADER (Single visible <h1> on both Mobile & Desktop) --- */}
          <div className="order-2 md:order-1 lg:col-span-12 lg:row-start-1">
            {/* Quiet Editorial Eyebrow (replaces 3-pill stack on mobile) */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] sm:text-[11px] font-medium uppercase tracking-widest text-muted-foreground mb-1.5 sm:mb-2.5">
              <span>{tui("professional_photographer")}</span>
              {packageData.is_popular && (
                <>
                  <span aria-hidden="true" className="text-border">
                    ·
                  </span>
                  <span className="text-primary">{tui("most_popular")}</span>
                </>
              )}
              {packageData.is_per_person && (
                <>
                  <span aria-hidden="true" className="text-border">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1 text-foreground">
                    <User2 className="h-3 w-3" aria-hidden="true" />
                    {t("per_person")}
                  </span>
                </>
              )}
            </div>

            <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3 md:gap-4">
              <div className="space-y-1.5 sm:space-y-2 max-w-4xl">
                <h1 className="text-[1.625rem] leading-[1.16] tracking-tight sm:text-3xl md:text-fluid-h1 font-serif font-normal text-foreground text-balance">
                  {packageName}
                </h1>
              </div>

              {/* Desktop Share & Save */}
              <div className="hidden md:flex items-center gap-2.5 shrink-0">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleShare}
                  className="h-10 rounded-full px-4 border-border/75"
                >
                  <Share2 className="h-4 w-4" aria-hidden="true" />
                  <span>{tui("share")}</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={toggleSave}
                  className="h-10 rounded-full px-4 border-border/75"
                >
                  <Heart
                    aria-hidden="true"
                    className={cn(
                      "h-4 w-4",
                      isSaved
                        ? "fill-primary text-primary"
                        : "text-muted-foreground",
                    )}
                  />
                  <span>{isSaved ? tui("saved") : tui("save")}</span>
                </Button>
              </div>
            </div>

            {/* Unified Desktop Hairline Spec Rail */}
            <div className="hidden md:flex flex-wrap items-center gap-x-4 gap-y-2 mt-5 pt-4 border-t border-border/60 text-sm text-muted-foreground tabular-nums">
              {pricing.isDiscounted && (
                <>
                  <Badge
                    variant="default"
                    className="bg-sale text-sale-foreground border border-sale/30 text-xs px-2.5 py-0.5 font-medium"
                  >
                    {tui("save_percentage", {
                      percentage: Math.round(pricing.discountPercentage * 100),
                    })}
                  </Badge>
                  <span aria-hidden="true" className="text-border">
                    ·
                  </span>
                </>
              )}
              {isFirstPartyReviews && aggregateRating.count > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      document
                        .getElementById("reviews")
                        ?.scrollIntoView({ behavior: "smooth" })
                    }
                    className="inline-flex items-center gap-1.5 text-foreground hover:text-primary transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  >
                    <Star
                      aria-hidden="true"
                      className="h-4 w-4 fill-primary text-primary"
                    />
                    <span className="font-semibold">
                      {aggregateRating.average.toFixed(1)}
                    </span>
                    <span className="text-muted-foreground underline underline-offset-4">
                      ({aggregateRating.count} {tReviews("total_reviews")})
                    </span>
                  </button>
                  <span aria-hidden="true" className="text-border">
                    ·
                  </span>
                </>
              )}
              <span className="inline-flex items-center gap-1.5">
                <Clock aria-hidden="true" className="h-4 w-4 text-primary/80" />
                <span>{packageDur}</span>
              </span>
              <span aria-hidden="true" className="text-border">
                ·
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ImageIcon
                  aria-hidden="true"
                  className="h-4 w-4 text-primary/80"
                />
                <span>
                  {extractPhotosCount(features)} {tui("photos")}
                </span>
              </span>
              <span aria-hidden="true" className="text-border">
                ·
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin
                  aria-hidden="true"
                  className="h-4 w-4 text-primary/80"
                />
                <span>
                  {packageData.locations || 1} {tui("locations")}
                </span>
              </span>
            </div>

            {/* Mobile Rating, Price & Unified 3-Col Hairline Metric Strip */}
            <div className="md:hidden space-y-3 mt-2.5">
              <div className="flex items-center justify-between gap-2 tabular-nums">
                <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1 min-w-0">
                  <span className="text-xs text-muted-foreground font-medium lowercase">
                    {packageData.is_per_person
                      ? t("per_person")
                      : t("starting_from")}
                  </span>
                  <div className="text-2xl sm:text-3xl font-serif font-medium text-foreground tracking-tight leading-none">
                    {formatPrice(pricing.price)}
                  </div>
                  {pricing.isDiscounted && (
                    <>
                      <span className="text-sm text-muted-foreground line-through font-normal">
                        {formatPrice(pricing.originalPrice)}
                      </span>
                      <Badge className="bg-sale text-sale-foreground border border-sale/30 text-[10px] px-1.5 py-0.5 font-semibold leading-none self-center tabular-nums">
                        -{Math.round(pricing.discountPercentage * 100)}%
                      </Badge>
                    </>
                  )}
                </div>

                {isFirstPartyReviews && aggregateRating.count > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      document
                        .getElementById("reviews")
                        ?.scrollIntoView({ behavior: "smooth" })
                    }
                    className="inline-flex items-center gap-1 min-h-11 px-1 -me-1 text-sm font-medium text-foreground hover:text-primary shrink-0 touch-manipulation"
                  >
                    <Star
                      aria-hidden="true"
                      className="h-3.5 w-3.5 fill-primary text-primary"
                    />
                    <span>{aggregateRating.average.toFixed(1)}</span>
                    <span className="text-xs text-muted-foreground underline underline-offset-4">
                      ({aggregateRating.count})
                    </span>
                  </button>
                )}
              </div>

              {/* Unified 3-Column Hairline Spec Strip (Mobile) */}
              <div className="grid grid-cols-3 divide-x divide-border/60 border-y border-border/60 py-2.5 tabular-nums">
                {[
                  { icon: Clock, label: tui("duration"), val: packageDur },
                  {
                    icon: ImageIcon,
                    label: tui("photos"),
                    val: extractPhotosCount(features),
                  },
                  {
                    icon: MapPin,
                    label: tui("locations"),
                    val: packageData.locations || 1,
                  },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="flex flex-col items-center justify-center text-center px-1.5 min-w-0"
                  >
                    <stat.icon
                      aria-hidden="true"
                      className="h-4 w-4 text-primary/80 mb-1 shrink-0"
                    />
                    <span className="text-sm font-medium text-foreground leading-tight break-words">
                      {stat.val}
                    </span>
                    <span className="text-[11px] text-muted-foreground leading-tight mt-0.5">
                      {stat.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* --- GALLERY (Mobile: top / Desktop: left 8 cols below header) --- */}
          <div className="order-1 md:order-2 lg:col-start-1 lg:col-span-8 lg:row-start-2">
            <PackageGallery
              packageSlug={packageData.slug}
              images={gallery}
              alt={packageName}
              onShare={handleShare}
              onFavorite={toggleSave}
              onBack={() => router.back()}
              isFavorite={isSaved}
              videoUrl={packageData.video_url}
            />
          </div>

          {/* --- SHARED DESCRIPTION & WHAT TO EXPECT (Left 8 cols; precedes sidebar in DOM for reading order & SEO) --- */}
          <div className="order-3 lg:col-start-1 lg:col-span-8 lg:row-start-3 space-y-8">
            <div className="prose prose-slate dark:prose-invert max-w-none space-y-4">
              {packageDesc
                .split(/\n{2,}/)
                .map((block) => block.trim())
                .filter(Boolean)
                .map((block, index) => {
                  if (index === 0) {
                    return (
                      <p
                        // biome-ignore lint/suspicious/noArrayIndexKey: Static description paragraphs
                        key={index}
                        className="text-base sm:text-xl text-foreground/85 leading-relaxed border-s-2 border-primary/50 ps-4 sm:ps-6 py-1"
                      >
                        {block}
                      </p>
                    );
                  }
                  const isSectionHeading =
                    block.length <= 90 &&
                    (block.endsWith(":") || block.startsWith("## "));
                  if (isSectionHeading) {
                    return (
                      <h2
                        key={index}
                        className="text-xl sm:text-2xl font-serif font-normal text-foreground tracking-tight pt-3 mb-1"
                      >
                        {block.replace(/^##\s+/, "").replace(/:$/, "")}
                      </h2>
                    );
                  }
                  return (
                    <p
                      key={index}
                      className="text-base sm:text-lg text-muted-foreground/95 leading-relaxed whitespace-pre-line"
                    >
                      {block}
                    </p>
                  );
                })}
            </div>

            <div className="space-y-6 border-t border-border/60 pt-8">
              <h2 className="text-fluid-h2 font-serif font-normal text-foreground text-balance">
                {tui("what_to_expect")}
              </h2>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-y-4 sm:gap-y-5 gap-x-8 sm:gap-x-12">
                {features.map((feature, index) => (
                  <li
                    // biome-ignore lint/suspicious/noArrayIndexKey: Static feature list
                    key={index}
                    className="flex items-start gap-3 sm:gap-3.5 group"
                  >
                    <div className="mt-1 bg-primary/10 p-1.5 rounded-full group-hover:bg-primary/20 transition-colors shrink-0">
                      <Check
                        aria-hidden="true"
                        className="h-3.5 w-3.5 text-primary stroke-[2.75]"
                      />
                    </div>
                    <span className="text-base font-normal text-foreground/90 leading-snug">
                      {feature}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* --- DESKTOP STICKY BOOKING CARD (Right 4 cols spanning Gallery + Description) --- */}
          <aside
            aria-label={tui("book_package")}
            className="hidden lg:block lg:col-start-9 lg:col-span-4 lg:row-start-2 lg:row-span-2 lg:sticky lg:top-20"
          >
            <h2 className="sr-only">
              {tui("book_package")}: {packageName}
            </h2>
            <BookingCard
              idPrefix="desktop-"
              packageId={packageData.slug as any}
              packageDisplayName={packageName}
              basePrice={basePrice}
              pricing={{
                price: pricing.price,
                isDiscounted: pricing.isDiscounted,
                discountPercentage: pricing.discountPercentage,
                depositAmount: fullPricing.depositAmount,
                remainingAmount: fullPricing.remainingAmount,
                originalPrice: pricing.originalPrice,
              }}
              displayPrice={displayPrice}
              selectedDate={selectedDate}
              setSelectedDate={setSelectedDate}
              selectedTime={selectedTime}
              setSelectedTime={setSelectedTime}
              peopleCount={peopleCount}
              setPeopleCount={setPeopleCount}
              dateFnsLocale={dateFnsLocale}
              tCheckout={tCheckout}
              t={t}
              packageDuration={packageDur}
              isPerPerson={packageData.is_per_person}
              onCheckAvailability={() => {
                // add_to_cart fires once from BookingModal on open
                setIsModalOpen(true);
              }}
              activeDiscounts={activeDiscounts}
              timeSurcharges={timeSurcharges}
              availableAddons={availableAddons}
              whatsappNumber={whatsappNumber}
              selectedAddons={selectedAddons}
              setSelectedAddons={setSelectedAddons}
              addonQuantities={addonQuantities}
              setAddonQuantities={setAddonQuantities}
              onYieldChange={(multiplier, reason) => {
                setYieldMultiplier(multiplier);
                setYieldReason(reason);
              }}
              yieldReason={yieldReason}
            />
          </aside>
        </div>
      </div>

      <BookingModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        selectedPackage={packageData.slug as any}
        basePrice={basePrice}
        packageDisplayName={packageName}
        initialDate={
          selectedDate ? format(selectedDate, "yyyy-MM-dd") : undefined
        }
        initialTime={selectedTime}
        initialPeopleCount={peopleCount}
        packageDuration={packageDur}
        packageLocations={packageData.locations || 1}
        packageFeatures={features}
        packagePhotos={
          extractPhotosCount(features) ||
          packageData.gallery_images?.length ||
          15
        }
        isPerPerson={packageData.is_per_person}
        activeDiscounts={activeDiscounts}
        timeSurcharges={timeSurcharges}
        whatsappNumber={whatsappNumber}
        yieldMultiplier={yieldMultiplier}
        yieldReason={yieldReason}
        availableAddons={availableAddons}
        initialSelectedAddons={selectedAddons}
        initialAddonQuantities={addonQuantities}
      />

      {/* Existing Sticky Bottom Bar for Mobile (Hidden on Desktop) */}
      {/* Mobile Sticky Booking Interface */}
      <div
        className="lg:hidden fixed inset-x-0 z-40 bg-background/95 backdrop-blur-xl supports-[backdrop-filter]:bg-background/80 border-t shadow-[0_-10px_40px_rgba(0,0,0,0.1)] transition-[bottom] duration-300"
        style={{ bottom: "var(--cookie-banner-height, 0px)" }}
      >
        {/* Info Rows - Collapsible on Scroll (CSS Grid row collapse) */}
        <div
          className={cn(
            "grid transition-[grid-template-rows,opacity] duration-200 ease-out border-b border-border/60",
            isScrolled
              ? "grid-rows-[0fr] opacity-0 border-none"
              : "grid-rows-[1fr] opacity-100",
          )}
        >
          <div className="overflow-hidden">
            <div className="flex items-center justify-between gap-2 px-4 py-1.5 text-[11px] sm:text-xs font-medium text-foreground">
              <span className="flex items-center gap-1.5 min-w-0">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-success" />
                <span className="truncate">
                  {tCheckout("cancellation.title")}
                </span>
              </span>
              <span className="flex items-center gap-1.5 min-w-0">
                <Banknote className="h-3.5 w-3.5 shrink-0 text-primary" />
                <span className="truncate">
                  {tCheckout("payment_methods.cash")}
                </span>
              </span>
            </div>
          </div>
        </div>

        {/* Action Bar */}
        <div className="px-4 pt-2 flex items-center justify-between gap-3 pb-[calc(0.625rem+env(safe-area-inset-bottom))]">
          <div className="flex flex-col min-w-0 tabular-nums">
            <span className="text-[11px] font-medium text-muted-foreground lowercase leading-tight">
              {packageData.is_per_person ? t("per_person") : t("starting_from")}
            </span>
            <div className="flex items-baseline gap-1.5 flex-wrap">
              <span className="text-2xl font-serif font-medium text-foreground leading-tight">
                {formatPrice(pricing.price)}
              </span>
              {pricing.isDiscounted && (
                <span className="text-xs sm:text-sm line-through text-muted-foreground font-normal opacity-75">
                  {formatPrice(pricing.originalPrice)}
                </span>
              )}
            </div>
          </div>
          <Button
            size="lg"
            className="flex-1 max-w-[200px] min-h-12 h-12 px-5 rounded-full text-sm font-semibold shadow-[var(--shadow-sm)] touch-manipulation"
            onClick={() => {
              // add_to_cart fires once from BookingModal on open
              setIsModalOpen(true);
            }}
          >
            {tui("book_package")}
          </Button>
        </div>
      </div>

      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <PackageReviews
          reviews={reviews}
          aggregateRating={aggregateRating}
          studioGoogleRating={studioGoogleRating}
          isFirstPartyReviews={isFirstPartyReviews}
        />
      </div>
    </div>
  );
}
