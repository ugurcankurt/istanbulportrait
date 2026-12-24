"use client";

import { ChevronLeft, ChevronRight, ZoomIn } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";

export interface GalleryImage {
  id: string;
  src: string;
  alt: string;
  category: string;
}

interface GallerySectionProps {
  header?: React.ReactNode;
  images: GalleryImage[];
}

export function GallerySection({ header, images = [] }: GallerySectionProps) {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  // Deterministic slice ensures SSR HTML matches hydrated DOM (zero CLS, zero duplicate image fetches)
  const displayImages = images.slice(0, 8);

  const openLightbox = (imageId: string) => {
    setSelectedImage(imageId);
    setIsDialogOpen(true);
  };

  const navigateImage = (direction: "prev" | "next") => {
    if (selectedImage === null) return;

    const currentIndex = displayImages.findIndex(
      (img) => img.id === selectedImage,
    );
    let newIndex;

    if (direction === "next") {
      newIndex = (currentIndex + 1) % displayImages.length;
    } else {
      newIndex =
        (currentIndex - 1 + displayImages.length) % displayImages.length;
    }

    setSelectedImage(displayImages[newIndex].id);
  };

  const selectedIndex = displayImages.findIndex(
    (img) => img.id === selectedImage,
  );
  const selectedImageData =
    selectedIndex >= 0 ? displayImages[selectedIndex] : undefined;

  return (
    <section className="py-14 sm:py-20 bg-muted/15 border-y border-border/50">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        {header}

        {/* Gallery Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5 lg:gap-6 mx-auto">
          {displayImages.map((image, index) => (
            <div
              key={image.id}
              id={`gallery-image-${image.id}`}
              className={`group relative aspect-[4/5] rounded-2xl overflow-hidden bg-muted img-frame ${
                index >= 6 ? "hidden md:block" : ""
              }`}
            >
              <button
                onClick={() => openLightbox(image.id)}
                className="relative block w-full h-full border-0 p-0 bg-transparent cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                aria-label={`View ${image.alt} in fullscreen`}
                type="button"
              >
                <Image
                  src={image.src}
                  alt={image.alt}
                  fill
                  className="object-cover transition-transform duration-300 ease-out motion-safe:group-hover:scale-[1.03] motion-reduce:transform-none"
                  sizes="(max-width: 639px) 48vw, (max-width: 1023px) 48vw, (max-width: 1279px) 31vw, 22vw"
                  quality={50}
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    target.style.display = "none";
                  }}
                />
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors duration-200" />
                <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                  <div className="bg-black/50 backdrop-blur-sm border border-white/20 rounded-full p-2.5 text-white">
                    <ZoomIn className="w-5 h-5" aria-hidden="true" />
                  </div>
                </div>
              </button>
            </div>
          ))}
        </div>

        {/* Lightbox Dialog */}
        <Dialog
          open={isDialogOpen}
          onOpenChange={(open) => {
            setIsDialogOpen(open);
            if (!open) {
              setSelectedImage(null);
            }
          }}
        >
          <DialogContent className="max-w-4xl max-h-[90vh] p-0 bg-black/95">
            <DialogTitle className="sr-only">
              {selectedImageData?.alt}
            </DialogTitle>
            <DialogDescription className="sr-only">
              Gallery image lightbox
            </DialogDescription>
            {selectedImageData && (
              <div className="relative">
                <div className="relative aspect-auto max-h-[80vh]">
                  <Image
                    src={selectedImageData.src}
                    alt={selectedImageData.alt}
                    width={800}
                    height={600}
                    quality={75}
                    className="object-contain w-full h-full"
                    onError={() => {
                      // Image loading failed, fallback handled by browser
                    }}
                  />
                </div>

                {/* Navigation */}
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Previous photo"
                  className="absolute left-4 top-1/2 -translate-y-1/2 bg-black/55 border-white/20 text-white hover:bg-black/75"
                  onClick={() => navigateImage("prev")}
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Next photo"
                  className="absolute right-4 top-1/2 -translate-y-1/2 bg-black/55 border-white/20 text-white hover:bg-black/75"
                  onClick={() => navigateImage("next")}
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>

                {selectedIndex >= 0 && (
                  <div className="absolute bottom-3 right-4 px-2.5 py-1 rounded-full bg-black/60 text-white/90 text-xs font-medium tabular-nums">
                    {selectedIndex + 1} / {displayImages.length}
                  </div>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </section>
  );
}
