"use client";

import {
  Calendar,
  CheckCircle2,
  CloudDownload,
  Copy,
  Download,
  ExternalLink,
  FlaskConical,
  Megaphone,
  Play,
  RefreshCcw,
  Search,
  Send,
  Share2,
  UserMinus,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { defaultSettings, type SiteSettings } from "@/lib/settings-service";

interface LeadRow {
  id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  lead_source: string;
  locale: string | null;
  travel_date: string | null;
  marketing_consent: boolean;
  unsubscribed_at: string | null;
  drip_stage: number;
  last_drip_sent_at: string | null;
  converted_booking_id: string | null;
  created_at: string;
}

interface MarketingLogRow {
  id: string;
  email: string;
  campaign_type: string;
  campaign_key: string;
  locale: string;
  subject: string;
  status: string;
  error_message: string | null;
  sent_at: string;
}

interface DripSummary {
  dryRun: boolean;
  convertedMarked: number;
  travelDripSent: number;
  recoveryDripSent: number;
  skipped: number;
  failed: number;
  preview: Array<{
    leadId: string;
    email: string;
    campaignType: string;
    campaignKey: string;
    locale: string;
    travelDate: string | null;
  }>;
}

interface ResendSyncResult {
  audienceId: string | null;
  resendContactsFound: number;
  importedToSupabase: number;
  unsubscribesSyncedFromResend: number;
  pushedToResend: number;
  unsubscribesSyncedToResend: number;
  convertedLinked: number;
}

const CAMPAIGN_LABELS: Record<string, string> = {
  travel_welcome: "Travel Guide Welcome",
  travel_nodate_3d: "3d Follow-up (Add Travel Date)",
  travel_14d: "14d Before Arrival",
  travel_3d: "3d Before Arrival",
  recovery_1h: "Recovery Step 1 (1h)",
  recovery_24h: "Recovery Step 2 (24h)",
  recovery_72h: "Recovery Step 3 (72h + Promo)",
};

export default function AdminMarketingPage() {
  const [leads, setLeads] = useState<LeadRow[]>([]);
  const [logs, setLogs] = useState<MarketingLogRow[]>([]);
  const [stats, setStats] = useState({
    totalLeads: 0,
    travelGuideLeads: 0,
    recoveryOpenLeads: 0,
    convertedLeads: 0,
    unsubscribedLeads: 0,
    emailsSent: 0,
  });
  const [settings, setSettings] = useState<SiteSettings>(defaultSettings);
  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [runningAction, setRunningAction] = useState<
    "dry_run" | "run_now" | "sync_resend" | "meta_crm_sync" | null
  >(null);
  const [lastSummary, setLastSummary] = useState<DripSummary | null>(null);
  const [lastSync, setLastSync] = useState<ResendSyncResult | null>(null);
  const [adLocale, setAdLocale] = useState("en");
  const [filter, setFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  const fetchDashboard = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (filter !== "all") params.set("filter", filter);
      if (searchQuery.trim()) params.set("search", searchQuery.trim());

      const res = await fetch(`/api/admin/marketing?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setLeads(data.leads || []);
        setLogs(data.logs || []);
        if (data.stats) setStats(data.stats);
      }
    } catch (err) {
      console.error("Failed to load marketing data:", err);
      toast.error("Failed to load marketing automation data.");
    }
  }, [filter, searchQuery]);

  const fetchSettings = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/settings");
      if (res.ok) {
        const data = await res.json();
        setSettings({ ...defaultSettings, ...data });
      }
    } catch (err) {
      console.error("Failed to load settings:", err);
    }
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([fetchDashboard(), fetchSettings()]).finally(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [fetchDashboard, fetchSettings]);

  const patchSetting = async (patch: Partial<SiteSettings>) => {
    setSavingSettings(true);
    setSettings((prev) => ({ ...prev, ...patch }));
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error("Failed to save setting");
      toast.success("Marketing automation setting saved.");
    } catch {
      toast.error("Failed to update setting.");
      fetchSettings();
    } finally {
      setSavingSettings(false);
    }
  };

  const triggerCycle = async (
    action: "dry_run" | "run_now" | "sync_resend",
  ) => {
    setRunningAction(action);
    try {
      const res = await fetch("/api/admin/marketing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Action failed");

      if (action === "sync_resend" && data.syncSummary) {
        setLastSync(data.syncSummary);
        toast.success(
          `Resend sync complete: ${data.syncSummary.resendContactsFound} contacts checked, ${data.syncSummary.importedToSupabase} imported.`,
        );
        await fetchDashboard();
      } else {
        setLastSummary(data.summary);
        if (action === "dry_run") {
          toast.success(
            `Dry-run ready: ${data.summary.preview?.length || 0} eligible emails queued.`,
          );
        } else {
          const sentCount =
            (data.summary.travelDripSent || 0) +
            (data.summary.recoveryDripSent || 0);
          toast.success(`Drip cycle finished: ${sentCount} emails sent.`);
          await fetchDashboard();
        }
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action failed");
    } finally {
      setRunningAction(null);
    }
  };

  const handleMetaCrmSync = async () => {
    setRunningAction("meta_crm_sync");
    try {
      const res = await fetch("/api/admin/meta-crm-sync", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Meta CRM sync failed");
      const sent = Number(data.sent ?? 0);
      const failed = Number(data.failed ?? 0);
      if (failed > 0 && sent === 0) {
        toast.error(
          `Meta CRM Sync failed for all ${failed} events. Check server logs.`,
        );
      } else if (failed > 0) {
        toast.warning(`Meta CRM Sync partial: ${sent} sent, ${failed} failed.`);
      } else {
        toast.success(`Meta CRM Sync complete: ${sent} buyer events synced.`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Meta CRM sync failed");
    } finally {
      setRunningAction(null);
    }
  };

  const baseUrl = (
    settings.app_base_url || "https://istanbulportrait.com"
  ).replace(/\/+$/, "");
  const adLandingUrl = `${baseUrl}/${adLocale}/istanbul-photo-guide`;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Megaphone className="w-6 h-6 text-primary" />
            Marketing Drip &amp; Lead Recovery
          </h1>
          <p className="text-sm text-muted-foreground">
            GDPR/KVKK-compliant travel-date drip (System 1) and 3-step booking
            recovery automation (System 2) with one-click unsubscribe.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={runningAction !== null}
            onClick={() => triggerCycle("sync_resend")}
          >
            {runningAction === "sync_resend" ? (
              <Spinner className="w-4 h-4 mr-2" />
            ) : (
              <CloudDownload className="w-4 h-4 mr-2" />
            )}
            Sync Resend Contacts
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={runningAction !== null}
            onClick={() => triggerCycle("dry_run")}
          >
            {runningAction === "dry_run" ? (
              <Spinner className="w-4 h-4 mr-2" />
            ) : (
              <FlaskConical className="w-4 h-4 mr-2" />
            )}
            Dry-Run Preview
          </Button>
          <Button
            size="sm"
            disabled={runningAction !== null}
            onClick={() => triggerCycle("run_now")}
          >
            {runningAction === "run_now" ? (
              <Spinner className="w-4 h-4 mr-2" />
            ) : (
              <Play className="w-4 h-4 mr-2" />
            )}
            Run Drip Cycle Now
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchDashboard()}
            disabled={loading}
          >
            <RefreshCcw className="w-4 h-4 mr-2" />
            Refresh
          </Button>
        </div>
      </div>

      {/* System 1 & System 2 Switches */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardContent className="pt-6 flex items-center justify-between gap-4">
            <div>
              <p className="font-semibold text-sm flex items-center gap-2">
                <Calendar className="w-4 h-4 text-primary" />
                System 1: Travel-Date Drip (14d &amp; 3d Before Arrival)
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Sends localized golden-hour reminders &amp; promo codes to
                opted-in travel guide subscribers before they land in Istanbul.
              </p>
            </div>
            <Switch
              disabled={savingSettings}
              checked={Boolean(settings.marketing_drip_enabled)}
              onCheckedChange={(checked) =>
                patchSetting({ marketing_drip_enabled: Boolean(checked) })
              }
            />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6 flex items-center justify-between gap-4">
            <div>
              <p className="font-semibold text-sm flex items-center gap-2">
                <Send className="w-4 h-4 text-primary" />
                System 2: Booking-Started Recovery (1h → 24h → 72h)
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Follows up unconverted booking leads automatically and stops
                instantly once they confirm a booking or unsubscribe.
              </p>
            </div>
            <Switch
              disabled={savingSettings}
              checked={Boolean(settings.booking_recovery_drip_enabled)}
              onCheckedChange={(checked) =>
                patchSetting({
                  booking_recovery_drip_enabled: Boolean(checked),
                })
              }
            />
          </CardContent>
        </Card>
      </div>

      {/* Resend Sync Result Banner */}
      {lastSync && (
        <Card className="border-emerald-500/40 bg-emerald-500/5">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              Resend Contacts Sync Completed
            </CardTitle>
            <CardDescription className="text-xs">
              Resend contacts found: {lastSync.resendContactsFound} · Newly
              imported to Supabase: {lastSync.importedToSupabase} · Pushed to
              Resend: {lastSync.pushedToResend} · Unsubscribes synced:{" "}
              {lastSync.unsubscribesSyncedFromResend +
                lastSync.unsubscribesSyncedToResend}{" "}
              · Already converted bookings linked: {lastSync.convertedLinked}
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      {/* Dry-run / Last Execution Result Banner */}
      {lastSummary && (
        <Card className="border-primary/40 bg-primary/5">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">
              {lastSummary.dryRun
                ? "Dry-Run Preview Result (No Emails Sent)"
                : "Last Drip Cycle Summary"}
            </CardTitle>
            <CardDescription className="text-xs">
              Converted auto-stopped: {lastSummary.convertedMarked} · Travel
              drip sent: {lastSummary.travelDripSent} · Recovery drip sent:{" "}
              {lastSummary.recoveryDripSent} · Skipped: {lastSummary.skipped} ·
              Failed: {lastSummary.failed}
            </CardDescription>
          </CardHeader>
          {lastSummary.preview && lastSummary.preview.length > 0 && (
            <CardContent className="pt-2">
              <div className="space-y-1.5 max-h-48 overflow-y-auto text-xs">
                {lastSummary.preview.map((item) => (
                  <div
                    key={`${item.leadId}-${item.campaignKey}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-background px-3 py-2 border"
                  >
                    <span className="font-medium">{item.email}</span>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">
                        {CAMPAIGN_LABELS[item.campaignKey] || item.campaignKey}
                      </Badge>
                      <Badge variant="secondary" className="uppercase">
                        {item.locale}
                      </Badge>
                      {item.travelDate && (
                        <span className="text-muted-foreground tabular-nums">
                          {item.travelDate}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          )}
        </Card>
      )}

      {/* Module C: Meta Lookalike + Google Ads Customer Match & Ad Landing Hub */}
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-base flex items-center gap-2">
            <Share2 className="w-4 h-4 text-primary" />
            Paid Ads Audience Sync (Meta Lookalike &amp; Google Ads Customer
            Match)
          </CardTitle>
          <CardDescription className="text-xs">
            Export SHA-256 hashed buyer lists with real tourist ISO-2 country
            codes for Meta 1%–2% Value-Based Lookalikes and Google Ads
            &ldquo;In-Market: Trips to Istanbul&rdquo; campaigns, then route ad
            traffic into your System 1 Free Istanbul Photo Guide page.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Meta Lookalike Box */}
            <div className="rounded-xl border border-border/70 bg-muted/20 p-4 space-y-3">
              <div>
                <p className="font-semibold text-sm">
                  Meta Ads (Instagram / Facebook)
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Value-based CSV (email, phone, fn, ln, country, value,
                  LOOKALIKE_VALUE) using real buyer country codes.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  nativeButton={false}
                  render={
                    <a href="/api/admin/meta-audience?status=buyers" download>
                      <Download className="w-3.5 h-3.5 mr-1.5" />
                      Download Meta CSV (Buyers)
                    </a>
                  }
                />
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={runningAction !== null}
                  onClick={handleMetaCrmSync}
                >
                  {runningAction === "meta_crm_sync" ? (
                    <Spinner className="w-3.5 h-3.5 mr-1.5" />
                  ) : (
                    <Send className="w-3.5 h-3.5 mr-1.5" />
                  )}
                  Sync Meta CAPI CRM
                </Button>
              </div>
            </div>

            {/* Google Ads Customer Match Box */}
            <div className="rounded-xl border border-border/70 bg-muted/20 p-4 space-y-3">
              <div>
                <p className="font-semibold text-sm">
                  Google Ads Customer Match
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Official Google spec (Email, Phone, First Name, Last Name,
                  Country, Zip) with E.164 + phones &amp; unhashed ISO-2
                  country.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  nativeButton={false}
                  render={
                    <a
                      href="/api/admin/google-audience?segment=buyers"
                      download
                    >
                      <Download className="w-3.5 h-3.5 mr-1.5" />
                      Google CSV (Buyers)
                    </a>
                  }
                />
                <Button
                  size="sm"
                  variant="outline"
                  nativeButton={false}
                  render={
                    <a href="/api/admin/google-audience?segment=all" download>
                      <Download className="w-3.5 h-3.5 mr-1.5" />
                      Google CSV (Buyers + Opt-in Leads)
                    </a>
                  }
                />
              </div>
            </div>
          </div>

          {/* Ad Destination Landing Page URL Picker */}
          <div className="rounded-xl border border-border/70 bg-background p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                System 1 Lead-Magnet Ad Destination URL
              </p>
              <div className="flex items-center gap-1">
                {["en", "ru", "de", "fr", "es", "ro"].map((loc) => (
                  <Button
                    key={loc}
                    type="button"
                    size="xs"
                    variant={adLocale === loc ? "default" : "ghost"}
                    className="uppercase"
                    onClick={() => setAdLocale(loc)}
                  >
                    {loc}
                  </Button>
                ))}
              </div>
            </div>
            <div className="flex gap-2">
              <Input
                readOnly
                value={adLandingUrl}
                className="font-mono text-xs"
              />
              <Button
                type="button"
                size="icon"
                variant="outline"
                aria-label="Copy ad landing URL"
                onClick={() => {
                  navigator.clipboard.writeText(adLandingUrl);
                  toast.success("Ad landing URL copied!");
                }}
              >
                <Copy className="w-4 h-4" />
              </Button>
              <Button
                size="icon"
                variant="outline"
                aria-label="Open ad landing page"
                nativeButton={false}
                render={
                  <a
                    href={adLandingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                }
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3 tabular-nums">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Leads</CardDescription>
            <CardTitle className="text-2xl">{stats.totalLeads}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Travel Guide</CardDescription>
            <CardTitle className="text-2xl text-primary">
              {stats.travelGuideLeads}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Open Recovery</CardDescription>
            <CardTitle className="text-2xl text-amber-600">
              {stats.recoveryOpenLeads}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Converted</CardDescription>
            <CardTitle className="text-2xl text-emerald-600">
              {stats.convertedLeads}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Unsubscribed</CardDescription>
            <CardTitle className="text-2xl text-muted-foreground">
              {stats.unsubscribedLeads}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Drip Emails Sent</CardDescription>
            <CardTitle className="text-2xl">{stats.emailsSent}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Leads Pipeline Table */}
      <Card>
        <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <Tabs value={filter} onValueChange={setFilter}>
            <TabsList>
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="travel_guide">Travel Guide</TabsTrigger>
              <TabsTrigger value="resend_audience">Resend Audience</TabsTrigger>
              <TabsTrigger value="booking_started">Booking Leads</TabsTrigger>
              <TabsTrigger value="converted">Converted</TabsTrigger>
              <TabsTrigger value="unsubscribed">Unsubscribed</TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Search email or name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </CardHeader>

        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-10">
              <Spinner className="w-6 h-6" />
            </div>
          ) : leads.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-10">
              No leads matching this filter.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Lead</TableHead>
                    <TableHead>Source</TableHead>
                    <TableHead>Travel Date</TableHead>
                    <TableHead>Lang</TableHead>
                    <TableHead>Drip Stage</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Captured</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {leads.map((lead) => (
                    <TableRow key={lead.id}>
                      <TableCell>
                        <p className="font-medium text-sm">
                          {[lead.first_name, lead.last_name]
                            .filter(Boolean)
                            .join(" ") || "—"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {lead.email || lead.phone || "—"}
                        </p>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">
                          {lead.lead_source}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs tabular-nums">
                        {lead.travel_date || "—"}
                      </TableCell>
                      <TableCell className="uppercase text-xs text-muted-foreground">
                        {lead.locale || "en"}
                      </TableCell>
                      <TableCell className="text-xs tabular-nums">
                        Stage {lead.drip_stage || 0} / 3
                      </TableCell>
                      <TableCell>
                        {lead.converted_booking_id ? (
                          <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30">
                            <CheckCircle2 className="w-3 h-3 mr-1" />
                            Converted
                          </Badge>
                        ) : lead.unsubscribed_at ? (
                          <Badge variant="secondary">
                            <UserMinus className="w-3 h-3 mr-1" />
                            Unsubscribed
                          </Badge>
                        ) : (
                          <Badge variant="outline">Active</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                        {new Date(lead.created_at).toLocaleDateString()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Sent Marketing Logs */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent Drip Deliveries</CardTitle>
          <CardDescription className="text-xs">
            Every automated marketing email sent by System 1 &amp; System 2
            (runs every 30 minutes via Vercel Cron).
          </CardDescription>
        </CardHeader>
        <CardContent>
          {logs.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              No automated marketing drip emails sent yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Recipient</TableHead>
                    <TableHead>Campaign</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Lang</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Sent At</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="text-sm font-medium">
                        {log.email}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">
                          {CAMPAIGN_LABELS[log.campaign_key] ||
                            log.campaign_key}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs max-w-[300px] truncate">
                        {log.subject}
                      </TableCell>
                      <TableCell className="uppercase text-xs text-muted-foreground">
                        {log.locale}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            log.status === "sent" ? "default" : "destructive"
                          }
                        >
                          {log.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                        {new Date(log.sent_at).toLocaleString()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
