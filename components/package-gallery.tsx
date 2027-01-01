"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import useEmblaCarousel from "embla-carousel-react";
import {
  ChevronLeft,
  ChevronRight,
  Expand,
  Grid,
  Heart,
  Share2,
  X,
} from "lucide-react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import * as React from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogClose, DialogTitle } from "@/components/ui/dialog";
import { cn, getTextDirection } from "@/lib/utils";

interface PackageGalleryProps {
  images: string[];
  alt: string;
  onShare?: () => void;
  onFavorite?: () => void;
  onBack?: () => void;
  isFavorite?: boolean;
  videoUrl?: string | null;
  packageSlug?: string;
}

const VideoPlayer = ({
  url,
  title = "Photoshoot Showcase Video",
  fit = "cover",
  poster,
  interactive = false,
  isActive = true,
  preloadPoster = false,
}: {
  url: string;
  title?: string;
  fit?: "cover" | "contain";
  poster?: string;
  interactive?: boolean;
  isActive?: boolean;
  preloadPoster?: boolean;
}) => {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const [isVisible, setIsVisible] = React.useState(false);
  const [isVideoReady, setIsVideoReady] = React.useState(false);
  const [canMountEmbed, setCanMountEmbed] = React.useState(interactive);

  const embed = React.useMemo(() => {
    if (!url) return null;
    try {
      // Support both relative first-party proxy paths (/storage/...) and absolute URLs
      const parsed = new URL(url, "https://istanbulportrait.com");
      const lowerPath = parsed.pathname.toLowerCase();

      if (
        lowerPath.endsWith(".mp4") ||
        lowerPath.endsWith(".webm") ||
        lowerPath.endsWith(".mov") ||
        lowerPath.endsWith(".m4v") ||
        url.startsWith("/storage/") ||
        url.includes("supabase.co")
      ) {
        return { type: "mp4" as const, src: url };
      }
      if (
        parsed.hostname.includes("youtube.com") ||
        parsed.hostname.includes("youtu.be")
      ) {
        const videoId =
          parsed.searchParams.get("v") ||
          parsed.pathname.split("/").filter(Boolean).pop();
        const controlsParam = interactive ? "1" : "0";
        return {
          type: "youtube" as const,
          src: `https://www.youtube.com/embed/${videoId}?autoplay=1&mute=1&loop=1&playlist=${videoId}&rel=0&playsinline=1&controls=${controlsParam}&modestbranding=1`,
        };
      }
      if (parsed.hostname.includes("vimeo.com")) {
        const videoId = parsed.pathname.split("/").filter(Boolean).pop();
        return {
          type: "vimeo" as const,
          src: `https://player.vimeo.com/video/${videoId}?autoplay=1&loop=1&muted=1&playsinline=1${interactive ? "" : "&background=1"}`,
        };
      }
      if (parsed.hostname.includes("instagram.com")) {
        let pathname = parsed.pathname;
        if (pathname.startsWith("/reel/")) {
          pathname = pathname.replace("/reel/", "/p/");
        }
        if (!pathname.endsWith("/")) pathname += "/";
        return {
          type: "instagram" as const,
          src: `https://www.instagram.com${pathname}embed/`,
        };
      }
    } catch (_e) {
      return null;
    }
    return null;
  }, [url, interactive]);

  // Only autoplay the visible breakpoint container (display:none never intersects)
  React.useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setIsVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        setIsVisible(entries.some((entry) => entry.isIntersecting));
      },
      { threshold: 0.05 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const shouldPlay = isVisible && isActive;

  // Defer third-party iframe mounts (YouTube/Vimeo/Instagram) until browser is idle so LCP & INP stay fast
  React.useEffect(() => {
    if (interactive || !shouldPlay || embed?.type === "mp4") {
      if (interactive) setCanMountEmbed(true);
      return;
    }
    const timer = window.setTimeout(() => setCanMountEmbed(true), 1800);
    return () => window.clearTimeout(timer);
  }, [interactive, shouldPlay, embed?.type]);

  // Enforce muted + playsInline DOM properties and programmatic play() for iOS Safari / mobile Chrome
  React.useEffect(() => {
    const video = videoRef.current;
    if (!video || embed?.type !== "mp4") return;
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;

    if (shouldPlay) {
      const playPromise = video.play();
      if (playPromise !== undefined) {
        playPromise.catch(() => {
          // Autoplay blocked by browser power-saving mode; poster remains visible
        });
      }
    } else {
      video.pause();
    }
  }, [shouldPlay, embed?.type]);

  if (!embed) return null;

  if (embed.type === "mp4") {
    return (
      <div
        ref={containerRef}
        className="absolute inset-0 w-full h-full overflow-hidden bg-muted"
      >
        {poster && (
          <Image
            src={poster}
            alt={title}
            fill
            className={cn(
              "pointer-events-none transition-opacity duration-300",
              fit === "cover"
                ? "object-cover object-center"
                : "object-contain object-center",
              isVideoReady ? "opacity-0" : "opacity-100",
            )}
            sizes="(max-width: 768px) 100vw, 50vw"
            preload={preloadPoster}
          />
        )}
        {shouldPlay && (
          <video
            ref={videoRef}
            src={embed.src}
            autoPlay
            loop
            muted
            playsInline
            controls={interactive}
            preload="metadata"
            onPlaying={() => setIsVideoReady(true)}
            onCanPlay={(e) => {
              const v = e.currentTarget;
              v.muted = true;
              v.play().catch(() => {});
            }}
            className={cn(
              "absolute inset-0 w-full h-full",
              fit === "cover"
                ? "object-cover object-center"
                : "object-contain object-center",
            )}
          />
        )}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 w-full h-full overflow-hidden bg-black"
    >
      {poster && (
        <Image
          src={poster}
          alt={title}
          fill
          className={cn(
            "pointer-events-none",
            fit === "cover" ? "object-cover" : "object-contain",
          )}
          sizes="(max-width: 768px) 100vw, 50vw"
          preload={preloadPoster}
        />
      )}
      {shouldPlay && canMountEmbed && (
        <div
          className={cn(
            "absolute inset-0 z-10 w-full h-full origin-center",
            fit === "cover" &&
              (embed.type === "youtube" || embed.type === "vimeo") &&
              "scale-[1.65] md:scale-[1.8]",
            !interactive && "pointer-events-none",
          )}
        >
          <iframe
            src={embed.src}
            title={title}
            className="w-full h-full border-0 bg-black"
            frameBorder="0"
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
            scrolling="no"
          />
        </div>
      )}
    </div>
  );
};

export function PackageGallery({
  images,
  alt,
  onShare,
  onFavorite,
  onBack,
  isFavorite,
  videoUrl,
  packageSlug,
}: PackageGalleryProps) {
  const t = useTranslations("ui");
  const [selectedIndex, setSelectedIndex] = React.useState(0);
  const [isOpen, setIsOpen] = React.useState(false);

  const locale = useLocale();
  const direction = getTextDirection(locale);
  const photoWordByLocale: Record<string, string> = {
    en: "Photo",
    de: "Foto",
    fr: "Photo",
    es: "Foto",
    ru: "Фото",
    ro: "Fotografie",
  };
  const photoWord = photoWordByLocale[locale] || "Photo";

  const [emblaRef, emblaApi] = useEmblaCarousel({
    loop: true,
    direction: direction,
  });

  const [lightboxRef, lightboxApi] = useEmblaCarousel({
    loop: true,
    startIndex: selectedIndex,
    direction: direction,
  });

  const onSelect = React.useCallback((api: any) => {
    setSelectedIndex(api.selectedScrollSnap());
  }, []);

  React.useEffect(() => {
    if (!emblaApi) return;
    emblaApi.on("select", () => onSelect(emblaApi));
  }, [emblaApi, onSelect]);

  React.useEffect(() => {
    if (!lightboxApi) return;
    lightboxApi.on("select", () => onSelect(lightboxApi));
  }, [lightboxApi, onSelect]);

  React.useEffect(() => {
    if (isOpen && lightboxApi) {
      lightboxApi.scrollTo(selectedIndex, true);
    }
  }, [isOpen, lightboxApi, selectedIndex]);

  React.useEffect(() => {
    if (!isOpen || !lightboxApi) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        lightboxApi.scrollPrev();
      } else if (e.key === "ArrowRight") {
        lightboxApi.scrollNext();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, lightboxApi]);

  if ((!images || images.length === 0) && !videoUrl) return null;

  const totalItems = images.length + (videoUrl ? 1 : 0);
  const secondaryStartIndex = videoUrl && images.length < 5 ? 0 : 1;
  const secondaryImages = images.slice(
    secondaryStartIndex,
    secondaryStartIndex + 4,
  );

  return (
    <div className="w-full">
      {/* --- MOBILE VIEW: CAROUSEL --- */}
      <div className="md:hidden relative group bg-muted rounded-2xl overflow-hidden shadow-[var(--shadow-sm)] img-frame">
        <div className="overflow-hidden" ref={emblaRef}>
          <div className="flex items-stretch">
            {videoUrl && (
              <div className="flex-[0_0_100%] min-w-0 relative aspect-[4/4.5] max-h-[56dvh] overflow-hidden bg-muted">
                <VideoPlayer
                  url={videoUrl}
                  title={alt}
                  poster={images[0]}
                  isActive={!isOpen && selectedIndex === 0}
                />
                <button
                  type="button"
                  aria-label={`${alt} - Video`}
                  className="absolute inset-0 z-10 w-full h-full cursor-pointer border-0 p-0 bg-transparent touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                  onClick={() => {
                    setSelectedIndex(0);
                    setIsOpen(true);
                  }}
                />
              </div>
            )}
            {images.map((src, index) => (
              <button
                type="button"
                aria-label={`${alt} - ${photoWord} ${index + 1}`}
                className="flex-[0_0_100%] min-w-0 relative aspect-[4/4.5] max-h-[56dvh] cursor-pointer border-0 p-0 bg-transparent text-left touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                key={index}
                onClick={() => {
                  setSelectedIndex(videoUrl ? index + 1 : index);
                  setIsOpen(true);
                }}
              >
                <Image
                  src={src}
                  alt={`${alt} - ${photoWord} ${index + 1}`}
                  fill
                  className="object-cover"
                  style={{
                    viewTransitionName:
                      packageSlug && index === 0
                        ? `package-cover-${packageSlug}`
                        : undefined,
                  }}
                  sizes="100vw"
                  loading={index === 0 ? "eager" : "lazy"}
                />
              </button>
            ))}
          </div>
        </div>

        <div className="absolute top-0 inset-x-0 h-24 bg-gradient-to-b from-black/50 to-transparent pointer-events-none z-10" />
        <div className="absolute bottom-0 inset-x-0 h-28 bg-gradient-to-t from-black/60 to-transparent pointer-events-none z-10" />

        {(onShare || onFavorite || onBack) && (
          <div className="absolute top-3.5 inset-x-3.5 flex justify-between items-start z-20">
            {onBack ? (
              <Button
                size="icon"
                variant="secondary"
                aria-label="Go back"
                className="rounded-full shadow-[var(--shadow-sm)] bg-background/90 hover:bg-background text-foreground border border-border/60 h-11 w-11 touch-manipulation"
                onClick={(e) => {
                  e.stopPropagation();
                  onBack();
                }}
              >
                <ChevronLeft className="h-5 w-5 rtl:rotate-180" />
              </Button>
            ) : (
              <div />
            )}
            <div className="flex gap-2">
              {onShare && (
                <Button
                  size="icon"
                  variant="secondary"
                  aria-label="Share package"
                  className="rounded-full shadow-[var(--shadow-sm)] bg-background/90 hover:bg-background text-foreground border border-border/60 h-11 w-11 touch-manipulation"
                  onClick={(e) => {
                    e.stopPropagation();
                    onShare();
                  }}
                >
                  <Share2 className="h-4 w-4" />
                </Button>
              )}
              {onFavorite && (
                <Button
                  size="icon"
                  variant="secondary"
                  aria-label={
                    isFavorite ? "Remove from favorites" : "Save to favorites"
                  }
                  className="rounded-full shadow-[var(--shadow-sm)] bg-background/90 hover:bg-background text-foreground border border-border/60 h-11 w-11 touch-manipulation"
                  onClick={(e) => {
                    e.stopPropagation();
                    onFavorite();
                  }}
                >
                  <Heart
                    className={cn(
                      "h-4 w-4",
                      isFavorite ? "fill-primary text-primary" : "",
                    )}
                  />
                </Button>
              )}
            </div>
          </div>
        )}

        <div className="absolute bottom-3.5 inset-x-3.5 flex items-center justify-between gap-2 z-20 pointer-events-none">
          <div className="w-16" aria-hidden="true" />
          {totalItems <= 8 && (
            <div className="flex items-center justify-center gap-1.5">
              {Array.from({ length: totalItems }).map((_, i) => (
                <div
                  key={i}
                  className={cn(
                    "h-1.5 w-1.5 rounded-full transition-[width,background-color] duration-200",
                    i === selectedIndex ? "bg-white w-4" : "bg-white/50",
                  )}
                />
              ))}
            </div>
          )}
          <button
            type="button"
            onClick={() => setIsOpen(true)}
            aria-label={t("show_all_photos")}
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full bg-black/55 hover:bg-black/70 text-white border border-white/15 py-1.5 px-3 text-xs font-medium tabular-nums backdrop-blur-md touch-manipulation transition-colors"
          >
            <Expand className="h-3 w-3 opacity-80" aria-hidden="true" />
            <span>
              {selectedIndex + 1} / {totalItems}
            </span>
          </button>
        </div>
      </div>

      {/* --- DESKTOP VIEW: PREMIUM GRID --- */}
      <div className="hidden md:block">
        <div className="grid grid-cols-4 grid-rows-2 gap-2 h-[360px] lg:h-[470px] w-full overflow-hidden rounded-2xl relative group/grid img-frame">
          {/* Main Hero (Video or Image) */}
          {videoUrl ? (
            <div className="col-span-2 row-span-2 relative overflow-hidden bg-muted">
              <VideoPlayer
                url={videoUrl}
                title={alt}
                poster={images[0]}
                isActive={!isOpen}
                preloadPoster
              />
              <button
                type="button"
                aria-label={`${alt} - Video`}
                className="absolute inset-0 z-10 w-full h-full cursor-pointer border-0 p-0 bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                onClick={() => {
                  setSelectedIndex(0);
                  setIsOpen(true);
                }}
              />
            </div>
          ) : (
            <button
              type="button"
              aria-label={`${alt} - ${photoWord} 1`}
              className="col-span-2 row-span-2 relative cursor-pointer overflow-hidden bg-muted flex items-center justify-center border-0 p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
              onClick={() => {
                setSelectedIndex(0);
                setIsOpen(true);
              }}
            >
              <Image
                src={images[0]}
                alt={alt}
                fill
                className="object-cover transition-transform duration-300 ease-out motion-safe:hover:scale-[1.03]"
                style={{
                  viewTransitionName: packageSlug
                    ? `package-cover-${packageSlug}`
                    : undefined,
                }}
                sizes="(max-width: 1024px) 50vw, (max-width: 1536px) 50vw, 800px"
                preload
                fetchPriority="high"
              />
            </button>
          )}

          {/* Secondary Images (Grid) */}
          {secondaryImages.map((src, index) => {
            const actualImageIndex = secondaryStartIndex + index;
            return (
              <button
                type="button"
                key={index}
                aria-label={`${alt} - ${photoWord} ${actualImageIndex + 1}`}
                className="relative cursor-pointer overflow-hidden bg-muted border-0 p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                onClick={() => {
                  setSelectedIndex(
                    videoUrl ? actualImageIndex + 1 : actualImageIndex,
                  );
                  setIsOpen(true);
                }}
              >
                <Image
                  src={src}
                  alt={`${alt} - ${photoWord} ${actualImageIndex + 1}`}
                  fill
                  className="object-cover transition-transform duration-300 ease-out motion-safe:hover:scale-[1.04]"
                  quality={75}
                  sizes="(max-width: 1024px) 25vw, (max-width: 1536px) 25vw, 400px"
                  loading="lazy"
                />
              </button>
            );
          })}

          <div className="absolute bottom-4 end-4 z-20">
            <Button
              className="bg-background/90 text-foreground shadow-[var(--shadow-md)] hover:bg-background backdrop-blur-md border border-border/60 transition-colors duration-150"
              onClick={() => {
                setSelectedIndex(0);
                setIsOpen(true);
              }}
            >
              <Grid className="h-4 w-4" />
              <span>{t("show_all_photos")}</span>
            </Button>
          </div>
        </div>
      </div>

      {/* --- LIGHTBOX DIALOG --- */}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Backdrop className="fixed inset-0 z-[110] bg-background data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
          <DialogPrimitive.Popup className="fixed inset-0 z-[120] w-screen h-[100dvh] flex flex-col items-center justify-center outline-none focus-visible:ring-2 focus-visible:ring-ring bg-background data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 duration-200">
            <DialogTitle className="sr-only">Photo Gallery</DialogTitle>

            <div className="absolute top-0 inset-x-0 min-h-16 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 flex items-center justify-end px-4 sm:px-10 z-[130]">
              <div className="absolute left-1/2 -translate-x-1/2">
                <span className="text-foreground font-medium text-sm sm:text-base tracking-tight tabular-nums">
                  {selectedIndex + 1} / {totalItems}
                </span>
              </div>
              <DialogClose
                aria-label="Close gallery"
                className={cn(
                  buttonVariants({ variant: "outline", size: "icon" }),
                  "h-11 w-11 rounded-full bg-card shadow-[var(--shadow-sm)] border-border text-foreground hover:bg-muted transition-colors touch-manipulation",
                )}
              >
                <X className="h-5 w-5" />
              </DialogClose>
            </div>

            <div className="w-full h-full flex items-center justify-center relative">
              <div className="overflow-hidden w-full h-full" ref={lightboxRef}>
                <div className="flex h-full">
                  {videoUrl && (
                    <div className="flex-[0_0_100%] min-w-0 h-full relative flex items-center justify-center bg-black">
                      <div className="w-full h-full max-w-4xl relative">
                        <VideoPlayer
                          url={videoUrl}
                          title={alt}
                          fit="contain"
                          poster={images[0]}
                          interactive
                          isActive={isOpen && selectedIndex === 0}
                        />
                      </div>
                    </div>
                  )}
                  {images.map((src, index) => (
                    <div
                      className="flex-[0_0_100%] min-w-0 h-full relative"
                      key={index}
                    >
                      <div className="relative w-full h-full flex items-center justify-center">
                        <Image
                          src={src}
                          alt={`${alt} - ${photoWord} ${index + 1}`}
                          fill
                          className="object-contain"
                          sizes="100vw"
                          loading={
                            (!videoUrl && index === selectedIndex) ||
                            (videoUrl && index + 1 === selectedIndex)
                              ? "eager"
                              : "lazy"
                          }
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="absolute start-3 sm:start-10 top-1/2 -translate-y-1/2 z-[130]">
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Previous photo"
                  className="h-11 w-11 rounded-full bg-card/90 backdrop-blur-sm shadow-[var(--shadow-sm)] border-border text-foreground hover:bg-muted transition-colors touch-manipulation"
                  onClick={() => lightboxApi?.scrollPrev()}
                >
                  <ChevronLeft className="h-5 w-5 sm:h-6 sm:w-6 rtl:rotate-180" />
                </Button>
              </div>
              <div className="absolute end-3 sm:end-10 top-1/2 -translate-y-1/2 z-[130]">
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Next photo"
                  className="h-11 w-11 rounded-full bg-card/90 backdrop-blur-sm shadow-[var(--shadow-sm)] border-border text-foreground hover:bg-muted transition-colors touch-manipulation"
                  onClick={() => lightboxApi?.scrollNext()}
                >
                  <ChevronRight className="h-5 w-5 sm:h-6 sm:w-6 rtl:rotate-180" />
                </Button>
              </div>
            </div>
          </DialogPrimitive.Popup>
        </DialogPrimitive.Portal>
      </Dialog>
    </div>
  );
}
