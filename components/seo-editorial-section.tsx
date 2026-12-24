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
        <div className="max-w-4xl mb-8 sm:mb-10">
          <h2 className="text-fluid-h2 font-serif font-normal text-foreground mb-2.5">
            {title}
          </h2>
          <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-[65ch]">
            {subtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-10">
          {items.map((item) => (
            <div key={item.title} className="border-t border-border/80 pt-5">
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
          <div className="mt-10 pt-6 border-t border-border/50 flex flex-wrap items-center gap-5 sm:gap-6">
            {links.map((link) => (
              <NextLink
                key={link.href}
                href={link.href}
                className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline underline-offset-4"
              >
                <span>{link.label}</span>
                <ArrowRight className="w-4 h-4 rtl:rotate-180" />
              </NextLink>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
