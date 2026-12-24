import { ArrowRight, Image as ImageIcon } from "lucide-react";
import Image from "next/image";
import NextLink from "next/link";
import { getTranslations } from "next-intl/server";
import { AspectRatio } from "@/components/ui/aspect-ratio";
import { formatBlogDate } from "@/lib/blog/blog-utils";
import type { BlogPostWithRelations, Locale } from "@/types/blog";

interface BlogCardProps {
  post: BlogPostWithRelations;
  locale: string;
  parentSegment: string;
  headingLevel?: "h2" | "h3";
}

export async function BlogCard({
  post,
  locale,
  parentSegment,
  headingLevel = "h2",
}: BlogCardProps) {
  const t = await getTranslations({ locale, namespace: "blog" });
  const HeadingTag = headingLevel;

  const categoryLabels = (post.categories || [])
    .slice(0, 2)
    .map((cat) => cat.category.translation?.name || cat.category.slug)
    .filter(Boolean);

  return (
    <NextLink
      href={`/${locale}/${parentSegment}/${post.translation.slug}`}
      className="group h-full block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      <article className="rounded-2xl border border-border/75 bg-card overflow-hidden shadow-[var(--shadow-sm)] hover:shadow-[var(--shadow-md)] hover:border-primary/30 motion-safe:hover:-translate-y-0.5 transition-[box-shadow,transform,border-color] duration-300 ease-out motion-reduce:transition-none motion-reduce:hover:translate-y-0 h-full flex flex-col">
        {/* Clean Editorial Photograph */}
        <AspectRatio
          ratio={4 / 3}
          className="overflow-hidden relative bg-muted img-frame shrink-0 after:pointer-events-none after:absolute after:inset-0 after:ring-1 after:ring-inset after:ring-black/5 dark:after:ring-white/5"
        >
          {post.featured_image ? (
            <Image
              src={post.featured_image}
              alt={post.translation.title}
              fill
              className="object-cover motion-safe:group-hover:scale-[1.03] transition-transform duration-300 ease-out motion-reduce:transform-none"
              quality={60}
              sizes="(max-width: 767px) 100vw, (max-width: 1279px) 50vw, 33vw"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-muted-foreground/30">
              <ImageIcon className="w-10 h-10" />
            </div>
          )}
          {post.is_featured && (
            <div className="absolute top-3 left-3">
              <span className="bg-background/90 text-foreground backdrop-blur-sm px-2.5 py-0.5 rounded-full text-xs font-medium shadow-sm border border-border/50">
                {t("featured")}
              </span>
            </div>
          )}
        </AspectRatio>

        {/* Editorial Body */}
        <div className="p-5 sm:p-6 flex-1 flex flex-col">
          {categoryLabels.length > 0 && (
            <p className="text-[11px] font-medium tracking-wider uppercase text-muted-foreground mb-2 truncate">
              {categoryLabels.join(" · ")}
            </p>
          )}

          <HeadingTag className="text-xl sm:text-[22px] font-serif font-normal text-foreground leading-snug tracking-tight mb-2.5 group-hover:text-primary transition-colors line-clamp-2">
            {post.translation.title}
          </HeadingTag>

          {post.translation.excerpt && (
            <p className="text-muted-foreground leading-relaxed line-clamp-3 text-sm mb-4">
              {post.translation.excerpt}
            </p>
          )}

          {/* Unified Bottom Hairline Editorial Rail */}
          <div className="mt-auto pt-3.5 border-t border-border/60 group-hover:border-primary/25 transition-colors flex items-center justify-between gap-3 text-xs text-muted-foreground tabular-nums">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <time dateTime={post.published_at || post.created_at}>
                {formatBlogDate(
                  post.published_at || post.created_at,
                  locale as Locale,
                )}
              </time>
              <span aria-hidden="true">·</span>
              <span>
                {t("reading_time", { minutes: post.reading_time_minutes })}
              </span>
            </div>

            <ArrowRight
              aria-hidden="true"
              className="w-4 h-4 shrink-0 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-[transform,color] duration-200 motion-reduce:transition-none"
            />
          </div>
        </div>
      </article>
    </NextLink>
  );
}
