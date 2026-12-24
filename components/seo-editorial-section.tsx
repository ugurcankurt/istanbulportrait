import { ArrowRight } from "lucide-react";
import NextLink from "next/link";

export interface SeoEditorialItem {
  title: string;
  description: string;
}

export interface SeoEditorialLink {
  href: string;
  label: string;
}

interface SeoEditorialSectionProps {
  id?: string;
  eyebrow?: string;
  title: string;
  subtitle: string;
  items: SeoEditorialItem[];
  links?: SeoEditorialLink[];
  className?: string;
}

/**
 * Shared server-rendered editorial content & contextual internal linking section
 * used across core SEO landing pages to strengthen topical depth and internal PageRank flow.
 */
export function SeoEditorialSection({
  id,
  eyebrow,
  title,
  subtitle,
  items,
  links = [],
  className = "",
}: SeoEditorialSectionProps) {
  return (
    <section
      id={id}
      className={`py-14 sm:py-20 border-t border-border/60 bg-muted/15 section-contain-auto ${className}`.trim()}
    >
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl pb-6 mb-8 sm:mb-10 border-b border-border/60 space-y-2">
          {eyebrow && (
            <p className="text-[11px] font-medium uppercase tracking-widest text-primary">
              {eyebrow}
            </p>
          )}
          <h2 className="text-fluid-h2 font-serif font-normal text-foreground text-balance">
            {title}
          </h2>
          <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-[60ch]">
            {subtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-10">
          {items.map((item, idx) => (
            <div key={item.title} className="border-t border-border/75 pt-5">
              <span
                aria-hidden="true"
                className="block text-xs font-medium tracking-widest text-primary/75 tabular-nums mb-2.5"
              >
                {String(idx + 1).padStart(2, "0")}
              </span>
              <h3 className="text-lg sm:text-xl font-serif font-normal text-foreground tracking-tight mb-2">
                {item.title}
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {item.description}
              </p>
            </div>
          ))}
        </div>

        {links.length > 0 && (
          <div className="mt-10 pt-6 border-t border-border/50 flex flex-wrap items-center gap-x-6 gap-y-3">
            {links.map((link) => (
              <NextLink
                key={link.href}
                href={link.href}
                className="group inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline underline-offset-4 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <span>{link.label}</span>
                <ArrowRight
                  aria-hidden="true"
                  className="w-4 h-4 rtl:rotate-180 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none"
                />
              </NextLink>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
