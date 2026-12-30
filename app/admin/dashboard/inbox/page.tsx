"use client";

import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Copy,
  Eye,
  FlaskConical,
  Inbox,
  Mail,
  RefreshCcw,
  Search,
  Send,
  Settings,
  SkipForward,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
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
import { Textarea } from "@/components/ui/textarea";
import type {
  AiReplyDecision,
  InboundEmailRecord,
} from "@/lib/inbound-email/types";
import { defaultSettings, type SiteSettings } from "@/lib/settings-service";

interface InboxStats {
  total: number;
  replied: number;
  pending: number;
  skipped: number;
  failed: number;
}

const STATUS_BADGE_MAP: Record<
  string,
  {
    label: string;
    variant: "default" | "secondary" | "destructive" | "outline";
  }
> = {
  replied: { label: "Replied", variant: "default" },
  draft: { label: "Draft Ready", variant: "secondary" },
  needs_human: { label: "Needs Review", variant: "destructive" },
  skipped: { label: "Skipped", variant: "outline" },
  failed: { label: "Failed", variant: "destructive" },
  received: { label: "Processing", variant: "outline" },
};

const CATEGORY_LABELS: Record<string, string> = {
  booking_inquiry: "Booking Inquiry",
  pricing_question: "Pricing",
  existing_booking: "Existing Booking",
  location_question: "Locations",
  custom_request: "Custom Shoot",
  spam_or_automated: "Spam / Auto",
  needs_human: "Escalated",
};

export default function AdminInboxPage() {
  const [emails, setEmails] = useState<InboundEmailRecord[]>([]);
  const [stats, setStats] = useState<InboxStats>({
    total: 0,
    replied: 0,
    pending: 0,
    skipped: 0,
    failed: 0,
  });
  const [settings, setSettings] = useState<SiteSettings>(defaultSettings);
  const [migrationRequired, setMigrationRequired] = useState(false);
  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);

  const [statusFilter, setStatusFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Selected email inspector sheet
  const [selectedEmail, setSelectedEmail] = useState<InboundEmailRecord | null>(
    null,
  );
  const [editSubject, setEditSubject] = useState("");
  const [editReplyText, setEditReplyText] = useState("");
  const [previewReplyHtml, setPreviewReplyHtml] = useState<string | null>(null);
  const [inspectorView, setInspectorView] = useState<"edit" | "preview">(
    "edit",
  );
  const [simView, setSimView] = useState<"preview" | "text">("preview");
  const [actionLoading, setActionLoading] = useState<
    "send" | "regenerate" | "skip" | null
  >(null);

  // Simulator dialog
  const [simOpen, setSimOpen] = useState(false);
  const [simFrom, setSimFrom] = useState("Elena Petrova <elena@example.com>");
  const [simSubject, setSimSubject] = useState(
    "Rooftop flying dress photoshoot in Istanbul next week",
  );
  const [simBody, setSimBody] = useState(
    "Hi! My husband and I are visiting Istanbul next Thursday. How much is the flying dress rooftop photoshoot for two people, do we need to pay a deposit in advance, and how quickly do we get the edited photos?",
  );
  const [simLoading, setSimLoading] = useState(false);
  const [simResult, setSimResult] = useState<{
    blocked: boolean;
    reason?: string;
    matchedBookingId?: string | null;
    decision: AiReplyDecision | null;
    replyHtml: string | null;
  } | null>(null);

  const fetchInbox = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (searchQuery.trim()) params.set("search", searchQuery.trim());

      const res = await fetch(`/api/admin/inbox?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setEmails(data.emails || []);
        setStats(
          data.stats || {
            total: 0,
            replied: 0,
            pending: 0,
            skipped: 0,
            failed: 0,
          },
        );
        setMigrationRequired(Boolean(data.migrationRequired));
      }
    } catch (err) {
      console.error("Failed to fetch inbox:", err);
      toast.error("Failed to load inbound emails.");
    }
  }, [statusFilter, searchQuery]);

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
    Promise.all([fetchInbox(), fetchSettings()]).finally(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [fetchInbox, fetchSettings]);

  const patchQuickSetting = async (patch: Partial<SiteSettings>) => {
    setSavingSettings(true);
    setSettings((prev) => ({ ...prev, ...patch }));
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error("Failed to save setting");
      toast.success("Auto-reply configuration updated.");
    } catch {
      toast.error("Failed to update auto-reply settings.");
      fetchSettings();
    } finally {
      setSavingSettings(false);
    }
  };

  const openInspector = (item: InboundEmailRecord) => {
    setSelectedEmail(item);
    setEditSubject(
      item.reply_subject || `Re: ${item.subject || "Your Inquiry"}`,
    );
    setEditReplyText(item.reply_text || "");
    setPreviewReplyHtml(item.reply_html || null);
    setInspectorView(
      item.status === "replied" && item.reply_html ? "preview" : "edit",
    );
  };

  const handleReplyAction = async (
    action: "send" | "regenerate" | "mark_skipped",
  ) => {
    if (!selectedEmail) return;
    setActionLoading(
      action === "send"
        ? "send"
        : action === "regenerate"
          ? "regenerate"
          : "skip",
    );
    try {
      const res = await fetch(`/api/admin/inbox/${selectedEmail.id}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          ...(action === "send"
            ? { replySubject: editSubject, replyText: editReplyText }
            : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Action failed");

      if (action === "regenerate" && data.decision) {
        setEditSubject(data.decision.reply_subject || editSubject);
        setEditReplyText(data.decision.reply_text || "");
        setPreviewReplyHtml(data.replyHtml || null);
        toast.success("AI regenerated a fresh reply draft.");
      } else if (action === "send") {
        toast.success("Reply sent via Resend!");
        setSelectedEmail(null);
      } else {
        toast.success("Marked as handled.");
        setSelectedEmail(null);
      }
      await fetchInbox();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action failed");
    } finally {
      setActionLoading(null);
    }
  };

  const handleSimulate = async () => {
    setSimLoading(true);
    setSimResult(null);
    try {
      const res = await fetch("/api/admin/inbox/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          from: simFrom,
          subject: simSubject,
          body: simBody,
          customInstructions: settings.ai_auto_reply_instructions || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Simulation failed");
      setSimResult(data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Simulation failed");
    } finally {
      setSimLoading(false);
    }
  };

  const webhookUrl = `${(settings.app_base_url || "https://istanbulportrait.com").replace(/\/+$/, "")}/api/webhooks/resend-inbound`;
  const hasWebhookSecret = Boolean(settings.resend_webhook_secret);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Bot className="w-6 h-6 text-primary" />
            Resend Inbox AI Auto-Reply
          </h1>
          <p className="text-sm text-muted-foreground">
            Automatically classifies incoming Resend Inbox emails and replies
            using live packages, prices, availability, and bookings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Dialog open={simOpen} onOpenChange={setSimOpen}>
            <DialogTrigger
              render={
                <Button variant="outline" size="sm">
                  <FlaskConical className="w-4 h-4 mr-2" />
                  Test AI Simulator
                </Button>
              }
            />
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-primary" />
                  Dry-Run AI Reply Simulator
                </DialogTitle>
                <DialogDescription>
                  Test how Gemini classifies and replies to any customer email
                  using your live Supabase packages & pricing. No real email is
                  sent.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 pt-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>From</Label>
                    <Input
                      value={simFrom}
                      onChange={(e) => setSimFrom(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Subject</Label>
                    <Input
                      value={simSubject}
                      onChange={(e) => setSimSubject(e.target.value)}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Customer Email Body</Label>
                  <Textarea
                    rows={4}
                    value={simBody}
                    onChange={(e) => setSimBody(e.target.value)}
                  />
                </div>
                <Button
                  onClick={handleSimulate}
                  disabled={simLoading}
                  className="w-full"
                >
                  {simLoading ? (
                    <Spinner className="w-4 h-4 mr-2" />
                  ) : (
                    <Sparkles className="w-4 h-4 mr-2" />
                  )}
                  Generate Simulated AI Reply
                </Button>

                {simResult && (
                  <div className="rounded-xl border border-border p-4 space-y-3 bg-muted/20">
                    {simResult.blocked ? (
                      <div className="text-sm text-amber-600 font-medium">
                        Blocked by anti-loop guardrail: {simResult.reason}
                      </div>
                    ) : (
                      simResult.decision && (
                        <>
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <Badge variant="secondary">
                              Locale:{" "}
                              {simResult.decision.detected_locale.toUpperCase()}
                            </Badge>
                            <Badge variant="outline">
                              {CATEGORY_LABELS[simResult.decision.category] ||
                                simResult.decision.category}
                            </Badge>
                            <Badge
                              variant={
                                simResult.decision.should_auto_reply
                                  ? "default"
                                  : "destructive"
                              }
                            >
                              {simResult.decision.should_auto_reply
                                ? "Auto-Reply Eligible"
                                : "Escalated to Human"}
                            </Badge>
                            <Badge variant="outline" className="tabular-nums">
                              Confidence:{" "}
                              {Math.round(simResult.decision.confidence * 100)}%
                            </Badge>
                            {simResult.matchedBookingId && (
                              <Badge variant="default">
                                Matched Booking: {simResult.matchedBookingId}
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground">
                            <strong>Summary:</strong>{" "}
                            {simResult.decision.summary}
                          </p>
                          <div className="rounded-lg bg-background border p-3 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-xs font-semibold text-muted-foreground truncate">
                                Subject: {simResult.decision.reply_subject}
                              </p>
                              {simResult.replyHtml && (
                                <div className="flex items-center gap-1 shrink-0">
                                  <Button
                                    type="button"
                                    size="xs"
                                    variant={
                                      simView === "preview"
                                        ? "default"
                                        : "ghost"
                                    }
                                    onClick={() => setSimView("preview")}
                                  >
                                    <Eye className="w-3 h-3 mr-1" />
                                    Email Preview
                                  </Button>
                                  <Button
                                    type="button"
                                    size="xs"
                                    variant={
                                      simView === "text" ? "default" : "ghost"
                                    }
                                    onClick={() => setSimView("text")}
                                  >
                                    Text
                                  </Button>
                                </div>
                              )}
                            </div>
                            {simView === "preview" && simResult.replyHtml ? (
                              <iframe
                                title="Simulated branded email preview"
                                srcDoc={simResult.replyHtml}
                                sandbox=""
                                className="w-full h-[420px] rounded-md border bg-white"
                              />
                            ) : (
                              <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-foreground">
                                {simResult.decision.reply_text}
                              </pre>
                            )}
                          </div>
                        </>
                      )
                    )}
                  </div>
                )}
              </div>
            </DialogContent>
          </Dialog>

          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchInbox()}
            disabled={loading}
          >
            <RefreshCcw className="w-4 h-4 mr-2" />
            Refresh
          </Button>
          <Button
            variant="outline"
            size="sm"
            nativeButton={false}
            render={
              <Link href="/admin/dashboard/settings">
                <Settings className="w-4 h-4 mr-2" />
                Settings
              </Link>
            }
          />
        </div>
      </div>

      {/* Setup Warnings */}
      {migrationRequired && (
        <Card className="border-amber-500/50 bg-amber-500/5">
          <CardContent className="pt-6 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-sm space-y-1">
              <p className="font-semibold text-foreground">
                Database Migration Required
              </p>
              <p className="text-muted-foreground">
                Run{" "}
                <code className="text-xs bg-muted px-1.5 py-0.5 rounded">
                  supabase/migrations/20261231000000_resend_inbox_auto_reply.sql
                </code>{" "}
                in Supabase SQL Editor to create the <code>inbound_emails</code>{" "}
                table and settings columns.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Quick Control Bar */}
      <Card>
        <CardContent className="pt-6 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          <div className="lg:col-span-4 flex items-center justify-between gap-4 rounded-xl border border-border/60 p-3.5 bg-muted/20">
            <div>
              <p className="text-sm font-semibold">AI Auto-Responder</p>
              <p className="text-xs text-muted-foreground">
                {settings.ai_auto_reply_enabled
                  ? settings.ai_auto_reply_mode === "auto"
                    ? "Active — sending instant replies"
                    : "Active — saving drafts for review"
                  : "Paused — logging & drafting only"}
              </p>
            </div>
            <Switch
              disabled={savingSettings}
              checked={Boolean(settings.ai_auto_reply_enabled)}
              onCheckedChange={(checked) =>
                patchQuickSetting({ ai_auto_reply_enabled: Boolean(checked) })
              }
            />
          </div>

          <div className="lg:col-span-3 space-y-1">
            <Label className="text-xs text-muted-foreground">Reply Mode</Label>
            <Select
              disabled={savingSettings}
              value={settings.ai_auto_reply_mode || "draft"}
              onValueChange={(val) =>
                patchQuickSetting({
                  ai_auto_reply_mode: val === "auto" ? "auto" : "draft",
                })
              }
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="draft">Draft Review (Safe)</SelectItem>
                <SelectItem value="auto">Auto-Reply (Instant)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="lg:col-span-5 space-y-1">
            <div className="flex items-center justify-between">
              <Label className="text-xs text-muted-foreground">
                Resend Webhook URL
              </Label>
              <Badge
                variant={hasWebhookSecret ? "default" : "outline"}
                className="text-[10px]"
              >
                {hasWebhookSecret
                  ? "Signing Secret Configured"
                  : "Set Signing Secret in Settings"}
              </Badge>
            </div>
            <div className="flex gap-2">
              <Input
                readOnly
                className="font-mono text-xs"
                value={webhookUrl}
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Copy webhook URL"
                onClick={() => {
                  navigator.clipboard.writeText(webhookUrl);
                  toast.success("Webhook URL copied!");
                }}
              >
                <Copy className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Stats Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Received</CardDescription>
            <CardTitle className="text-2xl">{stats.total}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Replied</CardDescription>
            <CardTitle className="text-2xl text-emerald-600">
              {stats.replied}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Drafts / Needs Review</CardDescription>
            <CardTitle className="text-2xl text-amber-600">
              {stats.pending}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Skipped / Spam</CardDescription>
            <CardTitle className="text-2xl text-muted-foreground">
              {stats.skipped}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Filters & Table */}
      <Card>
        <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <Tabs
            value={statusFilter}
            onValueChange={setStatusFilter}
            className="w-full md:w-auto"
          >
            <TabsList>
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="needs_human">Needs Review</TabsTrigger>
              <TabsTrigger value="draft">Drafts</TabsTrigger>
              <TabsTrigger value="replied">Replied</TabsTrigger>
              <TabsTrigger value="skipped">Skipped</TabsTrigger>
              <TabsTrigger value="failed">Failed</TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Search sender, subject, summary..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </CardHeader>

        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Spinner className="w-6 h-6" />
            </div>
          ) : emails.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 text-center space-y-2">
              <Inbox className="w-10 h-10 text-muted-foreground/50" />
              <p className="font-medium">No inbound emails yet</p>
              <p className="text-sm text-muted-foreground max-w-md">
                Connect Resend Webhooks (<code>inbox.email.received</code> or{" "}
                <code>email.received</code>) to the endpoint above, or use{" "}
                <strong>Test AI Simulator</strong> to preview replies now.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Sender</TableHead>
                    <TableHead>Subject & AI Summary</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Lang</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Received</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {emails.map((item) => {
                    const badge = STATUS_BADGE_MAP[item.status] || {
                      label: item.status,
                      variant: "outline" as const,
                    };
                    return (
                      <TableRow
                        key={item.id}
                        className="cursor-pointer hover:bg-muted/40"
                        onClick={() => openInspector(item)}
                      >
                        <TableCell className="max-w-[200px]">
                          <p className="font-medium truncate">
                            {item.from_name || item.from_email}
                          </p>
                          {item.from_name && (
                            <p className="text-xs text-muted-foreground truncate">
                              {item.from_email}
                            </p>
                          )}
                        </TableCell>
                        <TableCell className="max-w-[340px]">
                          <p className="font-medium truncate">
                            {item.subject || "(No subject)"}
                          </p>
                          {item.ai_summary && (
                            <p className="text-xs text-muted-foreground truncate">
                              {item.ai_summary}
                            </p>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-xs">
                            {item.category
                              ? CATEGORY_LABELS[item.category] || item.category
                              : "—"}
                          </Badge>
                        </TableCell>
                        <TableCell className="uppercase text-xs text-muted-foreground">
                          {item.detected_locale || "en"}
                        </TableCell>
                        <TableCell>
                          <Badge variant={badge.variant}>{badge.label}</Badge>
                        </TableCell>
                        <TableCell className="text-right text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                          {new Date(item.created_at).toLocaleString()}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Email Detail & Reply Inspector Sheet */}
      <Sheet
        open={Boolean(selectedEmail)}
        onOpenChange={(open) => {
          if (!open) setSelectedEmail(null);
        }}
      >
        <SheetContent className="w-full sm:max-w-2xl overflow-y-auto p-6">
          {selectedEmail && (
            <div className="space-y-6">
              <SheetHeader className="p-0">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <Badge
                    variant={
                      STATUS_BADGE_MAP[selectedEmail.status]?.variant ||
                      "outline"
                    }
                  >
                    {STATUS_BADGE_MAP[selectedEmail.status]?.label ||
                      selectedEmail.status}
                  </Badge>
                  {selectedEmail.category && (
                    <Badge variant="outline">
                      {CATEGORY_LABELS[selectedEmail.category] ||
                        selectedEmail.category}
                    </Badge>
                  )}
                  <Badge variant="secondary" className="uppercase">
                    {selectedEmail.detected_locale}
                  </Badge>
                  {selectedEmail.ai_confidence !== null && (
                    <Badge variant="outline" className="tabular-nums">
                      {Math.round(Number(selectedEmail.ai_confidence) * 100)}%
                      confidence
                    </Badge>
                  )}
                </div>
                <SheetTitle className="text-lg">
                  {selectedEmail.subject || "(No subject)"}
                </SheetTitle>
                <SheetDescription>
                  From:{" "}
                  {selectedEmail.from_name
                    ? `${selectedEmail.from_name} <${selectedEmail.from_email}>`
                    : selectedEmail.from_email}{" "}
                  · {new Date(selectedEmail.created_at).toLocaleString()}
                </SheetDescription>
              </SheetHeader>

              {selectedEmail.skip_reason && (
                <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
                  <strong>Note:</strong> {selectedEmail.skip_reason}
                </div>
              )}

              {selectedEmail.error_message && (
                <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
                  <strong>Error:</strong> {selectedEmail.error_message}
                </div>
              )}

              {selectedEmail.matched_booking_id && (
                <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs flex items-center justify-between">
                  <span>
                    Matched existing customer booking:{" "}
                    <strong>{selectedEmail.matched_booking_id}</strong>
                  </span>
                  <Link
                    href="/admin/dashboard/bookings"
                    className="underline font-medium"
                  >
                    View Bookings
                  </Link>
                </div>
              )}

              {/* Original Incoming Email */}
              <div className="space-y-2">
                <Label className="text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5" />
                  Incoming Message
                </Label>
                <div className="rounded-xl border bg-muted/25 p-4 max-h-60 overflow-y-auto">
                  <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-foreground">
                    {selectedEmail.text_body || "(Empty message body)"}
                  </pre>
                </div>
              </div>

              {/* Editable AI Reply */}
              <div className="space-y-3 border-t pt-4">
                <div className="flex items-center justify-between">
                  <Label className="text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-primary" />
                    {selectedEmail.status === "replied"
                      ? "Sent Reply"
                      : "AI Reply Draft (Editable)"}
                  </Label>
                  {selectedEmail.status !== "replied" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={actionLoading !== null}
                      onClick={() => handleReplyAction("regenerate")}
                    >
                      {actionLoading === "regenerate" ? (
                        <Spinner className="w-3.5 h-3.5 mr-1.5" />
                      ) : (
                        <RefreshCcw className="w-3.5 h-3.5 mr-1.5" />
                      )}
                      Regenerate
                    </Button>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">Reply Subject</Label>
                  <Input
                    value={editSubject}
                    onChange={(e) => setEditSubject(e.target.value)}
                    disabled={selectedEmail.status === "replied"}
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs">Reply Body</Label>
                    {previewReplyHtml && (
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          size="xs"
                          variant={
                            inspectorView === "edit" ? "secondary" : "ghost"
                          }
                          onClick={() => setInspectorView("edit")}
                        >
                          Edit Text
                        </Button>
                        <Button
                          type="button"
                          size="xs"
                          variant={
                            inspectorView === "preview" ? "secondary" : "ghost"
                          }
                          onClick={() => setInspectorView("preview")}
                        >
                          <Eye className="w-3 h-3 mr-1" />
                          Branded Preview
                        </Button>
                      </div>
                    )}
                  </div>
                  {inspectorView === "preview" && previewReplyHtml ? (
                    <iframe
                      title="Branded Resend email preview"
                      srcDoc={previewReplyHtml}
                      sandbox=""
                      className="w-full h-[460px] rounded-xl border bg-white"
                    />
                  ) : (
                    <Textarea
                      rows={10}
                      value={editReplyText}
                      onChange={(e) => setEditReplyText(e.target.value)}
                      disabled={selectedEmail.status === "replied"}
                    />
                  )}
                </div>

                {selectedEmail.status === "replied" ? (
                  <div className="flex items-center gap-2 text-sm text-emerald-600 font-medium">
                    <CheckCircle2 className="w-4 h-4" />
                    Sent at{" "}
                    {selectedEmail.replied_at
                      ? new Date(selectedEmail.replied_at).toLocaleString()
                      : "—"}
                    {selectedEmail.resend_reply_id && (
                      <span className="text-xs text-muted-foreground font-mono">
                        ({selectedEmail.resend_reply_id})
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2 pt-2">
                    <Button
                      disabled={actionLoading !== null || !editReplyText.trim()}
                      onClick={() => handleReplyAction("send")}
                      className="flex-1"
                    >
                      {actionLoading === "send" ? (
                        <Spinner className="w-4 h-4 mr-2" />
                      ) : (
                        <Send className="w-4 h-4 mr-2" />
                      )}
                      Approve & Send Reply via Resend
                    </Button>
                    <Button
                      variant="outline"
                      disabled={actionLoading !== null}
                      onClick={() => handleReplyAction("mark_skipped")}
                    >
                      <SkipForward className="w-4 h-4 mr-2" />
                      Mark Handled
                    </Button>
                  </div>
                )}
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
