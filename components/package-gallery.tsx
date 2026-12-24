"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import useEmblaCarousel from "embla-carousel-react";
import {
  ChevronLeft,
  ChevronRight,
  Grid,
  Heart,
  Play,
  Share2,
  X,
} from "lucide-react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import * as React from "react";
import { Badge } from "@/components/ui/badge";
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
  autoLoadIframe = false,
}: {
  url: string;
  title?: string;
  fit?: "cover" | "contain";
  poster?: string;
  autoLoadIframe?: boolean;
}) => {
  const [isPlaying, setIsPlaying] = React.useState(autoLoadIframe);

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
        return { type: "mp4", src: url };
      }
      if (
        parsed.hostname.includes("youtube.com") ||
        parsed.hostname.includes("youtu.be")
      ) {
        const videoId =
          parsed.searchParams.get("v") ||
          parsed.pathname.split("/").filter(Boolean).pop();
        return {
          type: "youtube",
          src: `https://www.youtube.com/embed/${videoId}?autoplay=1&mute=1&loop=1&playlist=${videoId}&rel=0&playsinline=1`,
        };
      }
      if (parsed.hostname.includes("vimeo.com")) {
        const videoId = parsed.pathname.split("/").filter(Boolean).pop();
        return {
          type: "vimeo",
          src: `https://player.vimeo.com/video/${videoId}?autoplay=1&loop=1&muted=1`,
        };
      }
      if (parsed.hostname.includes("instagram.com")) {
        let pathname = parsed.pathname;
        if (pathname.startsWith("/reel/")) {
          pathname = pathname.replace("/reel/", "/p/");
        }
        if (!pathname.endsWith("/")) pathname += "/";
        return {
          type: "instagram",
          src: `https://www.instagram.com${pathname}embed/`,
        };
      }
    } catch (_e) {
      return null;
    }
    return null;
  }, [url]);

  if (!embed) return null;

  if (embed.type === "mp4") {
    return (
      <video
        src={embed.src}
        poster={poster}
        autoPlay
        loop
        muted
        playsInline
        preload="metadata"
        className={cn(
          "w-full h-full",
          fit === "cover" ? "object-cover" : "object-contain",
        )}
      />
    );
  }

  if (!isPlaying && poster) {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setIsPlaying(true);
        }}
        aria-label={`Play ${title}`}
        className="group/play relative block w-full h-full border-0 p-0 bg-muted cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        <Image
          src={poster}
          alt={title}
          fill
          className="object-cover transition-transform duration-500 ease-out motion-safe:group-hover/play:scale-[1.03]"
          sizes="(max-width: 768px) 100vw, 50vw"
          preload
        />
        <div className="absolute inset-0 bg-black/25 group-hover/play:bg-black/35 transition-colors duration-200" />
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-background/90 text-foreground shadow-[var(--shadow-lg)] ring-1 ring-black/10 transition-transform duration-200 motion-safe:group-hover/play:scale-105">
            <Play className="h-5 w-5 fill-current ms-0.5" aria-hidden="true" />
          </span>
        </div>
      </button>
    );
  }

  return (
    <iframe
      src={embed.src}
      title={title}
      loading="lazy"
      className="w-full h-full bg-black"
      frameBorder="0"
      allow="autoplay; encrypted-media; picture-in-picture"
      allowFullScreen
      scrolling="no"
    />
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

  if ((!images || images.length === 0) && !videoUrl) return null;

  const totalItems = images.length + (videoUrl ? 1 : 0);

  return (
    <div className="w-full">
      {/* --- MOBILE VIEW: CAROUSEL --- */}
      <div className="md:hidden relative group bg-muted rounded-2xl overflow-hidden shadow-[var(--shadow-sm)] img-frame">
        <div className="overflow-hidden" ref={emblaRef}>
          <div className="flex items-stretch">
            {videoUrl && (
              <div className="flex-[0_0_100%] min-w-0 relative aspect-[4/5] bg-muted">
                <VideoPlayer url={videoUrl} title={alt} poster={images[0]} />
              </div>
            )}
            {images.map((src, index) => (
              <button
                type="button"
                aria-label={`${alt} - ${photoWord} ${index + 1}`}
                className="flex-[0_0_100%] min-w-0 relative aspect-[4/5] cursor-pointer border-0 p-0 bg-transparent text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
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
                  preload={!videoUrl && index === 0}
                />
              </button>
            ))}
          </div>
        </div>

        <div className="absolute top-0 inset-x-0 h-24 bg-gradient-to-b from-black/50 to-transparent pointer-events-none z-10" />
        <div className="absolute bottom-0 inset-x-0 h-32 bg-gradient-to-t from-black/60 to-transparent pointer-events-none z-10" />

        {(onShare || onFavorite || onBack) && (
          <div className="absolute top-4 inset-x-4 flex justify-between items-start z-20">
            {onBack ? (
              <Button
                size="icon"
                variant="secondary"
                aria-label="Go back"
                className="rounded-full shadow-[var(--shadow-sm)] bg-background/90 hover:bg-background text-foreground border border-border/60 h-11 w-11"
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
                  className="rounded-full shadow-[var(--shadow-sm)] bg-background/90 hover:bg-background text-foreground border border-border/60 h-11 w-11"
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
                  className="rounded-full shadow-[var(--shadow-sm)] bg-background/90 hover:bg-background text-foreground border border-border/60 h-11 w-11"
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

        <div className="absolute bottom-10 end-4 z-20">
          <Badge
            variant="secondary"
            className="bg-black/45 text-white border border-white/15 py-1 px-2.5 text-xs font-medium tabular-nums backdrop-blur-md"
          >
            {selectedIndex + 1} / {totalItems}
          </Badge>
        </div>

        <div className="absolute bottom-5 inset-x-0 flex justify-center gap-1.5 z-20 pointer-events-none">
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
      </div>

      {/* --- DESKTOP VIEW: PREMIUM GRID --- */}
      <div className="hidden md:block">
        <div className="grid grid-cols-4 grid-rows-2 gap-2 h-[360px] lg:h-[470px] w-full overflow-hidden rounded-2xl relative group/grid img-frame">
          {/* Main Hero (Video or Image) */}
          {videoUrl ? (
            <div className="col-span-2 row-span-2 relative overflow-hidden bg-muted flex items-center justify-center">
              <VideoPlayer url={videoUrl} title={alt} poster={images[0]} />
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
                className="object-cover transition-transform duration-500 ease-out motion-safe:hover:scale-[1.03]"
                style={{
                  viewTransitionName: packageSlug
                    ? `package-cover-${packageSlug}`
                    : undefined,
                }}
                sizes="(max-width: 1024px) 50vw, (max-width: 1536px) 50vw, 800px"
                preload
              />
            </button>
          )}

          {/* Secondary Images (Grid) */}
          {images
            .slice(videoUrl ? 1 : 1, videoUrl ? 5 : 5)
            .map((src, index) => (
              <button
                type="button"
                key={index}
                aria-label={`${alt} - ${photoWord} ${index + 2}`}
                className="relative cursor-pointer overflow-hidden bg-muted border-0 p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                onClick={() => {
                  setSelectedIndex(videoUrl ? index + 2 : index + 1);
                  setIsOpen(true);
                }}
              >
                <Image
                  src={src}
                  alt={`${alt} - ${photoWord} ${index + 2}`}
                  fill
                  className="object-cover transition-transform duration-500 ease-out motion-safe:hover:scale-[1.04]"
                  quality={75}
                  sizes="(max-width: 1024px) 25vw, (max-width: 1536px) 25vw, 400px"
                  loading="lazy"
                />
              </button>
            ))}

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

            <div className="absolute top-0 inset-x-0 h-20 flex items-center justify-end px-4 sm:px-10 z-[130]">
              <div className="absolute left-1/2 -translate-x-1/2">
                <span className="text-foreground font-medium text-sm sm:text-base tracking-tight tabular-nums">
                  {selectedIndex + 1} / {totalItems}
                </span>
              </div>
              <DialogClose
                aria-label="Close gallery"
                className={cn(
                  buttonVariants({ variant: "outline", size: "icon" }),
                  "h-10 w-10 sm:h-11 sm:w-11 rounded-full bg-card shadow-[var(--shadow-sm)] border-border text-foreground hover:bg-muted transition-colors",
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
                          autoLoadIframe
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

              <div className="absolute start-4 sm:start-10 top-1/2 -translate-y-1/2 z-[130]">
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Previous photo"
                  className="h-10 w-10 sm:h-11 sm:w-11 rounded-full bg-card shadow-[var(--shadow-sm)] border-border text-foreground hover:bg-muted transition-colors"
                  onClick={() => lightboxApi?.scrollPrev()}
                >
                  <ChevronLeft className="h-5 w-5 sm:h-6 sm:w-6 rtl:rotate-180" />
                </Button>
              </div>
              <div className="absolute end-4 sm:end-10 top-1/2 -translate-y-1/2 z-[130]">
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Next photo"
                  className="h-10 w-10 sm:h-11 sm:w-11 rounded-full bg-card shadow-[var(--shadow-sm)] border-border text-foreground hover:bg-muted transition-colors"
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
