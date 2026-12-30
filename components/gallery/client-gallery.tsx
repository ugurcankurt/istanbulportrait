"use client";

import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Image as ImageIcon,
  Loader2,
  X,
} from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Link } from "@/i18n/routing";

interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  thumbnail: string;
  url: string;
  downloadUrl?: string;
  metadata?: {
    time?: string;
    width?: number;
    height?: number;
  };
}

export default function ClientGallery({ bookingId }: { bookingId: string }) {
  const t = useTranslations("account.gallery");
  const [files, setFiles] = useState<DriveFile[]>([]);
  const [selectedGalleryFiles, setSelectedGalleryFiles] = useState<DriveFile[]>(
    [],
  );
  const [finalFiles, setFinalFiles] = useState<DriveFile[]>([]);
  const [activeTab, setActiveTab] = useState<string>("raw");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedImage, setSelectedImage] = useState<DriveFile | null>(null);
  const [isHighResLoaded, setIsHighResLoaded] = useState(false);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [touchEnd, setTouchEnd] = useState<number | null>(null);
  const [limitAlertOpen, setLimitAlertOpen] = useState(false);
  const [submitConfirmOpen, setSubmitConfirmOpen] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const [maxSelections, setMaxSelections] = useState(15);
  const [selectionStatus, setSelectionStatus] = useState<
    "pending" | "completed"
  >("pending");
  const [selectedFiles, setSelectedFiles] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [showMobileZipModal, setShowMobileZipModal] = useState(false);
  const [isZipping, setIsZipping] = useState(false);

  const activeFiles =
    activeTab === "raw"
      ? files
      : activeTab === "selected"
        ? selectedGalleryFiles
        : finalFiles;

  // Reset high-res fade-in state whenever the Lightbox moves to a different photo
  const currentSelectedId = selectedImage?.id;
  useEffect(() => {
    if (currentSelectedId) {
      setIsHighResLoaded(false);
    }
  }, [currentSelectedId]);

  // Close Lightbox cleanly when switching gallery tabs
  useEffect(() => {
    if (activeTab) {
      setIsLightboxOpen(false);
    }
  }, [activeTab]);

  useEffect(() => {
    setIsMobile(/iPhone|iPad|iPod|Android/i.test(navigator.userAgent));
  }, []);

  const fetchGallery = useCallback(async () => {
    try {
      const res = await fetch(`/api/account/gallery/${bookingId}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to load gallery");
      }
      if (data.error) throw new Error(data.error);

      const nextRaw: DriveFile[] = data.files || [];
      const nextSelected: DriveFile[] = data.selectedFiles || [];
      const nextFinal: DriveFile[] = data.finalFiles || [];

      setFiles(nextRaw);
      setSelectedGalleryFiles(nextSelected);
      setFinalFiles(nextFinal);

      if (nextFinal.length > 0) {
        setActiveTab("final");
        setSelectedImage(nextFinal[0]);
      } else if (
        data.selectionStatus === "completed" ||
        nextSelected.length > 0
      ) {
        setActiveTab("selected");
        setSelectedImage(nextSelected[0] || null);
      } else {
        setActiveTab("raw");
        setSelectedImage(nextRaw[0] || null);
      }

      if (data.maxSelections) setMaxSelections(data.maxSelections);
      if (data.selectionStatus) setSelectionStatus(data.selectionStatus);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load gallery");
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    fetchGallery();
  }, [fetchGallery]);

  // Preload adjacent high-res images for instant swiping inside Lightbox
  useEffect(() => {
    if (isLightboxOpen && selectedImage && activeFiles.length > 1) {
      const currentIndex = activeFiles.findIndex(
        (f) => f.id === selectedImage.id,
      );
      if (currentIndex !== -1) {
        const nextIndex = (currentIndex + 1) % activeFiles.length;
        const prevIndex =
          (currentIndex - 1 + activeFiles.length) % activeFiles.length;

        const imgNext = new window.Image();
        imgNext.src = activeFiles[nextIndex].url;

        const imgPrev = new window.Image();
        imgPrev.src = activeFiles[prevIndex].url;
      }
    }
  }, [isLightboxOpen, selectedImage, activeFiles]);

  const navigateImage = useCallback(
    (direction: "next" | "prev", e?: React.MouseEvent) => {
      if (e) e.stopPropagation();
      if (!selectedImage || activeFiles.length <= 1) return;
      const currentIndex = activeFiles.findIndex(
        (f) => f.id === selectedImage.id,
      );
      if (currentIndex === -1) return;

      const targetIndex =
        direction === "next"
          ? (currentIndex + 1) % activeFiles.length
          : (currentIndex - 1 + activeFiles.length) % activeFiles.length;
      setSelectedImage(activeFiles[targetIndex]);
    },
    [selectedImage, activeFiles],
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isLightboxOpen || !selectedImage) return;
      if (e.key === "ArrowRight") navigateImage("next");
      if (e.key === "ArrowLeft") navigateImage("prev");
      if (e.key === "Escape") setIsLightboxOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedImage, isLightboxOpen, navigateImage]);

  const onTouchStart = (e: React.TouchEvent) => {
    setTouchEnd(null);
    setTouchStart(e.targetTouches[0].clientX);
  };

  const onTouchMove = (e: React.TouchEvent) => {
    setTouchEnd(e.targetTouches[0].clientX);
  };

  const onTouchEndHandler = () => {
    if (!touchStart || !touchEnd) return;
    const distance = touchStart - touchEnd;
    if (distance > 50) navigateImage("next");
    if (distance < -50) navigateImage("prev");
  };

  const toggleSelection = (fileId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (selectionStatus === "completed") return;

    setSelectedFiles((prev) => {
      if (prev.includes(fileId)) {
        return prev.filter((id) => id !== fileId);
      }
      if (prev.length >= maxSelections) {
        setLimitAlertOpen(true);
        return prev;
      }
      return [...prev, fileId];
    });
  };

  const submitSelections = () => {
    if (selectedFiles.length === 0) return;
    setSubmitConfirmOpen(true);
  };

  const handleConfirmSubmit = async () => {
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/account/gallery/${bookingId}/select`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileIds: selectedFiles }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.error) {
        throw new Error(data.error || "Submission failed");
      }

      setSelectionStatus("completed");
      setSelectedFiles([]);
      setSubmitConfirmOpen(false);
      setIsLightboxOpen(false);
      toast.success(t("selectionComplete"));
      await fetchGallery();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDownload = async (file: DriveFile, e: React.MouseEvent) => {
    e.stopPropagation();
    if (downloadingId) return;
    setDownloadingId(file.id);
    try {
      const response = await fetch(file.downloadUrl || file.url);
      if (!response.ok) {
        throw new Error(`Download failed (HTTP ${response.status})`);
      }
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = file.name;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Download failed", err);
      toast.error(
        err instanceof Error
          ? err.message
          : "Download failed. Please try again.",
      );
    } finally {
      setDownloadingId(null);
    }
  };

  const triggerZipDownload = () => {
    setIsZipping(true);
    const form = document.createElement("form");
    form.method = "POST";
    form.action = `/api/account/gallery/${bookingId}/zip`;
    form.target = "_blank";

    const inputTab = document.createElement("input");
    inputTab.type = "hidden";
    inputTab.name = "tabName";
    inputTab.value = activeTab;

    form.appendChild(inputTab);
    document.body.appendChild(form);
    form.submit();
    document.body.removeChild(form);

    setTimeout(() => {
      setIsZipping(false);
      setShowMobileZipModal(false);
    }, 2000);
  };

  const downloadAll = async () => {
    if (activeFiles.length === 0) return;
    if (isMobile) {
      setShowMobileZipModal(true);
    } else {
      triggerZipDownload();
    }
  };

  const canSelectRaw =
    selectionStatus !== "completed" && activeTab === "raw" && files.length > 0;

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh]">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
        <p className="mt-4 text-muted-foreground">
          {t("loading") || "Loading your photos..."}
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-destructive/10 text-destructive p-6 rounded-xl border border-destructive/20 text-center space-y-4">
        <p className="font-semibold">{error}</p>
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link href="/account/dashboard">{t("backToDashboard")}</Link>}
        />
      </div>
    );
  }

  if (
    files.length === 0 &&
    selectedGalleryFiles.length === 0 &&
    finalFiles.length === 0
  ) {
    return (
      <div className="text-center py-28 bg-muted/20 rounded-3xl border-2 border-dashed border-border/50 flex flex-col items-center justify-center shadow-inner">
        <div className="bg-primary/5 p-6 rounded-full mb-6">
          <ImageIcon className="h-16 w-16 text-primary/50" />
        </div>
        <h3 className="mt-4 text-lg font-medium">{t("noPhotosYet")}</h3>
        <p className="mt-1 text-muted-foreground">{t("noPhotosDesc")}</p>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-28">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl sm:text-3xl font-serif font-normal tracking-tight">
            {t("title") || "Your Gallery"}
          </h1>
          {selectionStatus === "completed" ? (
            <p className="mt-1 text-sm sm:text-base text-emerald-600 font-medium">
              {t("selectionComplete")}
            </p>
          ) : (
            <p className="text-muted-foreground mt-1 text-sm sm:text-base">
              {t("selectUpTo")}{" "}
              <strong className="text-primary">{maxSelections}</strong>{" "}
              {t("photosToBeEdited")}
            </p>
          )}
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 gap-3">
          <TabsList className="bg-muted flex-wrap h-auto">
            <TabsTrigger value="raw">
              {t("rawPhotos")} ({files.length})
            </TabsTrigger>
            {(selectedGalleryFiles.length > 0 ||
              selectionStatus === "completed") && (
              <TabsTrigger value="selected">
                {t("selectedPhotos")} ({selectedGalleryFiles.length})
              </TabsTrigger>
            )}
            {finalFiles.length > 0 && (
              <TabsTrigger
                value="final"
                className="bg-primary/10 text-primary data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
              >
                {t("finalEdited")} ({finalFiles.length})
              </TabsTrigger>
            )}
          </TabsList>
          <Button
            onClick={downloadAll}
            disabled={activeFiles.length === 0 || isZipping}
            variant="outline"
            className="w-full sm:w-auto"
          >
            {isZipping ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Download className="w-4 h-4 mr-2" />
            )}
            {t("downloadAll")}
          </Button>
        </div>

        {/* Modern Responsive Grid Layout */}
        <div className="bg-background/50 rounded-2xl md:rounded-3xl border border-border/40 p-2.5 sm:p-4 lg:p-6">
          {activeFiles.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-muted-foreground min-h-[260px]">
              <ImageIcon className="h-12 w-12 mb-4 opacity-50" />
              <p>{t("noPhotosHere")}</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 md:gap-4 lg:gap-5">
              {activeFiles.map((f) => {
                const isSelected =
                  activeTab === "raw" && selectedFiles.includes(f.id);
                return (
                  <div
                    key={f.id}
                    onClick={() => {
                      setSelectedImage(f);
                      setIsLightboxOpen(true);
                    }}
                    className={`group relative aspect-[4/5] rounded-xl md:rounded-2xl overflow-hidden cursor-pointer bg-muted transition-[transform,box-shadow,border-color] duration-200 hover:shadow-xl hover:-translate-y-0.5 ${
                      isSelected
                        ? "ring-2 ring-primary ring-offset-2 ring-offset-background"
                        : ""
                    }`}
                  >
                    <Image
                      src={f.thumbnail}
                      alt={f.name}
                      fill
                      unoptimized
                      sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
                      className="object-cover transition-transform duration-300 ease-out motion-safe:group-hover:scale-[1.04]"
                    />

                    {/* Direct One-Click Grid Selection Toggle on Raw Tab */}
                    {canSelectRaw && (
                      <button
                        type="button"
                        aria-label={
                          isSelected ? `Deselect ${f.name}` : `Select ${f.name}`
                        }
                        aria-pressed={isSelected}
                        onClick={(e) => toggleSelection(f.id, e)}
                        className={`absolute top-2 right-2 z-20 flex h-8 w-8 items-center justify-center rounded-full border transition-all shadow-md ${
                          isSelected
                            ? "bg-primary border-primary text-primary-foreground scale-105"
                            : "bg-black/45 border-white/60 text-white hover:bg-black/70 opacity-90 sm:opacity-75 sm:group-hover:opacity-100"
                        }`}
                      >
                        <Check className="w-4 h-4 stroke-[2.75]" />
                      </button>
                    )}

                    {/* Subtle Hover Overlay */}
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors duration-300 pointer-events-none" />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Tabs>

      {/* Persistent Sticky Selection Bar on Gallery Grid (Visible even when Lightbox is closed!) */}
      {canSelectRaw && !isLightboxOpen && (
        <div className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] left-4 right-4 md:left-auto md:right-8 md:w-[440px] p-4 bg-card/95 backdrop-blur-xl border border-border shadow-2xl rounded-2xl z-40">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="bg-primary/10 p-2.5 rounded-xl hidden sm:block">
                <CheckCircle2 className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-xs sm:text-sm text-muted-foreground font-medium">
                  {t("selectionProgress")}
                </p>
                <p className="font-bold text-lg leading-none mt-0.5 tabular-nums">
                  <span
                    className={
                      selectedFiles.length === maxSelections
                        ? "text-primary text-xl"
                        : "text-xl text-foreground"
                    }
                  >
                    {selectedFiles.length}
                  </span>
                  <span className="text-muted-foreground">
                    {" "}
                    / {maxSelections}
                  </span>
                </p>
              </div>
            </div>
            <Button
              onClick={submitSelections}
              disabled={selectedFiles.length === 0 || isSubmitting}
              className="rounded-xl h-11 px-5 shadow-md"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  {t("submitting")}
                </>
              ) : (
                t("submitPhotos", { count: selectedFiles.length }) ||
                `Submit ${selectedFiles.length} Photos`
              )}
            </Button>
          </div>
        </div>
      )}

      {/* Full-Screen Lightbox Dialog */}
      <Dialog open={isLightboxOpen} onOpenChange={setIsLightboxOpen}>
        <DialogContent
          className="max-w-[100vw] sm:max-w-[100vw] w-screen h-[100dvh] m-0 p-0 rounded-none bg-black/95 backdrop-blur-sm border-none flex flex-col overflow-hidden [&>button]:hidden z-50"
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") navigateImage("next");
            if (e.key === "ArrowLeft") navigateImage("prev");
          }}
        >
          <DialogTitle className="sr-only">
            {selectedImage?.name || t("title") || "Photo preview"}
          </DialogTitle>

          {selectedImage && (
            <div
              className="flex-1 relative flex flex-col items-center justify-center p-0 overflow-hidden w-full h-full"
              onTouchStart={onTouchStart}
              onTouchMove={onTouchMove}
              onTouchEnd={onTouchEndHandler}
            >
              {/* Custom Close Button */}
              <Button
                variant="ghost"
                size="icon"
                aria-label="Close photo preview"
                className="absolute top-4 right-4 md:top-6 md:right-6 z-50 text-white/80 hover:text-white hover:bg-white/20 bg-black/40 rounded-full h-10 w-10 md:h-12 md:w-12 backdrop-blur-md"
                onClick={() => setIsLightboxOpen(false)}
              >
                <X className="w-6 h-6" />
              </Button>

              {/* Navigation Arrows */}
              {activeFiles.length > 1 && (
                <>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Previous photo"
                    className="absolute left-2 md:left-6 top-1/2 -translate-y-1/2 text-white/80 hover:text-white hover:bg-white/20 bg-black/40 z-20 h-12 w-12 md:h-16 md:w-16 rounded-full hidden sm:flex backdrop-blur-md transition-colors"
                    onClick={(e) => navigateImage("prev", e)}
                  >
                    <ChevronLeft className="w-8 h-8 md:w-10 md:h-10" />
                  </Button>

                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Next photo"
                    className="absolute right-2 md:right-6 top-1/2 -translate-y-1/2 text-white/80 hover:text-white hover:bg-white/20 bg-black/40 z-20 h-12 w-12 md:h-16 md:w-16 rounded-full hidden sm:flex backdrop-blur-md transition-colors"
                    onClick={(e) => navigateImage("next", e)}
                  >
                    <ChevronRight className="w-8 h-8 md:w-10 md:h-10" />
                  </Button>
                </>
              )}

              {/* Top Action Bar (inside Lightbox) */}
              <div className="absolute top-4 left-4 md:top-6 md:left-6 z-50 flex items-center gap-2 md:gap-3">
                {activeTab === "raw" && selectionStatus !== "completed" && (
                  <Button
                    className={`rounded-full shadow-lg transition-colors duration-200 gap-2 h-10 md:h-12 px-4 md:px-5 ${
                      selectedFiles.includes(selectedImage.id)
                        ? "bg-primary text-white hover:bg-primary/90 shadow-primary/30 scale-105"
                        : "bg-white/20 backdrop-blur-md text-white hover:bg-white/30 border-transparent"
                    }`}
                    onClick={(e) => toggleSelection(selectedImage.id, e)}
                  >
                    <CheckCircle2 className="w-5 h-5 md:w-6 md:h-6" />
                    <span className="font-medium text-sm md:text-base">
                      {selectedFiles.includes(selectedImage.id)
                        ? t("selectedPhotos")
                        : t("select")}
                    </span>
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Download ${selectedImage.name}`}
                  disabled={downloadingId === selectedImage.id}
                  className="bg-white/20 backdrop-blur-md border-transparent text-white hover:bg-white/30 hover:text-white rounded-full shadow-lg h-10 w-10 md:h-12 md:w-12"
                  onClick={(e) => handleDownload(selectedImage, e)}
                >
                  {downloadingId === selectedImage.id ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <Download className="w-5 h-5" />
                  )}
                </Button>
              </div>

              {/* Image Info Overlay (inside Lightbox) */}
              <div className="absolute bottom-28 md:bottom-32 left-4 md:left-6 z-20 bg-black/40 backdrop-blur-md text-white/90 px-3 md:px-5 py-2 md:py-3 rounded-xl md:rounded-2xl border border-white/10 flex flex-col pointer-events-none shadow-2xl">
                <span className="font-bold text-xs md:text-base tracking-wide text-white drop-shadow-md">
                  {selectedImage.name.replace(/\.[^/.]+$/, "")}
                </span>
                {selectedImage.metadata?.time && (
                  <span className="text-[10px] md:text-sm font-medium text-white/70 mt-0.5">
                    {(() => {
                      const timeStr = selectedImage.metadata.time;
                      const [date, time] = timeStr.split(" ");
                      if (!date || !time) return timeStr;
                      const [y, m, d] = date.split(":");
                      const [h, min] = time.split(":");
                      if (y && m && d && h && min)
                        return `${d}.${m}.${y} - ${h}:${min}`;
                      return timeStr;
                    })()}
                  </span>
                )}
              </div>

              {/* Main Image with Progressive Blur-Up (unoptimized for authenticated cookie access) */}
              <div className="w-full h-full flex items-center justify-center p-2 sm:p-8 relative">
                <Image
                  key={`thumb-${selectedImage.id}`}
                  src={selectedImage.thumbnail}
                  alt=""
                  aria-hidden="true"
                  fill
                  unoptimized
                  className={`object-contain drop-shadow-2xl absolute transition-opacity duration-300 ease-out ${isHighResLoaded ? "opacity-0" : "opacity-100 blur-md scale-105"}`}
                  draggable={false}
                  sizes="100vw"
                />
                <Image
                  key={`full-${selectedImage.id}`}
                  src={selectedImage.url}
                  alt={selectedImage.name}
                  fill
                  unoptimized
                  className={`object-contain drop-shadow-2xl relative z-10 transition-opacity duration-200 ease-out ${isHighResLoaded ? "opacity-100" : "opacity-0"}`}
                  draggable={false}
                  onLoad={() => setIsHighResLoaded(true)}
                  sizes="100vw"
                />
              </div>

              {/* Image Counter */}
              <div className="absolute bottom-28 md:bottom-32 right-4 md:right-auto md:left-1/2 md:-translate-x-1/2 text-white/80 bg-black/40 px-3 md:px-4 py-1.5 md:py-2 rounded-full text-[10px] md:text-sm font-medium tracking-wide backdrop-blur-md z-50 shadow-2xl tabular-nums">
                {activeFiles.findIndex((f) => f.id === selectedImage.id) + 1} /{" "}
                {activeFiles.length}
              </div>
            </div>
          )}

          {/* Sticky Bottom Selection Bar inside Lightbox */}
          {canSelectRaw && isLightboxOpen && (
            <div className="fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom))] left-4 right-4 md:left-6 md:right-auto md:w-[420px] p-4 bg-black/60 backdrop-blur-xl border border-white/10 shadow-2xl rounded-2xl z-[60]">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="bg-white/10 p-2.5 rounded-xl hidden sm:block">
                    <CheckCircle2 className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <p className="text-sm text-white/70 font-medium">
                      {t("selectionProgress")}
                    </p>
                    <p className="font-bold text-lg leading-none mt-0.5 text-white tabular-nums">
                      <span
                        className={
                          selectedFiles.length === maxSelections
                            ? "text-primary text-xl"
                            : "text-xl"
                        }
                      >
                        {selectedFiles.length}
                      </span>
                      <span className="text-white/50"> / {maxSelections}</span>
                    </p>
                  </div>
                </div>
                <Button
                  onClick={submitSelections}
                  disabled={selectedFiles.length === 0 || isSubmitting}
                  className="rounded-xl h-12 px-6 shadow-md"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      {t("submitting")}
                    </>
                  ) : (
                    t("submitPhotos", { count: selectedFiles.length }) ||
                    `Submit ${selectedFiles.length} Photos`
                  )}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={limitAlertOpen} onOpenChange={setLimitAlertOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("limitReached") || "Limit Reached"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("selectUpTo")} {maxSelections} {t("photosToBeEdited")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction onClick={() => setLimitAlertOpen(false)}>
              {t("ok") || "OK"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={submitConfirmOpen} onOpenChange={setSubmitConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("submitSelections") || "Submit Selections"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("submitConfirm", { count: selectedFiles.length })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isSubmitting}>
              {t("cancel") || "Cancel"}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleConfirmSubmit();
              }}
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : null}
              {t("confirm") || "Confirm"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={showMobileZipModal}
        onOpenChange={setShowMobileZipModal}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("mobileZipTitle") || "Download ZIP on Mobile"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("mobileZipDesc") ||
                "Downloading a ZIP file on mobile devices might require a file manager to open. Do you want to proceed?"}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isZipping}>
              {t("cancel") || "Cancel"}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                triggerZipDownload();
              }}
              disabled={isZipping}
            >
              {isZipping ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : null}
              {t("download") || "Download"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
