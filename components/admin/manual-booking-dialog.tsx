"use client";

import { RiInstagramLine, RiWhatsappFill } from "@remixicon/react";
import { format, parseISO } from "date-fns";
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  Clock,
  Footprints,
  Link2,
  Phone,
  Plus,
  RefreshCw,
  Users,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import PhoneInput from "react-phone-number-input";
import "react-phone-number-input/style.css";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { usePackagesStore } from "@/stores/packages-store";

interface WhatsAppSessionItem {
  id: string;
  ref_code: string;
  source_surface: string;
  package_id: string | null;
  locale: string | null;
  landing_page: string | null;
  utm_source: string | null;
  utm_campaign: string | null;
  gclid: string | null;
  gbraid: string | null;
  wbraid: string | null;
  fbc: string | null;
  fbp: string | null;
  ga_client_id: string | null;
  converted_booking_id: string | null;
  created_at: string;
}

interface ManualBookingDialogProps {
  onCreated: () => Promise<void> | void;
}

const CHANNEL_OPTIONS = [
  { id: "whatsapp", label: "WhatsApp", icon: RiWhatsappFill },
  { id: "instagram", label: "Instagram", icon: RiInstagramLine },
  { id: "phone", label: "Phone", icon: Phone },
  { id: "walk_in", label: "Walk-in", icon: Footprints },
] as const;

const STATUS_OPTIONS = [
  { id: "confirmed", label: "Confirmed" },
  { id: "completed", label: "Completed" },
  { id: "pending", label: "Pending" },
] as const;

const LOCALE_OPTIONS = [
  { value: "en", label: "English (EN)" },
  { value: "de", label: "Deutsch (DE)" },
  { value: "fr", label: "Français (FR)" },
  { value: "es", label: "Español (ES)" },
  { value: "ru", label: "Русский (RU)" },
  { value: "ro", label: "Română (RO)" },
] as const;

const TIME_SLOTS: string[] = [];
for (let hour = 5; hour <= 21; hour++) {
  const hh = String(hour).padStart(2, "0");
  TIME_SLOTS.push(`${hh}:00`);
  if (hour < 21) TIME_SLOTS.push(`${hh}:30`);
}

function formatRelativeTime(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60000));
  if (mins < 1) return "az önce";
  if (mins < 60) return `${mins} dk önce`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} sa önce`;
  const days = Math.floor(hours / 24);
  return `${days} gün önce`;
}

function getSessionChannelLabel(session: WhatsAppSessionItem): string {
  if (session.gclid || session.gbraid || session.wbraid) return "Google Ads";
  if (session.fbc) return "Meta Ads";
  if (session.utm_source) return session.utm_source;
  if (session.fbp || session.ga_client_id) return "Web Organik";
  return "Direkt";
}

const controlTriggerClass =
  "w-full h-10 rounded-lg border border-input bg-background px-3.5 text-sm shadow-[var(--shadow-sm)] dark:bg-card/60";

export function ManualBookingDialog({ onCreated }: ManualBookingDialogProps) {
  const { packages } = usePackagesStore();
  const [open, setOpen] = useState(false);
  const [dateOpen, setDateOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [sessions, setSessions] = useState<WhatsAppSessionItem[]>([]);

  // Form state
  const [whatsappRefCode, setWhatsappRefCode] = useState("");
  const [channel, setChannel] = useState<
    "whatsapp" | "instagram" | "phone" | "walk_in"
  >("whatsapp");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState<string>("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [packageId, setPackageId] = useState("");
  const [bookingDate, setBookingDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [bookingTime, setBookingTime] = useState("10:00");
  const [peopleCount, setPeopleCount] = useState("2");
  const [totalAmount, setTotalAmount] = useState("");
  const [depositPaid, setDepositPaid] = useState("0");
  const [status, setStatus] = useState<"confirmed" | "completed" | "pending">(
    "confirmed",
  );
  const [locale, setLocale] = useState("en");
  const [notes, setNotes] = useState("");
  const [sendConversionEvents, setSendConversionEvents] = useState(true);
  const [createDriveFolder, setCreateDriveFolder] = useState(true);
  const [sendConfirmationEmail, setSendConfirmationEmail] = useState(false);

  const loadSessions = useCallback(async () => {
    setSessionsLoading(true);
    try {
      const res = await fetch(
        "/api/admin/whatsapp-sessions?status=unconverted&limit=30",
      );
      if (res.ok) {
        const data = await res.json();
        setSessions(data.sessions || []);
      }
    } catch {
      // Non-blocking
    } finally {
      setSessionsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      loadSessions();
    }
  }, [open, loadSessions]);

  useEffect(() => {
    if (!packageId && packages.length > 0) {
      const first = packages[0];
      setPackageId(first.slug);
      if (!totalAmount && first.price) {
        setTotalAmount(String(first.price));
      }
    }
  }, [packages, packageId, totalAmount]);

  const normalizedRefCode = whatsappRefCode.trim().toUpperCase();
  const matchedSession = useMemo(
    () =>
      normalizedRefCode
        ? sessions.find((s) => s.ref_code.toUpperCase() === normalizedRefCode)
        : undefined,
    [sessions, normalizedRefCode],
  );

  const selectedPackage = useMemo(
    () => packages.find((p) => p.slug === packageId),
    [packages, packageId],
  );

  const selectedLocaleLabel =
    LOCALE_OPTIONS.find((l) => l.value === locale)?.label || "English (EN)";

  const parsedDate = useMemo(() => {
    try {
      return bookingDate ? parseISO(bookingDate) : new Date();
    } catch {
      return new Date();
    }
  }, [bookingDate]);

  const numericTotal = Number(totalAmount) || 0;
  const numericDeposit = Math.max(0, Number(depositPaid) || 0);
  const remainingAmount = Math.max(0, numericTotal - numericDeposit);

  const handleSelectSession = (refCode: string) => {
    if (refCode === "__none__") {
      setWhatsappRefCode("");
      return;
    }
    setWhatsappRefCode(refCode);
    const found = sessions.find((s) => s.ref_code === refCode);
    if (!found) return;

    if (found.package_id) {
      const pkg = packages.find((p) => p.slug === found.package_id);
      if (pkg) {
        setPackageId(pkg.slug);
        setTotalAmount(String(pkg.price));
      }
    }
    if (
      found.locale &&
      ["en", "de", "fr", "es", "ru", "ro"].includes(found.locale)
    ) {
      setLocale(found.locale);
    }
    setChannel("whatsapp");
  };

  const handlePackageChange = (slug: string | null) => {
    if (!slug) return;
    setPackageId(slug);
    const pkg = packages.find((p) => p.slug === slug);
    if (pkg?.price) {
      setTotalAmount(String(pkg.price));
    }
  };

  const resetForm = () => {
    setWhatsappRefCode("");
    setChannel("whatsapp");
    setCustomerName("");
    setCustomerPhone("");
    setCustomerEmail("");
    setBookingDate(new Date().toISOString().slice(0, 10));
    setBookingTime("10:00");
    setPeopleCount("2");
    setDepositPaid("0");
    setStatus("confirmed");
    setLocale("en");
    setNotes("");
    setSendConversionEvents(true);
    setCreateDriveFolder(true);
    setSendConfirmationEmail(false);
    if (packages.length > 0) {
      setPackageId(packages[0].slug);
      setTotalAmount(String(packages[0].price || ""));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !customerPhone.trim() || !packageId) {
      toast.error("Lütfen ad, telefon ve paket bilgilerini doldurun.");
      return;
    }
    const parsedTotal = Number(totalAmount);
    if (Number.isNaN(parsedTotal) || parsedTotal < 0) {
      toast.error("Geçerli bir toplam tutar girin.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/admin/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          customerEmail: customerEmail.trim(),
          packageId,
          bookingDate,
          bookingTime,
          peopleCount: Math.max(1, parseInt(peopleCount || "1", 10)),
          totalAmount: parsedTotal,
          depositPaid: Math.max(0, Number(depositPaid) || 0),
          status,
          locale,
          channel,
          whatsappRefCode: normalizedRefCode || undefined,
          notes: notes.trim() || undefined,
          sendConversionEvents,
          createDriveFolder,
          sendConfirmationEmail:
            sendConfirmationEmail && Boolean(customerEmail.trim()),
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Rezervasyon oluşturulamadı");
      }

      const attrParts: string[] = [];
      if (data.attribution?.matchedRefCode) {
        attrParts.push(`Ref: ${data.attribution.matchedRefCode}`);
      }
      if (data.attribution?.hasGoogleClickId) attrParts.push("Google Ads ✓");
      if (data.attribution?.metaCapiSent) attrParts.push("Meta CAPI ✓");
      if (data.attribution?.ga4Sent) attrParts.push("GA4 ✓");

      toast.success(
        attrParts.length > 0
          ? `Manuel rezervasyon kaydedildi (${attrParts.join(" · ")})`
          : "Manuel rezervasyon kaydedildi",
      );

      resetForm();
      setOpen(false);
      await onCreated();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Rezervasyon oluşturulamadı",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <Button
        onClick={() => setOpen(true)}
        className="bg-[#25D366] hover:bg-[#1fb858] text-white"
      >
        <RiWhatsappFill className="w-4 h-4 mr-2" />
        <Plus className="w-3.5 h-3.5 -ml-1 mr-1" />
        Manual Booking
      </Button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="right"
          className="w-full p-0 flex flex-col gap-0 data-[side=right]:sm:max-w-2xl"
        >
          {/* Sticky Header */}
          <SheetHeader className="border-b border-border/70 px-6 py-5 pr-14 shrink-0">
            <SheetTitle className="flex items-center gap-2.5 text-lg">
              <span className="inline-flex size-8 items-center justify-center rounded-full bg-[#25D366]/15 text-[#25D366]">
                <RiWhatsappFill className="size-4" />
              </span>
              New Manual Booking
            </SheetTitle>
            <SheetDescription>
              WhatsApp, Instagram veya telefon rezervasyonunu kaydedin ve reklam
              dönüşümüne bağlayın.
            </SheetDescription>
          </SheetHeader>

          {/* Scrollable Form Body */}
          <form
            id="manual-booking-form"
            onSubmit={handleSubmit}
            className="flex-1 overflow-y-auto px-6 py-5 space-y-6"
          >
            {/* 1. WhatsApp Attribution Matching */}
            <section className="rounded-xl border border-border/80 bg-muted/25 p-4 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Link2 className="size-4 text-primary" />
                  <h3 className="text-sm font-medium text-foreground">
                    WhatsApp Ref Kodu Eşleştirme
                  </h3>
                  <Badge variant="outline" className="text-[11px] font-normal">
                    Opsiyonel
                  </Badge>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8 px-2.5 text-xs"
                  onClick={loadSessions}
                  disabled={sessionsLoading}
                >
                  <RefreshCw
                    className={cn(
                      "size-3.5 mr-1.5",
                      sessionsLoading && "animate-spin",
                    )}
                  />
                  Yenile
                </Button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <Field className="gap-1.5">
                  <FieldLabel htmlFor="wa-ref-input" className="text-xs">
                    Ref Kodu
                  </FieldLabel>
                  <div className="relative">
                    <Input
                      id="wa-ref-input"
                      placeholder="Örn: WA-7K4M"
                      value={whatsappRefCode}
                      onChange={(e) =>
                        setWhatsappRefCode(e.target.value.toUpperCase())
                      }
                      className="font-mono uppercase pr-9"
                    />
                    {whatsappRefCode && (
                      <button
                        type="button"
                        onClick={() => setWhatsappRefCode("")}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        aria-label="Kodu temizle"
                      >
                        <X className="size-3.5" />
                      </button>
                    )}
                  </div>
                </Field>

                <Field className="gap-1.5">
                  <FieldLabel className="text-xs">
                    Son WhatsApp Tıklamaları ({sessions.length})
                  </FieldLabel>
                  <Select
                    value={matchedSession?.ref_code || "__none__"}
                    onValueChange={(val) =>
                      handleSelectSession(val || "__none__")
                    }
                  >
                    <SelectTrigger className={controlTriggerClass}>
                      <SelectValue>
                        {matchedSession
                          ? `${matchedSession.ref_code} · ${getSessionChannelLabel(matchedSession)}`
                          : sessions.length > 0
                            ? "Son tıklamalardan seçin..."
                            : "Henüz kayıtlı tıklama yok"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent className="z-[70]">
                      <SelectItem value="__none__">
                        Ref kodu kullanma (Telefon / E-posta ile eşleştir)
                      </SelectItem>
                      {sessions.map((s) => (
                        <SelectItem key={s.id} value={s.ref_code}>
                          {s.ref_code} · {getSessionChannelLabel(s)}
                          {s.package_id ? ` · ${s.package_id}` : ""} (
                          {formatRelativeTime(s.created_at)})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              </div>

              {matchedSession && (
                <div className="flex flex-wrap items-center gap-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 px-3 py-2 text-xs">
                  <CheckCircle2 className="size-3.5 text-emerald-500 shrink-0" />
                  <span className="font-medium text-emerald-600 dark:text-emerald-400 mr-1">
                    Oturum eşleşti:
                  </span>
                  {(matchedSession.gclid ||
                    matchedSession.gbraid ||
                    matchedSession.wbraid) && (
                    <Badge variant="secondary" className="text-[11px]">
                      Google Click ID ✓
                    </Badge>
                  )}
                  {(matchedSession.fbc || matchedSession.fbp) && (
                    <Badge variant="secondary" className="text-[11px]">
                      Meta fbc/fbp ✓
                    </Badge>
                  )}
                  {matchedSession.ga_client_id && (
                    <Badge variant="secondary" className="text-[11px]">
                      GA4 Client ID ✓
                    </Badge>
                  )}
                  {matchedSession.utm_campaign && (
                    <Badge variant="outline" className="text-[11px]">
                      {matchedSession.utm_campaign}
                    </Badge>
                  )}
                </div>
              )}
            </section>

            {/* 2. Channel & Customer Details */}
            <section className="space-y-4">
              <div className="space-y-2">
                <FieldLabel className="text-xs uppercase tracking-wider text-muted-foreground">
                  Rezervasyon Kanalı
                </FieldLabel>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {CHANNEL_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const active = channel === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setChannel(opt.id)}
                        className={cn(
                          "flex items-center justify-center gap-2 h-10 rounded-lg border text-sm font-medium transition-colors cursor-pointer",
                          active
                            ? "border-primary bg-primary/10 text-foreground"
                            : "border-border/80 bg-background/60 text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                        )}
                      >
                        <Icon
                          className={cn(
                            "size-4",
                            opt.id === "whatsapp" && active && "text-[#25D366]",
                          )}
                        />
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field className="gap-1.5">
                  <FieldLabel htmlFor="manual-name">Customer Name *</FieldLabel>
                  <Input
                    id="manual-name"
                    required
                    placeholder="John Smith"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                  />
                </Field>

                <Field className="gap-1.5">
                  <FieldLabel htmlFor="manual-phone">Phone Number *</FieldLabel>
                  <PhoneInput
                    id="manual-phone"
                    international
                    defaultCountry="GB"
                    value={customerPhone}
                    onChange={(val) => setCustomerPhone(val || "")}
                    placeholder="+44 7700 900123"
                    className="flex h-10 w-full items-center rounded-lg border border-input bg-background px-3.5 text-sm shadow-[var(--shadow-sm)] transition-[color,box-shadow,border-color] focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/25 dark:bg-card/60 [&_.PhoneInputInput]:w-full [&_.PhoneInputInput]:bg-transparent [&_.PhoneInputInput]:outline-none [&_.PhoneInputInput]:placeholder:text-muted-foreground [&_.PhoneInputCountrySelect]:bg-popover [&_.PhoneInputCountrySelect]:text-foreground"
                  />
                </Field>

                <Field className="gap-1.5">
                  <FieldLabel htmlFor="manual-email">
                    Email{" "}
                    <span className="font-normal text-muted-foreground">
                      (Opsiyonel)
                    </span>
                  </FieldLabel>
                  <Input
                    id="manual-email"
                    type="email"
                    placeholder="john@example.com"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                  />
                </Field>

                <Field className="gap-1.5">
                  <FieldLabel>Customer Language</FieldLabel>
                  <Select
                    value={locale}
                    onValueChange={(v) => {
                      if (v) setLocale(v);
                    }}
                  >
                    <SelectTrigger className={controlTriggerClass}>
                      <SelectValue>{selectedLocaleLabel}</SelectValue>
                    </SelectTrigger>
                    <SelectContent className="z-[70]">
                      {LOCALE_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              </div>
            </section>

            <Separator />

            {/* 3. Session & Pricing */}
            <section className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Field className="gap-1.5 sm:col-span-2">
                  <FieldLabel>Package *</FieldLabel>
                  <Select value={packageId} onValueChange={handlePackageChange}>
                    <SelectTrigger className={controlTriggerClass}>
                      <SelectValue>
                        {selectedPackage
                          ? `${selectedPackage.title?.en || selectedPackage.slug} — €${selectedPackage.price}`
                          : "Paket seçin..."}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent className="z-[70]">
                      {packages.map((pkg) => (
                        <SelectItem key={pkg.id} value={pkg.slug}>
                          {pkg.title?.en || pkg.slug} — €{pkg.price}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>

                <Field className="gap-1.5">
                  <FieldLabel htmlFor="manual-people">People</FieldLabel>
                  <InputGroup className="h-10 rounded-lg border border-input bg-background dark:bg-card/60">
                    <InputGroupAddon align="inline-start">
                      <Users className="size-4" />
                    </InputGroupAddon>
                    <InputGroupInput
                      id="manual-people"
                      type="number"
                      min={1}
                      max={20}
                      value={peopleCount}
                      onChange={(e) => setPeopleCount(e.target.value)}
                    />
                  </InputGroup>
                </Field>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field className="gap-1.5">
                  <FieldLabel>Session Date *</FieldLabel>
                  <Popover open={dateOpen} onOpenChange={setDateOpen}>
                    <PopoverTrigger
                      render={
                        <Button
                          type="button"
                          variant="outline"
                          className={cn(
                            controlTriggerClass,
                            "justify-start font-normal hover:bg-background dark:hover:bg-card/80",
                          )}
                        />
                      }
                    >
                      <CalendarIcon className="size-4 mr-2 text-muted-foreground" />
                      {bookingDate
                        ? format(parsedDate, "dd MMM yyyy")
                        : "Tarih seçin"}
                    </PopoverTrigger>
                    <PopoverContent
                      align="start"
                      positionerClassName="z-[70]"
                      className="w-auto p-2"
                    >
                      <Calendar
                        mode="single"
                        selected={parsedDate}
                        onSelect={(date) => {
                          if (date) {
                            setBookingDate(format(date, "yyyy-MM-dd"));
                            setDateOpen(false);
                          }
                        }}
                      />
                    </PopoverContent>
                  </Popover>
                </Field>

                <Field className="gap-1.5">
                  <FieldLabel>Session Time *</FieldLabel>
                  <Select
                    value={bookingTime}
                    onValueChange={(v) => {
                      if (v) setBookingTime(v);
                    }}
                  >
                    <SelectTrigger className={controlTriggerClass}>
                      <span className="flex items-center gap-2">
                        <Clock className="size-4 text-muted-foreground" />
                        <SelectValue>{bookingTime}</SelectValue>
                      </span>
                    </SelectTrigger>
                    <SelectContent className="z-[70]">
                      {TIME_SLOTS.map((slot) => (
                        <SelectItem key={slot} value={slot}>
                          {slot}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field className="gap-1.5">
                  <FieldLabel htmlFor="manual-total">
                    Total Amount (€) *
                  </FieldLabel>
                  <InputGroup className="h-10 rounded-lg border border-input bg-background dark:bg-card/60">
                    <InputGroupAddon align="inline-start">€</InputGroupAddon>
                    <InputGroupInput
                      id="manual-total"
                      type="number"
                      min={0}
                      step="0.01"
                      required
                      value={totalAmount}
                      onChange={(e) => setTotalAmount(e.target.value)}
                    />
                  </InputGroup>
                </Field>

                <Field className="gap-1.5">
                  <FieldLabel htmlFor="manual-deposit">
                    Paid Deposit (€)
                  </FieldLabel>
                  <InputGroup className="h-10 rounded-lg border border-input bg-background dark:bg-card/60">
                    <InputGroupAddon align="inline-start">€</InputGroupAddon>
                    <InputGroupInput
                      id="manual-deposit"
                      type="number"
                      min={0}
                      step="0.01"
                      value={depositPaid}
                      onChange={(e) => setDepositPaid(e.target.value)}
                    />
                  </InputGroup>
                </Field>
              </div>

              <div className="space-y-2">
                <FieldLabel>Status</FieldLabel>
                <div className="grid grid-cols-3 gap-2">
                  {STATUS_OPTIONS.map((opt) => {
                    const active = status === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setStatus(opt.id)}
                        className={cn(
                          "h-9 rounded-lg border text-sm font-medium transition-colors cursor-pointer",
                          active
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border/80 bg-background/60 text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                        )}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <Field className="gap-1.5">
                <FieldLabel htmlFor="manual-notes">Notes</FieldLabel>
                <Textarea
                  id="manual-notes"
                  placeholder="WhatsApp konuşma notları, buluşma noktası, özel istekler..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="min-h-[76px]"
                />
              </Field>
            </section>

            <Separator />

            {/* 4. Automations */}
            <section className="rounded-xl border border-border/80 divide-y divide-border/70">
              <div className="flex items-center justify-between gap-4 p-3.5">
                <div className="space-y-0.5">
                  <FieldLabel
                    htmlFor="opt-conversions"
                    className="cursor-pointer"
                  >
                    Reklam dönüşümlerini gönder
                  </FieldLabel>
                  <FieldDescription className="text-xs">
                    Google Ads (offline view), Meta CAPI (chat Purchase) ve GA4
                    sunucudan otomatik tetiklenir.
                  </FieldDescription>
                </div>
                <Switch
                  id="opt-conversions"
                  checked={sendConversionEvents}
                  onCheckedChange={setSendConversionEvents}
                />
              </div>

              <div className="flex items-center justify-between gap-4 p-3.5">
                <div className="space-y-0.5">
                  <FieldLabel htmlFor="opt-drive" className="cursor-pointer">
                    Google Drive fotoğraf klasörü oluştur
                  </FieldLabel>
                  <FieldDescription className="text-xs">
                    Çekim sonrası fotoğraflar için müşteri klasörünü otomatik
                    açar.
                  </FieldDescription>
                </div>
                <Switch
                  id="opt-drive"
                  checked={createDriveFolder}
                  onCheckedChange={setCreateDriveFolder}
                />
              </div>

              <div className="flex items-center justify-between gap-4 p-3.5">
                <div className="space-y-0.5">
                  <FieldLabel
                    htmlFor="opt-email"
                    className={
                      customerEmail.trim()
                        ? "cursor-pointer"
                        : "text-muted-foreground"
                    }
                  >
                    Müşteriye onay e-postası gönder
                  </FieldLabel>
                  <FieldDescription className="text-xs">
                    {customerEmail.trim()
                      ? `${customerEmail.trim()} adresine rezervasyon özeti gönderilir.`
                      : "Aktif etmek için yukarıda müşteri e-posta adresini girin."}
                  </FieldDescription>
                </div>
                <Switch
                  id="opt-email"
                  checked={
                    sendConfirmationEmail && Boolean(customerEmail.trim())
                  }
                  disabled={!customerEmail.trim()}
                  onCheckedChange={setSendConfirmationEmail}
                />
              </div>
            </section>
          </form>

          {/* Sticky Footer */}
          <SheetFooter className="border-t border-border/70 bg-muted/20 px-6 py-4 flex-row items-center justify-between gap-4 shrink-0">
            <div className="text-xs text-muted-foreground tabular-nums">
              <span className="font-semibold text-foreground text-sm">
                €{numericTotal.toFixed(2)}
              </span>{" "}
              toplam ·{" "}
              <span className="font-medium text-foreground">
                €{remainingAmount.toFixed(2)}
              </span>{" "}
              kalan
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                form="manual-booking-form"
                disabled={isSubmitting}
              >
                {isSubmitting ? "Kaydediliyor..." : "Save Manual Booking"}
              </Button>
            </div>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </>
  );
}
