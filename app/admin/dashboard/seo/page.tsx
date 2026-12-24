"use client";

import type { ExpectedIntent } from "@power-seo/content-analysis";
import {
  AlertTriangle,
  ExternalLink,
  FileSearch,
  Globe,
  Pencil,
  RefreshCw,
  Search,
  SearchCheck,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  SeoAnalysisPanel,
  SeoScoreBadge,
} from "@/components/admin/seo/seo-analysis-panel";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import type {
  AnalyzableEntitySummary,
  SiteSeoAnalysisResult,
} from "@/lib/seo/content-analyzer";

const ACTIVE_LOCALES = [
  { value: "en", label: "English (EN)" },
  { value: "ru", label: "Русский (RU)" },
  { value: "es", label: "Español (ES)" },
  { value: "fr", label: "Français (FR)" },
  { value: "de", label: "Deutsch (DE)" },
  { value: "ro", label: "Română (RO)" },
] as const;

const TYPE_LABELS: Record<AnalyzableEntitySummary["type"], string> = {
  page: "Core Page",
  package: "Package",
  location: "Location",
  blog: "Blog Post",
};

interface AuditSummary {
  totalPages: number;
  avgScore: number;
  goodCount: number;
  okCount: number;
  poorCount: number;
  missingMetaCount: number;
  cannibalizationCount: number;
  byType: {
    page: number;
    package: number;
    location: number;
    blog: number;
  };
}

export default function SeoAnalyzerAdminPage() {
  // Site Audit state
  const [locale, setLocale] = useState("en");
  const [respectLocaleChecks, setRespectLocaleChecks] = useState(true);
  const [isLoadingAudit, setIsLoadingAudit] = useState(true);
  const [baseUrl, setBaseUrl] = useState("https://istanbulportrait.com");
  const [summary, setSummary] = useState<AuditSummary | null>(null);
  const [items, setItems] = useState<AnalyzableEntitySummary[]>([]);
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [bandFilter, setBandFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"score_asc" | "score_desc" | "words">(
    "score_asc",
  );

  // Detail modal state
  const [selectedItem, setSelectedItem] =
    useState<AnalyzableEntitySummary | null>(null);
  const [detailAnalysis, setDetailAnalysis] =
    useState<SiteSeoAnalysisResult | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [detailKeyphrase, setDetailKeyphrase] = useState("");
  const [detailIntent, setDetailIntent] = useState<string>("auto");
  const [detailSource, setDetailSource] = useState<"live" | "cms">("live");

  // Live URL audit state
  const [urlInput, setUrlInput] = useState("/en");
  const [urlKeyphrase, setUrlKeyphrase] = useState("");
  const [urlIntent, setUrlIntent] = useState<string>("auto");
  const [urlProfile, setUrlProfile] = useState<string>("auto");
  const [isAuditingUrl, setIsAuditingUrl] = useState(false);
  const [urlResult, setUrlResult] = useState<{
    url: string;
    httpStatus: number;
    analysis: SiteSeoAnalysisResult;
  } | null>(null);

  // Draft / Manual checker state
  const [draftTitle, setDraftTitle] = useState("");
  const [draftMeta, setDraftMeta] = useState("");
  const [draftSlug, setDraftSlug] = useState("");
  const [draftKeyphrase, setDraftKeyphrase] = useState("");
  const [draftLocale, setDraftLocale] = useState("en");
  const [draftContent, setDraftContent] = useState("");

  const fetchSiteAudit = useCallback(async () => {
    setIsLoadingAudit(true);
    try {
      const params = new URLSearchParams({
        locale,
        respectLocaleChecks: String(respectLocaleChecks),
      });
      const res = await fetch(`/api/admin/seo-analysis?${params.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to load SEO audit");
      }
      setBaseUrl(data.baseUrl || "https://istanbulportrait.com");
      setSummary(data.summary);
      setItems(data.items || []);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to load SEO audit",
      );
    } finally {
      setIsLoadingAudit(false);
    }
  }, [locale, respectLocaleChecks]);

  useEffect(() => {
    fetchSiteAudit();
  }, [fetchSiteAudit]);

  const openItemDetail = async (
    item: AnalyzableEntitySummary,
    overrideKeyphrase?: string,
    overrideIntent?: string,
    overrideSource?: "live" | "cms",
  ) => {
    const canUseLive = item.status === "active" || item.status === "published";
    const source: "live" | "cms" =
      overrideSource ?? (canUseLive ? "live" : "cms");

    setSelectedItem(item);
    setDetailSource(source);
    if (overrideKeyphrase === undefined) {
      setDetailKeyphrase(item.focusKeyphrase || "");
    }
    if (overrideIntent === undefined) {
      setDetailIntent("auto");
    }
    setIsLoadingDetail(true);
    try {
      const targetIntent =
        overrideIntent !== undefined ? overrideIntent : "auto";
      const resolvedKeyphrase =
        (overrideKeyphrase ?? item.focusKeyphrase)?.trim() || undefined;
      const payload =
        source === "live"
          ? {
              mode: "url" as const,
              pathOrUrl: item.path,
              focusKeyphrase: resolvedKeyphrase,
              expectedIntent:
                targetIntent !== "auto"
                  ? (targetIntent as ExpectedIntent)
                  : undefined,
              pageProfile:
                item.type === "blog"
                  ? ("article" as const)
                  : ("service" as const),
              respectLocaleChecks,
            }
          : {
              mode: "entity" as const,
              type: item.type,
              id: item.id,
              locale,
              focusKeyphrase: resolvedKeyphrase,
              expectedIntent:
                targetIntent !== "auto"
                  ? (targetIntent as ExpectedIntent)
                  : undefined,
              respectLocaleChecks,
            };

      const res = await fetch("/api/admin/seo-analysis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to run detailed analysis");
      }
      setDetailAnalysis(data.analysis);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to analyze page",
      );
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const handleRunUrlAudit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) {
      toast.error("Please enter a path (e.g. /en/about) or full site URL.");
      return;
    }
    setIsAuditingUrl(true);
    setUrlResult(null);
    try {
      const res = await fetch("/api/admin/seo-analysis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "url",
          pathOrUrl: urlInput.trim(),
          focusKeyphrase: urlKeyphrase.trim() || undefined,
          expectedIntent:
            urlIntent !== "auto" ? (urlIntent as ExpectedIntent) : undefined,
          pageProfile: urlProfile as "auto" | "service" | "article",
          respectLocaleChecks,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Live URL audit failed");
      }
      setUrlResult({
        url: data.url,
        httpStatus: data.httpStatus,
        analysis: data.analysis,
      });
      toast.success("Live page audit complete!");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Live URL audit failed",
      );
    } finally {
      setIsAuditingUrl(false);
    }
  };

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = items.filter((item) => {
      if (typeFilter !== "all" && item.type !== typeFilter) return false;
      if (bandFilter === "missing_meta" && !item.hasMissingMeta) return false;
      if (bandFilter === "cannibalization" && !item.hasCannibalization)
        return false;
      if (
        bandFilter !== "all" &&
        bandFilter !== "missing_meta" &&
        bandFilter !== "cannibalization" &&
        item.band !== bandFilter
      ) {
        return false;
      }
      if (
        q &&
        !item.label.toLowerCase().includes(q) &&
        !item.path.toLowerCase().includes(q) &&
        !item.focusKeyphrase.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    if (sortBy === "score_asc") {
      return [...list].sort((a, b) => a.percent - b.percent);
    }
    if (sortBy === "score_desc") {
      return [...list].sort((a, b) => b.percent - a.percent);
    }
    return [...list].sort((a, b) => a.wordCount - b.wordCount);
  }, [items, typeFilter, bandFilter, searchQuery, sortBy]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2.5">
            <SearchCheck className="w-7 h-7 text-primary" />
            SEO Content Analyzer
          </h1>
          <p className="text-muted-foreground mt-1">
            Powered by <code>@power-seo/content-analysis</code> — audit all
            pages, packages, locations, blog posts, and live URLs across 98 SEO,
            E-E-A-T, Search Intent &amp; AEO checks.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Switch
              id="global-locale-checks"
              checked={respectLocaleChecks}
              onCheckedChange={setRespectLocaleChecks}
            />
            <Label htmlFor="global-locale-checks" className="text-xs">
              Smart locale checks
            </Label>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={fetchSiteAudit}
            disabled={isLoadingAudit}
          >
            <RefreshCw
              className={`w-4 h-4 mr-2 ${isLoadingAudit ? "animate-spin" : ""}`}
            />
            Re-scan Site
          </Button>
        </div>
      </div>

      <Tabs defaultValue="audit" className="space-y-6">
        <TabsList>
          <TabsTrigger value="audit" className="gap-1.5">
            <FileSearch className="w-4 h-4" />
            Site Audit (CMS)
          </TabsTrigger>
          <TabsTrigger value="live-url" className="gap-1.5">
            <Globe className="w-4 h-4" />
            Live URL Audit
          </TabsTrigger>
          <TabsTrigger value="manual" className="gap-1.5">
            <Sparkles className="w-4 h-4" />
            Draft Checker
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: SITE AUDIT (CMS) */}
        <TabsContent value="audit" className="space-y-6">
          {/* Summary KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  Total Pages
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold tabular-nums">
                  {summary?.totalPages ?? "—"}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  Avg Score
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold tabular-nums">
                  {summary ? `${summary.avgScore}%` : "—"}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  Good (≥70%)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {summary?.goodCount ?? "—"}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-medium text-amber-600 dark:text-amber-400">
                  Needs Work
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
                  {summary?.okCount ?? "—"}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-medium text-red-600 dark:text-red-400">
                  Poor (&lt;45%)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold tabular-nums text-red-600 dark:text-red-400">
                  {summary?.poorCount ?? "—"}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  Missing Meta
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold tabular-nums">
                  {summary?.missingMetaCount ?? "—"}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Filters & Table */}
          <Card>
            <CardHeader className="border-b space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <CardTitle className="text-lg">Analyzed Content</CardTitle>
                  <CardDescription>
                    Sorted by SEO score so the weakest pages appear first. Click
                    Inspect to view all checks and test focus keyphrases.
                  </CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Select
                    value={locale}
                    onValueChange={(val) => setLocale(val ?? "en")}
                  >
                    <SelectTrigger className="w-[155px] h-9">
                      <SelectValue placeholder="Locale" />
                    </SelectTrigger>
                    <SelectContent>
                      {ACTIVE_LOCALES.map((loc) => (
                        <SelectItem key={loc.value} value={loc.value}>
                          {loc.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Select
                    value={typeFilter}
                    onValueChange={(val) => setTypeFilter(val ?? "all")}
                  >
                    <SelectTrigger className="w-[140px] h-9">
                      <SelectValue placeholder="Type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">
                        All Types ({summary?.totalPages ?? 0})
                      </SelectItem>
                      <SelectItem value="page">
                        Core Pages ({summary?.byType.page ?? 0})
                      </SelectItem>
                      <SelectItem value="package">
                        Packages ({summary?.byType.package ?? 0})
                      </SelectItem>
                      <SelectItem value="location">
                        Locations ({summary?.byType.location ?? 0})
                      </SelectItem>
                      <SelectItem value="blog">
                        Blog Posts ({summary?.byType.blog ?? 0})
                      </SelectItem>
                    </SelectContent>
                  </Select>

                  <Select
                    value={bandFilter}
                    onValueChange={(val) => setBandFilter(val ?? "all")}
                  >
                    <SelectTrigger className="w-[165px] h-9">
                      <SelectValue placeholder="Health" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Statuses</SelectItem>
                      <SelectItem value="poor">Poor (&lt;45%)</SelectItem>
                      <SelectItem value="ok">Needs Work (45–69%)</SelectItem>
                      <SelectItem value="good">Good (≥70%)</SelectItem>
                      <SelectItem value="missing_meta">Missing Meta</SelectItem>
                      <SelectItem value="cannibalization">
                        Keyword Conflict ({summary?.cannibalizationCount ?? 0})
                      </SelectItem>
                    </SelectContent>
                  </Select>

                  <Select
                    value={sortBy}
                    onValueChange={(val) =>
                      setSortBy(
                        (val as "score_asc" | "score_desc" | "words") ??
                          "score_asc",
                      )
                    }
                  >
                    <SelectTrigger className="w-[145px] h-9">
                      <SelectValue placeholder="Sort" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="score_asc">Lowest Score</SelectItem>
                      <SelectItem value="score_desc">Highest Score</SelectItem>
                      <SelectItem value="words">Fewest Words</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="relative max-w-md">
                <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by title, path, or focus keyphrase..."
                  className="pl-9 h-9"
                />
              </div>
            </CardHeader>

            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Page / Content</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Focus Keyphrase</TableHead>
                    <TableHead className="text-right">Words</TableHead>
                    <TableHead>Score</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoadingAudit ? (
                    <TableRow>
                      <TableCell colSpan={6} className="h-40 text-center">
                        <div className="flex items-center justify-center gap-2 text-muted-foreground">
                          <Spinner className="w-5 h-5 animate-spin" />
                          Running @power-seo/content-analysis across site...
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : filteredItems.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={6}
                        className="h-32 text-center text-muted-foreground"
                      >
                        No pages match the selected filters.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredItems.map((item) => (
                      <TableRow key={item.key}>
                        <TableCell className="max-w-[320px]">
                          <div className="space-y-1">
                            <div className="font-medium truncate">
                              {item.label}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                              <span className="font-mono truncate max-w-[220px]">
                                {item.path}
                              </span>
                              {item.hasMissingMeta && (
                                <Badge
                                  variant="outline"
                                  className="text-[10px] py-0 px-1.5 border-amber-500/40 text-amber-700 dark:text-amber-300"
                                >
                                  No Meta
                                </Badge>
                              )}
                              {item.hasCannibalization && (
                                <Badge
                                  variant="outline"
                                  className="text-[10px] py-0 px-1.5 border-red-500/40 text-red-700 dark:text-red-300 gap-1"
                                >
                                  <AlertTriangle className="w-2.5 h-2.5" />
                                  Conflict
                                </Badge>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-1">
                            <Badge variant="secondary" className="w-fit">
                              {TYPE_LABELS[item.type]}
                            </Badge>
                            <span className="text-[10px] text-muted-foreground capitalize">
                              {item.status}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="max-w-[180px]">
                          {item.focusKeyphrase ? (
                            <span className="text-xs font-medium truncate block">
                              {item.focusKeyphrase}
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground italic">
                              Not set
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-xs">
                          {item.wordCount}
                        </TableCell>
                        <TableCell>
                          <div className="space-y-1">
                            <SeoScoreBadge
                              percent={item.percent}
                              band={item.band}
                            />
                            <div className="text-[10px] text-muted-foreground tabular-nums">
                              {item.poorCount} poor · {item.okCount} ok ·{" "}
                              {item.goodCount} good
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openItemDetail(item)}
                            >
                              <SearchCheck className="w-3.5 h-3.5 mr-1" />
                              Inspect
                            </Button>
                            <Button
                              nativeButton={false}
                              variant="ghost"
                              size="icon"
                              title="Edit in CMS"
                              render={<Link href={item.editHref} />}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              nativeButton={false}
                              variant="ghost"
                              size="icon"
                              title="Open public URL"
                              render={
                                <a
                                  href={`${baseUrl}${item.path}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                />
                              }
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 2: LIVE URL AUDIT */}
        <TabsContent value="live-url" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Audit Rendered Live Page HTML</CardTitle>
              <CardDescription>
                Fetch the actual HTML served by your site (including SSR
                metadata, canonical tag, headings, images, and links) and run
                all <code>@power-seo/content-analysis</code> checks. Restricted
                to your own domain ({baseUrl}) for security.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={handleRunUrlAudit}
                className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
              >
                <div className="md:col-span-3 space-y-1.5">
                  <Label htmlFor="live-url-input">Site Path or Full URL</Label>
                  <Input
                    id="live-url-input"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="/en/about or https://istanbulportrait.com/en/packages"
                    className="font-mono text-sm"
                  />
                </div>
                <div className="md:col-span-3 space-y-1.5">
                  <Label htmlFor="live-url-keyphrase">
                    Focus Keyphrase (optional)
                  </Label>
                  <Input
                    id="live-url-keyphrase"
                    value={urlKeyphrase}
                    onChange={(e) => setUrlKeyphrase(e.target.value)}
                    placeholder="istanbul photographer"
                  />
                </div>
                <div className="md:col-span-2 space-y-1.5">
                  <Label>Page Profile</Label>
                  <Select
                    value={urlProfile}
                    onValueChange={(val) => setUrlProfile(val ?? "auto")}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Auto" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="auto">Auto (Smart)</SelectItem>
                      <SelectItem value="service">Service / Home</SelectItem>
                      <SelectItem value="article">Blog / Article</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="md:col-span-2 space-y-1.5">
                  <Label>Search Intent</Label>
                  <Select
                    value={urlIntent}
                    onValueChange={(val) => setUrlIntent(val ?? "auto")}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Auto" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="auto">Auto-detect</SelectItem>
                      <SelectItem value="informational">
                        Informational
                      </SelectItem>
                      <SelectItem value="transactional">
                        Transactional
                      </SelectItem>
                      <SelectItem value="commercial">Commercial</SelectItem>
                      <SelectItem value="navigational">Navigational</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="md:col-span-2">
                  <Button
                    type="submit"
                    className="w-full"
                    disabled={isAuditingUrl}
                  >
                    {isAuditingUrl ? (
                      <Spinner className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <Globe className="w-4 h-4 mr-2" />
                    )}
                    Analyze URL
                  </Button>
                </div>
              </form>

              <div className="mt-4 flex flex-wrap gap-2 text-xs">
                <span className="text-muted-foreground self-center">
                  Quick picks:
                </span>
                {[
                  "/en",
                  "/en/packages",
                  "/en/locations",
                  "/en/blog",
                  "/en/about",
                  "/en/contact",
                ].map((quickPath) => (
                  <Button
                    key={quickPath}
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 font-mono text-xs"
                    onClick={() => setUrlInput(quickPath)}
                  >
                    {quickPath}
                  </Button>
                ))}
              </div>
            </CardContent>
          </Card>

          {urlResult && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
                <span className="font-mono truncate">{urlResult.url}</span>
                <Badge variant="outline">HTTP {urlResult.httpStatus}</Badge>
              </div>
              <SeoAnalysisPanel
                analysis={urlResult.analysis}
                previewUrl={urlResult.url}
                heading="Live HTML SEO Analysis"
              />
            </div>
          )}
        </TabsContent>

        {/* TAB 3: DRAFT / MANUAL CHECKER */}
        <TabsContent
          value="manual"
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
        >
          <Card className="lg:col-span-6">
            <CardHeader>
              <CardTitle>Draft / Manual Content Checker</CardTitle>
              <CardDescription>
                Paste HTML or Markdown below to score new page drafts or copy
                edits in real time before publishing.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="draft-locale">Locale</Label>
                  <Select
                    value={draftLocale}
                    onValueChange={(val) => setDraftLocale(val ?? "en")}
                  >
                    <SelectTrigger id="draft-locale">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ACTIVE_LOCALES.map((loc) => (
                        <SelectItem key={loc.value} value={loc.value}>
                          {loc.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="draft-keyphrase">Focus Keyphrase</Label>
                  <Input
                    id="draft-keyphrase"
                    value={draftKeyphrase}
                    onChange={(e) => setDraftKeyphrase(e.target.value)}
                    placeholder="e.g. istanbul couple photoshoot"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="draft-title">SEO Title</Label>
                <Input
                  id="draft-title"
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  placeholder="Best Istanbul Couple Photoshoot Guide (2026)"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="draft-slug">Slug</Label>
                <Input
                  id="draft-slug"
                  value={draftSlug}
                  onChange={(e) => setDraftSlug(e.target.value)}
                  placeholder="istanbul-couple-photoshoot-guide"
                  className="font-mono text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="draft-meta">Meta Description</Label>
                <Textarea
                  id="draft-meta"
                  value={draftMeta}
                  onChange={(e) => setDraftMeta(e.target.value)}
                  rows={3}
                  placeholder="Write a 120–160 character summary for Google search results..."
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="draft-content">
                  Body Content (Markdown or HTML)
                </Label>
                <Textarea
                  id="draft-content"
                  value={draftContent}
                  onChange={(e) => setDraftContent(e.target.value)}
                  rows={12}
                  className="font-mono text-xs"
                  placeholder="# Heading&#10;&#10;Write your draft in Markdown or paste HTML here..."
                />
              </div>
            </CardContent>
          </Card>

          <div className="lg:col-span-6">
            <SeoAnalysisPanel
              heading="Real-Time Draft Score"
              showControls={false}
              input={{
                title: draftTitle,
                metaDescription: draftMeta,
                slug: draftSlug,
                focusKeyphrase: draftKeyphrase,
                content: draftContent,
                contentFormat: "auto",
                locale: draftLocale,
                siteUrl: baseUrl,
                canonicalUrl: draftSlug
                  ? `${baseUrl}/${draftLocale}/${draftSlug.replace(/^\/+/, "")}`
                  : undefined,
              }}
            />
          </div>
        </TabsContent>
      </Tabs>

      {/* Detailed Entity Analysis Dialog */}
      <Dialog
        open={!!selectedItem}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedItem(null);
            setDetailAnalysis(null);
          }
        }}
      >
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between gap-3 pr-6">
              <span className="truncate">{selectedItem?.label}</span>
              {selectedItem && (
                <Button
                  nativeButton={false}
                  variant="outline"
                  size="sm"
                  render={<Link href={selectedItem.editHref} />}
                >
                  <Pencil className="w-3.5 h-3.5 mr-1.5" />
                  Edit Page
                </Button>
              )}
            </DialogTitle>
            <DialogDescription className="font-mono text-xs flex flex-wrap items-center gap-2">
              <span>
                {selectedItem ? `${baseUrl}${selectedItem.path}` : ""}
              </span>
              {selectedItem && (
                <Badge variant="secondary" className="text-[10px] font-sans">
                  {detailSource === "live" ? "Live HTML" : "CMS Data"}
                </Badge>
              )}
              {selectedItem &&
                (selectedItem.status === "active" ||
                  selectedItem.status === "published") && (
                  <button
                    type="button"
                    onClick={() =>
                      openItemDetail(
                        selectedItem,
                        detailKeyphrase,
                        detailIntent,
                        detailSource === "live" ? "cms" : "live",
                      )
                    }
                    className="text-primary hover:underline font-sans text-[11px]"
                  >
                    Switch to{" "}
                    {detailSource === "live" ? "CMS Data" : "Live HTML"}
                  </button>
                )}
            </DialogDescription>
          </DialogHeader>

          {selectedItem && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end rounded-lg border bg-muted/20 p-3">
                <div className="sm:col-span-6 space-y-1">
                  <Label htmlFor="detail-keyphrase" className="text-xs">
                    Re-score with Focus Keyphrase
                  </Label>
                  <Input
                    id="detail-keyphrase"
                    value={detailKeyphrase}
                    onChange={(e) => setDetailKeyphrase(e.target.value)}
                    placeholder="Enter focus keyphrase..."
                    className="h-8 text-xs bg-background"
                  />
                </div>
                <div className="sm:col-span-3 space-y-1">
                  <Label className="text-xs">Search Intent</Label>
                  <Select
                    value={detailIntent}
                    onValueChange={(val) => setDetailIntent(val ?? "auto")}
                  >
                    <SelectTrigger className="h-8 text-xs bg-background">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="auto">Auto-detect</SelectItem>
                      <SelectItem value="informational">
                        Informational
                      </SelectItem>
                      <SelectItem value="transactional">
                        Transactional
                      </SelectItem>
                      <SelectItem value="commercial">Commercial</SelectItem>
                      <SelectItem value="navigational">Navigational</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="sm:col-span-3">
                  <Button
                    type="button"
                    size="sm"
                    className="w-full h-8"
                    disabled={isLoadingDetail}
                    onClick={() =>
                      openItemDetail(
                        selectedItem,
                        detailKeyphrase,
                        detailIntent,
                        detailSource,
                      )
                    }
                  >
                    {isLoadingDetail ? (
                      <Spinner className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
                    )}
                    Re-analyze
                  </Button>
                </div>
              </div>

              {isLoadingDetail ? (
                <div className="h-48 flex items-center justify-center gap-2 text-muted-foreground text-sm">
                  <Spinner className="w-5 h-5 animate-spin" />
                  Running full SEO analysis...
                </div>
              ) : detailAnalysis ? (
                <SeoAnalysisPanel
                  analysis={detailAnalysis}
                  previewUrl={`${baseUrl}${selectedItem.path}`}
                  showControls={false}
                />
              ) : null}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
