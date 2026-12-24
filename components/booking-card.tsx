"use client";
import { RiWhatsappLine as WhatsAppIcon } from "@remixicon/react";
import { format } from "date-fns";
import {
  Banknote,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronDown,
  Clock,
  MinusCircle,
  PlusCircle,
  Sun,
  Sunrise,
  Sunset,
  User2,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCurrency } from "@/contexts/currency-context";
import { useIsMobile } from "@/hooks/use-mobile";
import type { AddonDB } from "@/lib/addons-service";
import { trackContact, trackSchedule, trackSearch } from "@/lib/analytics";
import type { TimeSurcharge } from "@/lib/availability-service";
import type { DiscountDB } from "@/lib/discount-service";
import { matchActiveSurcharge } from "@/lib/pricing";
import { cn } from "@/lib/utils";
import type { PackageId } from "@/lib/validations";

interface BookingCardProps {
  packageId: PackageId;
  packageDisplayName: string;
  basePrice: number;
  pricing: {
    price: number;
    isDiscounted: boolean;
    discountPercentage: number;
    depositAmount: number;
    remainingAmount: number;
    originalPrice?: number;
  };
  displayPrice: number;
  selectedDate: Date | undefined;
  setSelectedDate: (date: Date | undefined) => void;
  selectedTime: string | undefined;
  setSelectedTime: (time: string | undefined) => void;
  peopleCount: number;
  setPeopleCount: (count: number) => void;
  dateFnsLocale: any;
  tCheckout: any;
  t: any;
  packageDuration: string;
  isPerPerson: boolean;
  onCheckAvailability: () => void;
  isFlat?: boolean;
  activeDiscounts?: DiscountDB[] | null;
  timeSurcharges?: TimeSurcharge[];
  isInsideModal?: boolean;
  whatsappNumber?: string;
  onYieldChange?: (multiplier: number, reason: string) => void;
  yieldReason?: string;
  availableAddons?: AddonDB[];
  selectedAddons?: string[];
  setSelectedAddons?: (addons: string[]) => void;
  addonQuantities?: Record<string, number>;
  setAddonQuantities?: (quantities: Record<string, number>) => void;
  idPrefix?: string;
}

export function BookingCard({
  packageId,
  packageDisplayName,
  basePrice,
  pricing,
  displayPrice,
  selectedDate,
  setSelectedDate,
  selectedTime,
  setSelectedTime,
  peopleCount,
  setPeopleCount,
  dateFnsLocale,
  tCheckout,
  t,
  packageDuration,
  isPerPerson,
  onCheckAvailability,
  isFlat = false,
  activeDiscounts = null,
  timeSurcharges = [],
  isInsideModal = false,
  whatsappNumber,
  onYieldChange,
  yieldReason = "standard",
  availableAddons = [],
  selectedAddons = [],
  setSelectedAddons,
  addonQuantities = {},
  setAddonQuantities,
  idPrefix = "",
}: BookingCardProps) {
  const isMobile = useIsMobile();
  const { formatPrice, currency } = useCurrency();
  const tValidation = useTranslations("validation");
  const tui = useTranslations("ui");
  const [isPeoplePopoverOpen, setIsPeoplePopoverOpen] = useState(false);
  const [isDatePopoverOpen, setIsDatePopoverOpen] = useState(false);
  const [isTimePopoverOpen, setIsTimePopoverOpen] = useState(false);
  const [showValidation, setShowValidation] = useState(false);

  const popoverZIndex = isInsideModal ? "z-[60]" : "z-20";

  const [bookedSlots, setBookedSlots] = useState<string[]>([]);
  const [isLoadingSlots, setIsLoadingSlots] = useState(false);
  const [checkState, setCheckState] = useState<
    "idle" | "checking" | "success" | "ready"
  >("idle");
  const [checkingProgress, setCheckingProgress] = useState(0);

  // Reset state when selection changes
  useEffect(() => {
    setCheckState((prev) =>
      prev === "ready" || prev === "success" ? "idle" : prev,
    );
  }, [selectedDate, selectedTime, peopleCount]);

  useEffect(() => {
    if (!selectedDate || !packageId) {
      setBookedSlots([]);
      return;
    }

    const fetchAvailability = async () => {
      setIsLoadingSlots(true);
      try {
        const formattedDate = format(selectedDate, "yyyy-MM-dd");
        const res = await fetch(
          `/api/booking/availability?date=${formattedDate}&packageId=${packageId}`,
        );
        if (res.ok) {
          const data = await res.json();
          setBookedSlots(data.blockedSlots || []);

          if (onYieldChange) {
            onYieldChange(
              data.dynamicMultiplier || 1.0,
              data.yieldReason || "standard",
            );
          }

          if (selectedTime && data.blockedSlots?.includes(selectedTime)) {
            setSelectedTime(undefined);
          }
        }
      } catch (error) {
        console.error("Availability error", error);
      } finally {
        setIsLoadingSlots(false);
      }
    };

    fetchAvailability();
  }, [selectedDate, packageId, setSelectedTime, selectedTime, onYieldChange]);

  const handleCheckAvailability = () => {
    if (!selectedDate || !selectedTime) {
      setShowValidation(true);

      // Haptic feedback for mobile devices
      if (
        typeof window !== "undefined" &&
        window.navigator &&
        window.navigator.vibrate
      ) {
        window.navigator.vibrate(50);
      }

      if (!selectedDate) {
        toast.error(tValidation("date_required"));
        setIsDatePopoverOpen(true);
      } else if (!selectedTime) {
        toast.error(tValidation("time_required"));
        setIsTimePopoverOpen(true);
      }
      return;
    }

    setShowValidation(false);

    if (checkState !== "idle") return;
    setCheckState("checking");
    setCheckingProgress(0);

    if (selectedDate) {
      const formattedDate = format(selectedDate, "yyyy-MM-dd");
      trackSearch(packageDisplayName, "Istanbul", formattedDate, packageId);
    }

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion) {
      if (selectedDate && selectedTime) {
        const formattedDate = format(selectedDate, "yyyy-MM-dd");
        trackSchedule(
          packageId,
          packageDisplayName,
          `${formattedDate} ${selectedTime}`,
        );
      }
      setCheckState("ready");
      setCheckingProgress(0);
      return;
    }

    const startTime = Date.now();
    const duration = 350;

    const tick = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min((elapsed / duration) * 100, 100);
      setCheckingProgress(progress);

      if (elapsed < duration) {
        requestAnimationFrame(tick);
      } else {
        // Progress complete — show brief confirmation then reveal actions
        setCheckState("success");
        setCheckingProgress(100);

        // Track the schedule event when availability check succeeds
        if (selectedDate && selectedTime) {
          const formattedDate = format(selectedDate, "yyyy-MM-dd");
          trackSchedule(
            packageId,
            packageDisplayName,
            `${formattedDate} ${selectedTime}`,
          );
        }

        setTimeout(() => {
          setCheckState("ready");
          setCheckingProgress(0);
        }, 250);
      }
    };

    requestAnimationFrame(tick);
  };

  const handleWhatsApp = () => {
    const formattedDate = selectedDate
      ? format(selectedDate, "PPP", { locale: dateFnsLocale })
      : "";
    const msg = `Hi! I would like to inquire about the ${packageDisplayName} package on ${formattedDate} at ${selectedTime}. Is it available?`;

    const encoded = encodeURIComponent(msg);
    const number = (whatsappNumber || "905367093724").replace(/[^\d]/g, "");

    // Track WhatsApp contact intent for GA4 / Meta Pixel
    trackContact("whatsapp");

    window.open(`https://wa.me/${number}?text=${encoded}`, "_blank");
  };

  const isDateDiscounted = (date: Date) => {
    if (!activeDiscounts || activeDiscounts.length === 0) return false;

    const checkTime = date.getTime();

    return activeDiscounts.some((discount) => {
      if (!discount.start_date || !discount.end_date) return false;
      const start = new Date(discount.start_date);
      start.setHours(0, 0, 0, 0);
      const end = new Date(discount.end_date);
      end.setHours(23, 59, 59, 999);
      return checkTime >= start.getTime() && checkTime <= end.getTime();
    });
  };

  return (
    <Card
      className={cn(
        "overflow-hidden bg-card p-0 relative",
        isFlat
          ? "border-none shadow-none"
          : "shadow-[var(--shadow-md)] rounded-2xl border-border/70 christmas:border-[#d4af37]/25",
      )}
    >
      <CardContent
        className={cn("space-y-3.5", isInsideModal ? "p-4 pt-2" : "p-5")}
      >
        <div className="space-y-2">
          {isPerPerson && (
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="inline-flex items-center gap-1 bg-primary/10 text-primary border-primary/15 shadow-none font-medium text-xs">
                <User2 className="w-3 h-3" aria-hidden="true" />
                {t("per_person")}
              </Badge>
            </div>
          )}
          <div className="flex flex-col gap-1 tabular-nums">
            <div className="flex items-baseline gap-1.5 flex-wrap">
              <span className="text-xs font-medium text-muted-foreground lowercase">
                {t("starting_from")} /
              </span>
              <span
                className={cn(
                  "font-serif font-normal text-foreground leading-none tracking-tight",
                  isInsideModal ? "text-3xl" : "text-4xl",
                )}
              >
                {formatPrice(displayPrice)}
              </span>
              {pricing.isDiscounted && (
                <div className="flex items-center">
                  <span
                    className={cn(
                      "text-muted-foreground line-through font-normal leading-none ml-1",
                      isInsideModal ? "text-base" : "text-lg",
                    )}
                  >
                    {formatPrice(pricing.originalPrice || basePrice)}
                  </span>
                  {pricing.discountPercentage &&
                    pricing.discountPercentage > 0 && (
                      <Badge className="bg-sale christmas:bg-gradient-to-r christmas:from-[#7f1d1d] christmas:to-[#991b1b] text-sale-foreground border border-sale/30 christmas:border-[#d4af37]/50 font-medium text-xs px-2.5 py-0.5 ml-2">
                        {tui("save_percentage", {
                          percentage: Math.round(
                            pricing.discountPercentage * 100,
                          ),
                        })}
                      </Badge>
                    )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Booking Form Interface */}
        <div className="grid grid-cols-1 gap-2.5">
          {/* People Count Selector */}
          {isPerPerson && (
            <div>
              <Popover
                open={isPeoplePopoverOpen}
                onOpenChange={setIsPeoplePopoverOpen}
                modal={false}
              >
                <PopoverTrigger
                  className={cn(
                    buttonVariants({ variant: "secondary" }),
                    "w-full h-11 px-4 rounded-xl font-semibold flex items-center justify-between",
                  )}
                >
                  <div className="flex items-center gap-3">
                    <User2 className="h-5 w-5 text-primary stroke-[2.5]" />
                    <span>
                      {tCheckout("person")} x {peopleCount}
                    </span>
                  </div>
                  <ChevronDown
                    className={cn(
                      "h-4 w-4 opacity-50 transition-transform",
                      isPeoplePopoverOpen && "rotate-180",
                    )}
                  />
                </PopoverTrigger>
                <PopoverContent
                  className={cn("w-[var(--anchor-width)] p-4", popoverZIndex)}
                  positionerClassName={popoverZIndex}
                  collisionAvoidance={{ side: "none" }}
                  align="start"
                  side="bottom"
                >
                  <div className="space-y-6">
                    <div className="flex items-center justify-between">
                      <div className="space-y-1">
                        <p className="font-bold text-foreground">
                          {tCheckout("person")}
                        </p>
                      </div>
                      <div className="flex items-center gap-4">
                        <Button
                          variant="outline"
                          size="icon"
                          aria-label="Decrease guests"
                          className="h-11 w-11 rounded-md border-border text-primary hover:border-primary/50 hover:bg-primary/5 disabled:opacity-30"
                          onClick={() =>
                            setPeopleCount(Math.max(1, peopleCount - 1))
                          }
                          disabled={peopleCount <= 1}
                        >
                          <MinusCircle
                            className="h-6 w-6 stroke-[1.5]"
                            aria-hidden="true"
                          />
                        </Button>
                        <span className="w-6 text-center text-lg font-bold text-foreground">
                          {peopleCount}
                        </span>
                        <Button
                          variant="outline"
                          size="icon"
                          aria-label="Increase guests"
                          className="h-11 w-11 rounded-md border-border text-primary hover:border-primary/50 hover:bg-primary/5 disabled:opacity-30"
                          onClick={() =>
                            setPeopleCount(Math.min(10, peopleCount + 1))
                          }
                          disabled={peopleCount >= 10}
                        >
                          <PlusCircle
                            className="h-6 w-6 stroke-[1.5]"
                            aria-hidden="true"
                          />
                        </Button>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-border/50">
                      <Button
                        className="w-full h-10 bg-primary text-primary-foreground font-bold"
                        onClick={() => setIsPeoplePopoverOpen(false)}
                      >
                        {tCheckout("buttons.continue")}
                      </Button>
                    </div>
                  </div>
                </PopoverContent>
              </Popover>
            </div>
          )}

          {/* Date Selector */}
          <div className="space-y-2">
            <Popover
              open={isDatePopoverOpen}
              onOpenChange={setIsDatePopoverOpen}
              modal={false}
            >
              <PopoverTrigger
                className={cn(
                  buttonVariants({ variant: "secondary" }),
                  "w-full h-11 px-4 rounded-xl font-semibold flex items-center justify-between transition-colors",
                  !selectedDate && "text-muted-foreground/70",
                  showValidation &&
                    !selectedDate &&
                    "border-2 border-destructive bg-destructive/10 text-destructive",
                )}
              >
                <div className="flex items-center gap-3 text-start">
                  <CalendarIcon className="h-5 w-5 text-primary stroke-[2.5]" />
                  <span>
                    {selectedDate
                      ? format(selectedDate, "PPP", { locale: dateFnsLocale })
                      : tCheckout("form.date")}
                  </span>
                </div>
                <ChevronDown
                  className={cn(
                    "h-4 w-4 opacity-50 transition-transform",
                    isDatePopoverOpen && "rotate-180",
                  )}
                />
              </PopoverTrigger>
              <PopoverContent
                className={cn(
                  "p-0",
                  isMobile ? "w-[95vw] max-w-[360px]" : "w-auto",
                  popoverZIndex,
                )}
                positionerClassName={popoverZIndex}
                collisionAvoidance={{ side: "none", align: "shift" }}
                align={isMobile ? "center" : "end"}
                side="bottom"
                sideOffset={8}
              >
                <Calendar
                  mode="single"
                  showOutsideDays={false}
                  className="w-full"
                  classNames={
                    isMobile
                      ? {
                          root: "w-full p-4 pt-8",
                          months: "w-full relative",
                          month: "w-full",
                          month_grid: "w-full border-collapse table-fixed mt-4",
                          day: "w-full p-0 flex items-center justify-center",
                          day_button: "w-full aspect-square",
                          nav: "absolute top-0 inset-x-0 flex justify-between px-2",
                        }
                      : {}
                  }
                  numberOfMonths={isMobile ? 1 : 2}
                  selected={selectedDate}
                  onSelect={(date) => {
                    setSelectedDate(date);
                    setIsDatePopoverOpen(false);
                  }}
                  disabled={(date) => {
                    const today = new Date();
                    today.setHours(0, 0, 0, 0);
                    return date < today || date < new Date("1900-01-01");
                  }}
                  modifiers={{ discount: isDateDiscounted }}
                  modifiersClassNames={{
                    discount:
                      "bg-primary/10 text-primary font-semibold border border-primary/20 rounded-md relative after:absolute after:top-1 after:right-1 after:content-['%'] after:text-xs after:font-semibold after:text-primary",
                  }}
                  locale={dateFnsLocale}
                />
              </PopoverContent>
            </Popover>
          </div>

          {/* Time Selector */}
          {selectedDate && (
            <div className="space-y-2 animate-in fade-in slide-in-from-top-1 duration-200">
              <Popover
                open={isTimePopoverOpen}
                onOpenChange={setIsTimePopoverOpen}
                modal={false}
              >
                <PopoverTrigger
                  className={cn(
                    buttonVariants({ variant: "secondary" }),
                    "w-full h-11 px-4 rounded-xl font-semibold flex items-center justify-between transition-colors",
                    !selectedTime && "text-muted-foreground/70",
                    showValidation &&
                      !selectedTime &&
                      "border-2 border-destructive bg-destructive/10 text-destructive",
                  )}
                >
                  <div className="flex items-center gap-3 text-start">
                    <Clock className="h-5 w-5 text-primary stroke-[2.5]" />
                    <span>
                      {selectedTime
                        ? selectedTime
                        : tCheckout("form.select_time")}
                    </span>
                  </div>
                  <ChevronDown
                    className={cn(
                      "h-4 w-4 opacity-50 transition-transform",
                      isTimePopoverOpen && "rotate-180",
                    )}
                  />
                </PopoverTrigger>
                <PopoverContent
                  className={cn("w-[var(--anchor-width)] p-3", popoverZIndex)}
                  positionerClassName={popoverZIndex}
                  collisionAvoidance={{ side: "none", align: "shift" }}
                  align={isMobile ? "center" : "start"}
                  side="bottom"
                >
                  <Tabs defaultValue="morning" className="w-full">
                    <TabsList className="grid grid-cols-3 w-full h-11 p-1 bg-muted/60 rounded-lg mb-5">
                      <TabsTrigger
                        value="morning"
                        className="rounded-md text-xs font-semibold transition-colors data-[state=active]:bg-primary data-[state=active]:text-primary-foreground border-none shadow-none gap-2"
                      >
                        <Sunrise className="h-4 w-4" />
                        {tCheckout("form.morning")}
                      </TabsTrigger>
                      <TabsTrigger
                        value="noon"
                        className="rounded-md text-xs font-semibold transition-colors data-[state=active]:bg-primary data-[state=active]:text-primary-foreground border-none shadow-none gap-2"
                      >
                        <Sun className="h-4 w-4" />
                        {tCheckout("form.noon")}
                      </TabsTrigger>
                      <TabsTrigger
                        value="afternoon"
                        className="rounded-md text-xs font-semibold transition-colors data-[state=active]:bg-primary data-[state=active]:text-primary-foreground border-none shadow-none gap-2"
                      >
                        <Sunset className="h-4 w-4" />
                        {tCheckout("form.afternoon")}
                      </TabsTrigger>
                    </TabsList>

                    {["morning", "noon", "afternoon"].map((period) => {
                      const allSlots = [];
                      for (let h = 6; h <= 20; h++) {
                        allSlots.push(`${h.toString().padStart(2, "0")}:00`);
                        allSlots.push(`${h.toString().padStart(2, "0")}:30`);
                      }

                      const slots = allSlots.filter((t) => {
                        if (period === "morning") return t < "11:00";
                        if (period === "noon")
                          return t >= "11:00" && t < "15:00";
                        return t >= "15:00";
                      });

                      return (
                        <TabsContent
                          key={period}
                          value={period}
                          className="mt-0 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:rounded-md"
                        >
                          <div className="grid grid-cols-3 gap-2 max-h-[200px] overflow-y-auto pr-2 custom-scrollbar">
                            {slots.map((time) => {
                              const isBlocked = bookedSlots.includes(time);
                              const activeSurcharge = matchActiveSurcharge(
                                time,
                                timeSurcharges,
                              );

                              return (
                                <Button
                                  key={time}
                                  variant={
                                    selectedTime === time
                                      ? "default"
                                      : "outline"
                                  }
                                  className={cn(
                                    "h-10 rounded-lg text-xs font-semibold tabular-nums transition-colors relative overflow-hidden",
                                    selectedTime === time && "shadow-sm",
                                    isBlocked &&
                                      "bg-destructive/90 text-white border-destructive cursor-not-allowed hover:bg-destructive/90 hover:text-white disabled:opacity-85 shadow-sm",
                                  )}
                                  onClick={() => {
                                    if (!isBlocked) {
                                      setSelectedTime(time);
                                      setIsTimePopoverOpen(false);
                                    }
                                  }}
                                  disabled={isBlocked || isLoadingSlots}
                                >
                                  {isBlocked ? (
                                    "Reserved"
                                  ) : (
                                    <span className="flex items-center gap-1.5">
                                      {time}
                                      {activeSurcharge && (
                                        <span className="text-xs text-primary font-semibold tabular-nums">
                                          (+%
                                          {activeSurcharge.surcharge_percentage}
                                          )
                                        </span>
                                      )}
                                    </span>
                                  )}
                                </Button>
                              );
                            })}
                          </div>
                        </TabsContent>
                      );
                    })}
                  </Tabs>
                </PopoverContent>
              </Popover>
            </div>
          )}
        </div>

        {/* Add-ons Selector */}
        {availableAddons && availableAddons.length > 0 && setSelectedAddons && (
          <div className="space-y-2 pt-3 border-t border-border/50">
            <p className="text-xs font-semibold text-muted-foreground">
              {tCheckout("form.addons") || "Add-ons"}
            </p>
            <div className="space-y-1.5 max-h-[108px] overflow-y-auto pe-1">
              {availableAddons.map((addon) => {
                const addonPrice = Number(addon.price);
                const isSelected = selectedAddons.includes(addon.id);
                const qty = addonQuantities[addon.id] || 1;
                const displayAddonPrice = addon.is_per_person
                  ? addonPrice * qty
                  : addonPrice;

                return (
                  <div
                    key={addon.id}
                    className="flex flex-col space-y-2 rounded-md border p-3 shadow-sm bg-background"
                  >
                    <div className="flex flex-row items-start space-x-3">
                      <Checkbox
                        checked={isSelected}
                        onCheckedChange={(checked) => {
                          const newSelected = checked
                            ? [...selectedAddons, addon.id]
                            : selectedAddons.filter((id) => id !== addon.id);
                          setSelectedAddons(newSelected);

                          // If checking a per-person addon, ensure it has a default quantity (1)
                          if (
                            checked &&
                            addon.is_per_person &&
                            setAddonQuantities
                          ) {
                            setAddonQuantities({
                              ...addonQuantities,
                              [addon.id]: 1,
                            });
                          }
                        }}
                        id={`${idPrefix}addon-${addon.id}`}
                      />
                      <div className="flex-1 space-y-1 leading-none">
                        <label
                          htmlFor={`${idPrefix}addon-${addon.id}`}
                          className="text-sm font-bold leading-none cursor-pointer"
                        >
                          {addon.title?.[
                            dateFnsLocale?.code?.split("-")[0] || "en"
                          ] || addon.title?.en}
                        </label>
                        <p className="text-xs text-muted-foreground line-clamp-2">
                          {addon.description?.[
                            dateFnsLocale?.code?.split("-")[0] || "en"
                          ] || addon.description?.en}
                        </p>
                      </div>
                      <div className="font-semibold text-sm text-primary whitespace-nowrap tabular-nums">
                        +{formatPrice(displayAddonPrice)}
                      </div>
                    </div>

                    {addon.is_per_person && isSelected && (
                      <div className="flex items-center justify-between pt-2 mt-2 border-t border-border/50 pl-7">
                        <span className="text-xs font-medium text-muted-foreground">
                          {tCheckout("person")}
                        </span>
                        <div className="flex items-center gap-3 tabular-nums">
                          <Button
                            variant="outline"
                            size="icon"
                            aria-label="Decrease quantity"
                            className="h-9 w-9 pointer-coarse:h-11 pointer-coarse:w-11 rounded-md border-border text-primary hover:border-primary/50 hover:bg-primary/5 disabled:opacity-30"
                            onClick={(e) => {
                              e.preventDefault();
                              if (setAddonQuantities) {
                                setAddonQuantities({
                                  ...addonQuantities,
                                  [addon.id]: Math.max(1, qty - 1),
                                });
                              }
                            }}
                            disabled={qty <= 1}
                          >
                            <MinusCircle className="h-3.5 w-3.5 stroke-[2]" />
                          </Button>
                          <span className="w-4 text-center text-xs font-semibold text-foreground">
                            {qty}
                          </span>
                          <Button
                            variant="outline"
                            size="icon"
                            aria-label="Increase quantity"
                            className="h-9 w-9 pointer-coarse:h-11 pointer-coarse:w-11 rounded-md border-border text-primary hover:border-primary/50 hover:bg-primary/5 disabled:opacity-30"
                            onClick={(e) => {
                              e.preventDefault();
                              if (setAddonQuantities) {
                                setAddonQuantities({
                                  ...addonQuantities,
                                  [addon.id]: Math.min(peopleCount, qty + 1),
                                });
                              }
                            }}
                            disabled={qty >= peopleCount}
                          >
                            <PlusCircle className="h-3.5 w-3.5 stroke-[2]" />
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Total Price Summary for Per Person Packages — shown directly above CTA */}
        {isPerPerson && peopleCount > 0 && (
          <div className="flex items-center justify-between p-3 bg-primary/5 rounded-lg border border-primary/15 tabular-nums">
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground">
              <span>{t("total_price") || "Total Price"}</span>
              <span className="inline-flex items-center gap-0.5 text-muted-foreground">
                ({peopleCount}
                <User2 className="w-3.5 h-3.5" aria-hidden="true" />)
              </span>
            </span>
            <span className="text-lg font-semibold text-foreground">
              {formatPrice(displayPrice * peopleCount)}
            </span>
          </div>
        )}

        {/* Check Availability — 3 states: idle / checking / success */}
        {checkState === "checking" && (
          <div className="w-full h-11 rounded-full border border-primary/30 bg-primary/5 flex items-center justify-between px-4 overflow-hidden relative tabular-nums">
            {/* Animated progress fill */}
            <div
              className="absolute inset-0 bg-primary/10"
              style={{ width: `${checkingProgress}%` }}
            />
            <div className="flex items-center gap-2 z-10">
              <div className="flex gap-1">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse"
                    style={{ animationDelay: `${i * 150}ms` }}
                  />
                ))}
              </div>
              <span className="text-sm font-medium text-primary">
                {tCheckout("buttons.checking_availability") ||
                  "Checking Availability..."}
              </span>
            </div>
            <span className="text-xs font-semibold text-primary/70 z-10">
              {Math.round(checkingProgress)}%
            </span>
          </div>
        )}

        {checkState === "success" && (
          <div className="w-full h-11 rounded-full border border-success/40 bg-success/10 flex items-center justify-center gap-2.5 animate-in fade-in duration-200">
            <CheckCircle2 className="w-4 h-4 text-success" />
            <span className="text-sm font-semibold text-success">
              {tCheckout("buttons.availability_confirmed") ||
                "Spot Available! Opening..."}
            </span>
          </div>
        )}

        {checkState === "idle" && (
          <Button
            variant="default"
            size="lg"
            className="w-full h-12 font-semibold shadow-[var(--shadow-sm)]"
            onClick={handleCheckAvailability}
          >
            {tCheckout("buttons.check_availability")}
          </Button>
        )}

        {checkState === "ready" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 animate-in fade-in slide-in-from-bottom-2 duration-200">
            <Button
              variant="secondary"
              className="w-full h-12 font-semibold bg-whatsapp/12 text-whatsapp hover:bg-whatsapp/20 transition-colors"
              onClick={handleWhatsApp}
            >
              <WhatsAppIcon className="w-4 h-4 mr-2" aria-hidden="true" />
              WhatsApp
            </Button>
            <Button
              variant="default"
              className="w-full h-12 font-semibold shadow-[var(--shadow-sm)]"
              onClick={() => {
                // add_to_cart is fired once when the booking modal opens
                onCheckAvailability();
              }}
            >
              {tCheckout("buttons.continue")}
            </Button>
          </div>
        )}

        <div className="space-y-2.5 pt-3 border-t border-border/60">
          <div className="flex items-start gap-3">
            <div className="mt-0.5">
              <CheckCircle2 className="h-4 w-4 text-success" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">
                {tCheckout("cancellation.title")}
              </p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {tCheckout("cancellation.description")}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="mt-0.5">
              <Banknote className="h-4 w-4 text-primary" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">
                {tCheckout("payment_methods.cash")}
              </p>
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {tCheckout("payment_methods.cash_description")}
                </p>
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
