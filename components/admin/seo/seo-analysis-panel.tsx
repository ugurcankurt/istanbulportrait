"use client";

import type {
  AnalysisResult,
  ContentAnalysisInput,
  ExpectedIntent,
} from "@power-seo/content-analysis";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  MinusCircle,
  Sparkles,
  Target,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  runSiteContentAnalysis,
  type SeoCheckCategory,
  type SeoHealthBand,
  type SeoPageProfile,
  type SiteSeoAnalysisResult,
} from "@/lib/seo/content-analyzer";
import { cn } from "@/lib/utils";

const BAND_STYLES: Record<
  SeoHealthBand,
  { badge: string; bar: string; text: string; label: string }
> = {
  good: {
    badge:
      "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
    bar: "bg-emerald-500",
    text: "text-emerald-600 dark:text-emerald-400",
    label: "Good",
  },
  ok: {
    badge:
      "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
    bar: "bg-amber-500",
    text: "text-amber-600 dark:text-amber-400",
    label: "Needs Work",
  },
  poor: {
    badge: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30",
    bar: "bg-red-500",
    text: "text-red-600 dark:text-red-400",
    label: "Poor",
  },
};

export function SeoScoreBadge({
  percent,
  band,
  className,
}: {
  percent: number;
  band: SeoHealthBand;
  className?: string;
}) {
  const styles = BAND_STYLES[band];
  return (
    <Badge
      variant="outline"
      className={cn("font-semibold tabular-nums", styles.badge, className)}
    >
      {percent}% · {styles.label}
    </Badge>
  );
}

function StatusIcon({ status }: { status: AnalysisResult["status"] }) {
  if (status === "good") {
    return (
      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
    );
  }
  if (status === "ok") {
    return <AlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />;
  }
  if (status === "poor") {
    return <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />;
  }
  return (
    <MinusCircle className="w-4 h-4 text-muted-foreground/60 shrink-0 mt-0.5" />
  );
}

function SerpPreview({
  title,
  url,
  description,
}: {
  title: string;
  url: string;
  description: string;
}) {
  const titleLen = title.trim().length;
  const descLen = description.trim().length;
  const displayTitle = title.trim() || "Untitled Page — Istanbul Portrait";
  const displayDesc =
    description.trim() ||
    "Add a compelling meta description (120–160 characters) to improve click-through rate in Google search results.";

  return (
    <div className="rounded-lg border bg-card p-3.5 space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <span className="font-medium uppercase tracking-wider">
          Google Preview
        </span>
        <span className="tabular-nums">
          Title:{" "}
          <span
            className={cn(
              titleLen >= 30 && titleLen <= 65
                ? "text-emerald-600 dark:text-emerald-400"
                : titleLen > 0
                  ? "text-amber-600 dark:text-amber-400"
                  : "text-red-500",
            )}
          >
            {titleLen}/60
          </span>{" "}
          · Desc:{" "}
          <span
            className={cn(
              descLen >= 110 && descLen <= 165
                ? "text-emerald-600 dark:text-emerald-400"
                : descLen > 0
                  ? "text-amber-600 dark:text-amber-400"
                  : "text-red-500",
            )}
          >
            {descLen}/160
          </span>
        </span>
      </div>
      <div className="text-xs text-muted-foreground truncate">{url}</div>
      <div className="text-base font-medium text-blue-700 dark:text-blue-400 leading-snug line-clamp-1">
        {displayTitle}
      </div>
      <div className="text-xs text-muted-foreground leading-relaxed line-clamp-2">
        {displayDesc}
      </div>
    </div>
  );
}

interface SeoAnalysisPanelProps {
  /** Pass live input to run `@power-seo/content-analysis` on the client. */
  input?: ContentAnalysisInput & {
    contentFormat?: "auto" | "html" | "markdown";
  };
  /** Or pass a pre-computed result from `/api/admin/seo-analysis`. */
  analysis?: SiteSeoAnalysisResult;
  /** Compact sidebar layout (e.g. inside BlogForm). */
  compact?: boolean;
  /** Optional heading text. */
  heading?: string;
  /** Show editable focus keyphrase & intent controls when running live. */
  showControls?: boolean;
  /** Optional external focus keyphrase setter (used by parent editors). */
  onFocusKeyphraseChange?: (value: string) => void;
  /** Optional external URL display for SERP preview. */
  previewUrl?: string;
  /** Analysis profile: "article" runs all editorial/YMYL checks; "service" skips article-only noise. */
  pageProfile?: SeoPageProfile;
  className?: string;
}

export function SeoAnalysisPanel({
  input,
  analysis: externalAnalysis,
  compact = false,
  heading = "SEO Content Analysis",
  showControls = true,
  onFocusKeyphraseChange,
  previewUrl,
  pageProfile = "article",
  className,
}: SeoAnalysisPanelProps) {
  const [localKeyphrase, setLocalKeyphrase] = useState("");
  const [expectedIntent, setExpectedIntent] = useState<string>("auto");
  const [respectLocaleChecks, setRespectLocaleChecks] = useState(true);
  const [statusFilter, setStatusFilter] = useState<
    "all" | "poor" | "ok" | "good" | "na"
  >(compact ? "poor" : "all");
  const [activeCategory, setActiveCategory] = useState<
    "all" | SeoCheckCategory
  >("all");
  const [showAllChecks, setShowAllChecks] = useState(!compact);

  const effectiveKeyphrase =
    localKeyphrase.trim() || input?.focusKeyphrase?.trim() || "";

  const liveAnalysis = useMemo(() => {
    if (externalAnalysis || !input) return null;
    return runSiteContentAnalysis(
      {
        ...input,
        focusKeyphrase: effectiveKeyphrase || undefined,
        expectedIntent:
          expectedIntent === "auto"
            ? input.expectedIntent
            : (expectedIntent as ExpectedIntent),
      },
      { respectLocaleChecks, pageProfile },
    );
  }, [
    externalAnalysis,
    input,
    effectiveKeyphrase,
    expectedIntent,
    respectLocaleChecks,
    pageProfile,
  ]);

  const result = externalAnalysis || liveAnalysis;

  if (!result) {
    return null;
  }

  const bandStyle = BAND_STYLES[result.band];
  const displayUrl =
    previewUrl ||
    result.normalizedInput.canonicalUrl ||
    `https://istanbulportrait.com/${result.locale}/${result.normalizedInput.slug}`;

  const filteredResults = result.results.filter((r) => {
    if (statusFilter !== "all" && r.status !== statusFilter) return false;
    if (activeCategory !== "all") {
      if (activeCategory === "aeo" && !r.id.startsWith("aeo-")) return false;
      if (activeCategory === "intent" && !r.id.startsWith("intent-"))
        return false;
      if (activeCategory === "eeat" && !r.id.startsWith("eeat-")) return false;
      if (
        activeCategory === "readability" &&
        ![
          "paragraph-length",
          "sentence-length",
          "subheading-distribution",
          "transition-words",
          "word-complexity",
          "inclusive-language",
          "text-presence",
        ].includes(r.id)
      ) {
        return false;
      }
      if (
        activeCategory === "core" &&
        (r.id.startsWith("aeo-") ||
          r.id.startsWith("intent-") ||
          r.id.startsWith("eeat-") ||
          [
            "paragraph-length",
            "sentence-length",
            "subheading-distribution",
            "transition-words",
            "word-complexity",
            "inclusive-language",
            "text-presence",
          ].includes(r.id))
      ) {
        return false;
      }
    }
    return true;
  });

  const visibleChecks =
    compact && !showAllChecks ? filteredResults.slice(0, 8) : filteredResults;

  return (
    <Card className={cn("border-border shadow-sm", className)}>
      <CardHeader className="bg-muted/30 pb-4 border-b">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-4 h-4 text-primary shrink-0" />
            <CardTitle className="text-base truncate">{heading}</CardTitle>
          </div>
          <SeoScoreBadge percent={result.percent} band={result.band} />
        </div>
      </CardHeader>

      <CardContent className="pt-5 space-y-5">
        {/* Overall score bar & quick metrics */}
        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-2 text-xs">
            <span className="font-medium text-foreground tabular-nums">
              {result.score} / {result.maxScore} pts
            </span>
            <span className="text-muted-foreground tabular-nums">
              {result.wordCount} words ·{" "}
              {result.normalizedInput.internalLinkCount} int /{" "}
              {result.normalizedInput.externalLinkCount} ext links ·{" "}
              {result.normalizedInput.imageCount} img
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden">
            <div
              className={cn(
                "h-full rounded-full transition-[width,background-color] duration-300",
                bandStyle.bar,
              )}
              style={{
                width: `${Math.min(100, Math.max(0, result.percent))}%`,
              }}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
            <span className="text-emerald-600 dark:text-emerald-400 font-medium tabular-nums">
              {result.statusCounts.good} good
            </span>
            <span>·</span>
            <span className="text-amber-600 dark:text-amber-400 font-medium tabular-nums">
              {result.statusCounts.ok} ok
            </span>
            <span>·</span>
            <span className="text-red-600 dark:text-red-400 font-medium tabular-nums">
              {result.statusCounts.poor} poor
            </span>
            <span>·</span>
            <span className="tabular-nums">{result.statusCounts.na} n/a</span>
            <span>·</span>
            <span className="tabular-nums">{result.realH1Count} H1</span>
            <span>·</span>
            <span className="capitalize">
              {result.pageProfile === "service" ? "Service Page" : "Article"}
            </span>
            {result.intent && result.intent.primary !== "unknown" && (
              <>
                <span>·</span>
                <span className="inline-flex items-center gap-1 capitalize font-medium text-foreground">
                  <Target className="w-3 h-3" />
                  {result.intent.primary.replace("-", " ")}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Optional Live Controls */}
        {showControls && !externalAnalysis && input && (
          <div className="space-y-3 rounded-lg border bg-muted/20 p-3">
            <div className="space-y-1.5">
              <Label htmlFor="seo-focus-keyphrase" className="text-xs">
                Focus Keyphrase (live test)
              </Label>
              <Input
                id="seo-focus-keyphrase"
                value={localKeyphrase}
                onChange={(e) => {
                  const val = e.target.value;
                  setLocalKeyphrase(val);
                  onFocusKeyphraseChange?.(val);
                }}
                placeholder={
                  input.focusKeyphrase || "e.g. istanbul rooftop photoshoot"
                }
                className="h-8 text-xs bg-background"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <div className="space-y-1">
                <Label className="text-xs">Search Intent</Label>
                <Select
                  value={expectedIntent}
                  onValueChange={(val) => setExpectedIntent(val ?? "auto")}
                >
                  <SelectTrigger className="h-8 text-xs bg-background">
                    <SelectValue placeholder="Auto-detect" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="auto">Auto-detect</SelectItem>
                    <SelectItem value="informational">Informational</SelectItem>
                    <SelectItem value="transactional">Transactional</SelectItem>
                    <SelectItem value="commercial">Commercial</SelectItem>
                    <SelectItem value="navigational">Navigational</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {result.locale !== "en" && (
                <div className="flex items-center justify-between gap-2 pt-4">
                  <Label
                    htmlFor="seo-locale-filter"
                    className="text-[11px] leading-tight text-muted-foreground"
                  >
                    Skip English-only checks
                  </Label>
                  <Switch
                    id="seo-locale-filter"
                    checked={respectLocaleChecks}
                    onCheckedChange={setRespectLocaleChecks}
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* Locale notice for non-English results */}
        {result.disabledEnglishOnlyChecks && (
          <div className="flex items-start gap-2 rounded-md border border-blue-500/20 bg-blue-500/5 px-3 py-2 text-[11px] text-muted-foreground">
            <Info className="w-3.5 h-3.5 text-blue-500 shrink-0 mt-0.5" />
            <span>
              Locale <strong>{result.locale.toUpperCase()}</strong>: 6
              English-dictionary checks (transition words, syllable complexity,
              power words, sentiment, inclusive language, headline analyzer) are
              paused to prevent false penalties.
            </span>
          </div>
        )}

        {/* Google SERP Preview */}
        <SerpPreview
          title={result.normalizedInput.title}
          url={displayUrl}
          description={result.normalizedInput.metaDescription}
        />

        {/* Category Breakdown */}
        <div
          className={cn(
            "grid gap-2",
            compact ? "grid-cols-2" : "grid-cols-2 md:grid-cols-5",
          )}
        >
          {result.categories.map((cat) => {
            const catBand: SeoHealthBand =
              cat.maxScore === 0
                ? "ok"
                : cat.percent >= 70
                  ? "good"
                  : cat.percent >= 45
                    ? "ok"
                    : "poor";
            const isSelected = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(isSelected ? "all" : cat.id)}
                className={cn(
                  "rounded-lg border p-2.5 text-left transition-colors hover:bg-muted/60",
                  isSelected
                    ? "border-primary bg-primary/5"
                    : "border-border bg-background",
                )}
              >
                <div className="text-[11px] font-medium text-muted-foreground truncate">
                  {cat.label}
                </div>
                <div className="mt-1 flex items-baseline justify-between gap-1">
                  <span
                    className={cn(
                      "text-sm font-bold tabular-nums",
                      cat.maxScore === 0
                        ? "text-muted-foreground"
                        : BAND_STYLES[catBand].text,
                    )}
                  >
                    {cat.maxScore === 0 ? "—" : `${cat.percent}%`}
                  </span>
                  <span className="text-[10px] text-muted-foreground tabular-nums">
                    {cat.poor > 0 ? `${cat.poor} fix` : "ok"}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Status Filter Chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "all", label: `All (${result.results.length})` },
              { id: "poor", label: `Poor (${result.statusCounts.poor})` },
              { id: "ok", label: `OK (${result.statusCounts.ok})` },
              { id: "good", label: `Good (${result.statusCounts.good})` },
              { id: "na", label: `N/A (${result.statusCounts.na})` },
            ] as const
          ).map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setStatusFilter(chip.id)}
              className={cn(
                "rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors",
                statusFilter === chip.id
                  ? "bg-foreground text-background border-foreground"
                  : "bg-background text-muted-foreground border-border hover:bg-muted",
              )}
            >
              {chip.label}
            </button>
          ))}
        </div>

        {/* Checks List */}
        <div className="space-y-1.5">
          {visibleChecks.length === 0 ? (
            <div className="rounded-md border border-dashed p-4 text-center text-xs text-muted-foreground">
              No checks match the selected filters.
            </div>
          ) : (
            visibleChecks.map((check) => (
              <div
                key={check.id}
                className="flex items-start gap-2.5 rounded-md border bg-background px-3 py-2 text-xs"
              >
                <StatusIcon status={check.status} />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-foreground truncate">
                      {check.title}
                    </span>
                    <span className="text-[10px] text-muted-foreground tabular-nums shrink-0">
                      {check.score}/{check.maxScore}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    {check.description}
                  </p>
                </div>
              </div>
            ))
          )}

          {compact && filteredResults.length > 8 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full h-8 text-xs"
              onClick={() => setShowAllChecks((prev) => !prev)}
            >
              {showAllChecks ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5 mr-1" />
                  Show fewer checks
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5 mr-1" />
                  Show all {filteredResults.length} checks
                </>
              )}
            </Button>
          )}
        </div>

        {/* Top Recommendations */}
        {!compact && result.recommendations.length > 0 && (
          <div className="space-y-2 pt-2 border-t">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Actionable Recommendations ({result.recommendations.length})
            </h4>
            <ul className="space-y-1.5 text-xs text-muted-foreground list-disc pl-4">
              {result.recommendations.slice(0, 12).map((rec) => (
                <li key={rec} className="leading-relaxed">
                  {rec}
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
