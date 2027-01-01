"use client";

import { RiInstagramLine as Instagram } from "@remixicon/react";
import { AlertCircle, RefreshCw } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface BeholdPost {
  id: string;
  caption?: string;
  mediaType: "IMAGE" | "VIDEO" | "CAROUSEL_ALBUM";
  mediaUrl: string;
  permalink: string;
  thumbnailUrl?: string;
  timestamp: string;
  sizes?: {
    small?: { mediaUrl: string };
    medium?: { mediaUrl: string };
    large?: { mediaUrl: string };
    full?: { mediaUrl: string };
  };
}

interface InstagramFeedProps {
  header?: React.ReactNode;
  instagramUrl?: string;
}

export function InstagramFeed({ header, instagramUrl }: InstagramFeedProps) {
  const tui = useTranslations("ui");
  const [posts, setPosts] = useState<BeholdPost[]>([]);
  const [username, setUsername] = useState<string>(() => {
    if (instagramUrl) {
      const parsed = instagramUrl.replace(/\/$/, "").split("/").pop();
      return parsed || "";
    }
    return "";
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [shouldPlayVideos, setShouldPlayVideos] = useState(false);
  const sectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setShouldPlayVideos(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldPlayVideos(true);
          observer.disconnect();
        }
      },
      { rootMargin: "250px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const fetchPosts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/instagram");
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to fetch posts");
      }

      // Behold returns an object with a 'posts' array
      if (data && Array.isArray(data.posts)) {
        if (data.username) {
          setUsername(data.username);
        }
        // Allow images, carousels, and videos (Reels)
        const filteredPosts = data.posts.filter((post: BeholdPost) =>
          ["IMAGE", "CAROUSEL_ALBUM", "VIDEO"].includes(post.mediaType),
        );
        setPosts(filteredPosts.slice(0, 6)); // Ensure we only ever show exactly 6
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : tui("instagram_feed.error_msg"),
      );
    } finally {
      setLoading(false);
    }
  }, [tui]);

  useEffect(() => {
    fetchPosts();
  }, [fetchPosts]);

  return (
    <section
      ref={sectionRef}
      className="py-14 sm:py-20 bg-background border-b border-border/50"
    >
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        {header}

        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-4">
            {[...Array(6)].map((_, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: Static skeleton grid
              <Skeleton key={i} className="aspect-square w-full rounded-2xl" />
            ))}
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center p-8 bg-destructive/10 border border-destructive/20 rounded-2xl max-w-2xl mx-auto text-center gap-4">
            <AlertCircle className="h-9 w-9 text-destructive" />
            <div>
              <h3 className="text-lg font-serif font-normal text-foreground mb-1">
                {tui("instagram_feed.api_error")}
              </h3>
              <p className="text-sm text-balance text-muted-foreground">
                {error}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={fetchPosts}
              className="gap-1.5"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Retry</span>
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-4">
            {posts.map((post) => {
              const posterSrc =
                post.sizes?.large?.mediaUrl ||
                post.sizes?.medium?.mediaUrl ||
                post.thumbnailUrl ||
                post.mediaUrl;
              const postAlt =
                post.caption?.slice(0, 100) ||
                `Instagram post from @${username}`;

              return (
                <a
                  key={post.id}
                  href={post.permalink}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={postAlt}
                  className="group relative block aspect-square overflow-hidden rounded-2xl bg-muted img-frame focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  {post.mediaType === "VIDEO" && shouldPlayVideos ? (
                    <video
                      src={post.mediaUrl}
                      poster={posterSrc}
                      autoPlay
                      muted
                      loop
                      playsInline
                      preload="metadata"
                      onCanPlay={(e) => {
                        const v = e.currentTarget;
                        v.muted = true;
                        v.play().catch(() => {});
                      }}
                      className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 ease-out motion-safe:group-hover:scale-[1.04]"
                    />
                  ) : (
                    <Image
                      src={posterSrc}
                      alt={postAlt}
                      fill
                      unoptimized
                      className="object-cover transition-transform duration-300 ease-out motion-safe:group-hover:scale-[1.04]"
                      sizes="(max-width: 639px) 48vw, (max-width: 1023px) 31vw, 16vw"
                      loading="lazy"
                    />
                  )}
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors duration-300 flex items-center justify-center">
                    <Instagram className="text-white opacity-0 group-hover:opacity-100 transition-opacity duration-300 h-8 w-8" />
                  </div>
                </a>
              );
            })}
          </div>
        )}

        <div className="mt-10 text-center">
          <a
            href={
              instagramUrl?.replace(
                /^https?:\/\/instagram\.com\//i,
                "https://www.instagram.com/",
              ) || `https://www.instagram.com/${username || "istanbulportrait"}`
            }
            target="_blank"
            rel="noopener noreferrer"
            className={cn(buttonVariants({ variant: "outline" }), "px-8")}
          >
            {tui("instagram_feed.visit_profile")}
          </a>
        </div>
      </div>
    </section>
  );
}
