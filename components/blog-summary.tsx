import { useTranslations } from "next-intl";

interface BlogSummaryProps {
  summary: string;
}

export function BlogSummary({ summary }: BlogSummaryProps) {
  const t = useTranslations("blog.summary");

  if (!summary) return null;

  return (
    <aside
      aria-label={t("ai_overview")}
      className="my-8 rounded-2xl border border-border/70 border-s-2 border-s-primary bg-card shadow-[var(--shadow-sm)] p-6 sm:p-7"
    >
      <p className="text-[11px] font-medium uppercase tracking-widest text-primary mb-2.5">
        {t("ai_overview")}
      </p>

      <p className="text-base sm:text-lg leading-relaxed text-foreground/90 font-normal">
        {summary}
      </p>

      <div className="mt-4 pt-3 border-t border-border/60 text-xs text-muted-foreground font-medium tracking-wide">
        {t("title")}
      </div>
    </aside>
  );
}
