"use client";

import { RiWhatsappLine as WhatsAppIcon } from "@remixicon/react";
import { X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useInView } from "react-intersection-observer";
import { useIsMobile } from "@/hooks/use-mobile";
import { usePathname } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import {
  buildTrackedWhatsAppUrl,
  startWhatsAppSession,
} from "@/lib/whatsapp-attribution";

interface WhatsAppButtonProps {
  phoneNumber: string;
  className?: string;
}

export function WhatsAppButton({
  phoneNumber,
  className,
}: WhatsAppButtonProps) {
  const t = useTranslations("whatsapp");
  const locale = useLocale();
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [showNotification, setShowNotification] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [isMinimized, setIsMinimized] = useState(true);
  const isMobile = useIsMobile();

  // Check if we are on a package detail, checkout, or account page
  const segments = (pathname as string).split("/").filter(Boolean);
  const isPackageDetail =
    (pathname as string).startsWith("/packages/") ||
    (segments.length >= 2 &&
      [
        "packages",
        "paketler",
        "pakete",
        "forfaits",
        "paquetes",
        "pachete",
        "pakety",
      ].includes(segments[0]));
  const isPackagesPage =
    (pathname as string) === "/packages" || isPackageDetail;
  const shouldHideFab =
    isPackageDetail ||
    (pathname as string).startsWith("/checkout") ||
    (pathname as string).startsWith("/account");

  // Intersection Observer for scroll-based animation
  const { ref, inView } = useInView({
    threshold: 0.1,
    triggerOnce: true,
    delay: 100,
  });

  // Handle 4-second minimization on mobile
  useEffect(() => {
    if (mounted && isMobile) {
      if (isPackagesPage) {
        setIsMinimized(true);
        return;
      }

      if (!showNotification) {
        const timer = setTimeout(() => {
          setIsMinimized(true);
        }, 4000);
        return () => clearTimeout(timer);
      }
    }
  }, [mounted, isMobile, showNotification, isPackagesPage]);

  // Check for first-time visitor
  useEffect(() => {
    // If on packages page, skip the greeting notification
    if (isPackagesPage) return;

    const hasSeenGreeting = localStorage.getItem("hasSeenWhatsAppGreeting");
    if (!hasSeenGreeting) {
      const timer = setTimeout(() => {
        setShowNotification(true);
        setIsTyping(true);
        // Turn off typing after 1.8 seconds
        setTimeout(() => setIsTyping(false), 1800);
      }, 3000); // Show notification after 3 seconds
      return () => clearTimeout(timer);
    }
  }, [isPackagesPage]);

  const dismissNotification = (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    setShowNotification(false);
    localStorage.setItem("hasSeenWhatsAppGreeting", "true");
  };

  // Auto-dismiss on scroll or click anywhere
  useEffect(() => {
    if (!showNotification) return;

    const handleInteraction = () => {
      // Small check to ensure we only dismiss if it's currently showing
      setShowNotification(false);
      localStorage.setItem("hasSeenWhatsAppGreeting", "true");
    };

    // Add listeners after a slight delay to prevent immediate dismissal
    // if the user is currently scrolling when it pops up
    const timer = setTimeout(() => {
      window.addEventListener("scroll", handleInteraction, { passive: true });
      window.addEventListener("mousedown", handleInteraction);
      window.addEventListener("touchstart", handleInteraction, {
        passive: true,
      });
    }, 1000);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("scroll", handleInteraction);
      window.removeEventListener("mousedown", handleInteraction);
      window.removeEventListener("touchstart", handleInteraction);
    };
  }, [showNotification]);

  // Detect mount
  useEffect(() => {
    setMounted(true);
  }, []);

  // Handle visibility animation when in view
  useEffect(() => {
    if (inView) {
      setIsVisible(true);
    }
  }, [inView]);

  const formattedNumber = phoneNumber.replace(/[^\d]/g, "");
  const message = encodeURIComponent(t("message"));
  const whatsappUrl = `https://wa.me/${formattedNumber}?text=${message}`;

  if (shouldHideFab) {
    return null;
  }

  return (
    <div
      ref={ref}
      dir="ltr"
      className={cn(
        "fixed z-50 flex flex-col items-end gap-3 transition-[opacity,transform] duration-300 ease-out",
        isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6",
        mounted && isMobile
          ? isMinimized
            ? "right-0"
            : "right-4"
          : "bottom-6 right-6",
        className,
      )}
      style={
        mounted && isMobile
          ? {
              bottom: isMinimized
                ? `calc(${isPackageDetail ? "8.5rem" : "5.5rem"} + env(safe-area-inset-bottom, 0px) + var(--cookie-banner-height, 0px))`
                : `calc(${isPackageDetail ? "7.5rem" : "1rem"} + env(safe-area-inset-bottom, 0px) + var(--cookie-banner-height, 0px))`,
            }
          : undefined
      }
    >
      {/* First-time visitor notification popover */}
      {showNotification && (
        <div className="absolute bottom-full right-0 mb-4 w-60 sm:w-72 bg-popover/95 backdrop-blur-md border border-border/70 shadow-[var(--shadow-lg)] rounded-2xl p-4 animate-in fade-in slide-in-from-bottom-2 zoom-in-95 duration-200 origin-bottom-right">
          <button
            type="button"
            onClick={dismissNotification}
            className="absolute top-0 right-0 flex size-11 items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/50 rounded-full transition-colors touch-manipulation"
            aria-label={t("close_notification")}
          >
            <X className="w-3.5 h-3.5" />
          </button>

          {isTyping ? (
            <div className="flex items-center gap-1.5 py-1 px-1">
              <div className="w-1.5 h-1.5 bg-whatsapp rounded-full animate-pulse" />
              <div className="w-1.5 h-1.5 bg-whatsapp rounded-full animate-pulse [animation-delay:150ms]" />
              <div className="w-1.5 h-1.5 bg-whatsapp rounded-full animate-pulse [animation-delay:300ms]" />
              <span className="text-xs text-muted-foreground ml-1.5 font-medium">
                Typing...
              </span>
            </div>
          ) : (
            <div className="pr-4 animate-in fade-in slide-in-from-left-2 duration-300">
              <p className="font-bold text-foreground text-sm sm:text-base tracking-tight">
                {t("notification_title")}
              </p>
              <p className="text-muted-foreground text-xs sm:text-sm mt-1 leading-relaxed font-medium">
                {t("notification_message")}
              </p>
            </div>
          )}

          {/* Tail pointer element pointing to WhatsApp button */}
          <div className="absolute -bottom-2 right-6 w-4 h-4 bg-popover/95 border-b border-r transform rotate-45 translate-y-[1px]" />
        </div>
      )}

      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          "relative group rounded-full transition-transform duration-300 ease-out motion-reduce:transition-none active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
          isMinimized && mounted && isMobile
            ? "translate-x-0 rounded-l-2xl rounded-r-none"
            : "",
        )}
        aria-label={t("tooltip")}
        onClick={(e) => {
          dismissNotification();
          const refCode = startWhatsAppSession({
            sourceSurface: "floating_button",
            locale,
          });
          e.currentTarget.href = buildTrackedWhatsAppUrl(
            formattedNumber,
            t("message"),
            refCode,
          );
        }}
      >
        <div
          className={cn(
            "relative flex items-center justify-center shadow-[var(--shadow-md)] transition-[transform,background-color,border-radius] duration-300 motion-reduce:transition-none overflow-hidden w-14 h-14",
            "bg-whatsapp hover:bg-whatsapp/90 text-white ring-1 ring-black/10",
            mounted && isMobile && isMinimized
              ? "rounded-l-2xl rounded-r-none translate-x-1.5"
              : "rounded-full",
          )}
        >
          <WhatsAppIcon
            aria-hidden="true"
            className="text-white z-10 w-7 h-7"
          />
        </div>
      </a>
    </div>
  );
}

export function WhatsAppButtonCompact({
  phoneNumber,
  className,
}: WhatsAppButtonProps) {
  return <WhatsAppButton phoneNumber={phoneNumber} className={className} />;
}
