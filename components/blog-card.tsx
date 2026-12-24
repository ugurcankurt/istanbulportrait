import Image from "next/image";
import NextLink from "next/link";
import { getTranslations } from "next-intl/server";
import { AspectRatio } from "@/components/ui/aspect-ratio";
import { formatBlogDate } from "@/lib/blog/blog-utils";
import type { BlogPostWithRelations } from "@/types/blog";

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

  return (
    <NextLink
      href={`/${locale}/${parentSegment}/${post.translation.slug}`}
      className="group h-full block"
    >
      <article className="rounded-2xl border border-border/70 bg-card overflow-hidden shadow-[var(--shadow-sm)] hover:shadow-[var(--shadow-md)] hover:-translate-y-0.5 transition-[box-shadow,transform,border-color] duration-300 ease-out motion-reduce:transition-none motion-reduce:hover:translate-y-0 h-full flex flex-col">
        {post.featured_image && (
          <AspectRatio
            ratio={4 / 3}
            className="overflow-hidden relative bg-muted img-frame"
          >
            <Image
              src={post.featured_image}
              alt={post.translation.title}
              fill
              className="object-cover group-hover:scale-[1.04] transition-transform duration-500 ease-out motion-reduce:transform-none"
              quality={60}
              sizes="(max-width: 767px) 100vw, (max-width: 1279px) 50vw, 33vw"
            />
            {post.is_featured && (
              <div className="absolute top-3 left-3">
                <span className="bg-background/90 text-foreground backdrop-blur-sm px-3 py-1 rounded-full text-xs font-medium shadow-sm border border-border/50">
                  {t("featured")}
                </span>
              </div>
            )}
          </AspectRatio>
        )}
        <div className="p-5 sm:p-6 flex-1 flex flex-col">
          {post.categories && post.categories.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-3.5">
              {post.categories.slice(0, 2).map((cat) => (
                <span
                  key={cat.category.id}
                  className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-0.5 rounded-full bg-secondary text-foreground border border-border/60"
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: cat.category.color }}
                    aria-hidden="true"
                  />
                  {cat.category.translation?.name || cat.category.slug}
                </span>
              ))}
            </div>
          )}
          <HeadingTag className="text-xl sm:text-2xl font-serif font-normal text-foreground leading-snug tracking-tight mb-2.5 group-hover:text-primary transition-colors line-clamp-2">
            {post.translation.title}
          </HeadingTag>
          <p className="text-xs font-medium text-muted-foreground mb-3 tabular-nums flex flex-wrap items-center gap-2">
            <time dateTime={post.published_at || post.created_at}>
              {formatBlogDate(
                post.published_at || post.created_at,
                locale as any,
              )}
            </time>
            <span aria-hidden="true">·</span>
            <span>
              {t("reading_time", { minutes: post.reading_time_minutes })}
            </span>
          </p>
          {post.translation.excerpt && (
            <p className="text-muted-foreground leading-relaxed line-clamp-3 flex-1 text-sm">
              {post.translation.excerpt}
            </p>
          )}
        </div>
      </article>
    </NextLink>
  );
}
