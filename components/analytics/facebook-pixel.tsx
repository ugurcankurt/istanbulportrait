"use client";

import { usePathname, useSearchParams } from "next/navigation";
import Script from "next/script";
import { Suspense, useCallback, useEffect, useRef } from "react";
import { useConsent } from "@/contexts/consent-context";
import { hashCustomerData, hashPhoneNumber } from "@/lib/hash-utils";

// Extend Window interface locally for global flags
declare global {
  interface Window {
    _fbqInitialized?: boolean;
    _fbqAdvancedMatchingSent?: boolean;
  }
}

interface FbqQueueFunction {
  (...args: unknown[]): void;
  callMethod?: (...args: unknown[]) => void;
  push: FbqQueueFunction;
  loaded: boolean;
  version: string;
  queue: unknown[];
}

function ensureFbqStub(): boolean {
  if (typeof window === "undefined") return false;
  if (typeof window.fbq === "function") return true;
  const queueShim: FbqQueueFunction = ((...args: unknown[]) => {
    if (queueShim.callMethod) {
      queueShim.callMethod(...args);
    } else {
      queueShim.queue.push(args);
    }
  }) as FbqQueueFunction;
  queueShim.queue = [];
  queueShim.push = queueShim;
  queueShim.loaded = true;
  queueShim.version = "2.0";
  window.fbq = queueShim as unknown as typeof window.fbq;
  const win = window as unknown as { _fbq?: typeof window.fbq };
  if (!win._fbq) {
    win._fbq = window.fbq;
  }
  return true;
}

function FacebookPixelInner({ pixelId }: { pixelId?: string | null }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { consent } = useConsent();
  const hasInitialized = useRef(false);
  const advancedMatchingSentRef = useRef(false);
  const lastTrackedCapiKeyRef = useRef<string | null>(null);

  const syncConsent = useCallback(() => {
    if (!ensureFbqStub()) return;
    if (consent === "accepted_all") {
      // Full consent — allow personalized ads & tracking
      window.fbq("consent", "grant");
    } else {
      // 'essential_only' or null (not yet chosen) — revoke ad tracking
      window.fbq("consent", "revoke");
    }
  }, [consent]);

  // Sync Meta Consent Mode whenever user makes a choice
  useEffect(() => {
    syncConsent();
  }, [syncConsent]);

  // Track deduplicated hybrid PageView (Browser Pixel + Server CAPI) when consented.
  // Re-runs when `consent` transitions to "accepted_all" so first-time Google/Organic visitors
  // who accept cookies immediately enter Instagram/Facebook retargeting pools (even with ad-blockers).
  useEffect(() => {
    const searchStr = searchParams.toString();
    const routeKey = `${pathname}${searchStr ? `?${searchStr}` : ""}`;

    const handlePixelAndCapi = async () => {
      if (!pixelId || !ensureFbqStub()) return;
      if (consent !== "accepted_all") return;

      // Prevent duplicate PageView dispatches for the exact same route view
      if (lastTrackedCapiKeyRef.current === routeKey) return;
      lastTrackedCapiKeyRef.current = routeKey;

      const {
        generateEventId,
        getExternalId,
        getUserDataForAdvancedMatching,
        getValidFbc,
        getValidFbp,
      } = await import("@/lib/analytics");

      const userData = getUserDataForAdvancedMatching();
      const hashed: Record<string, string> = {};

      // Never read raw PII from URL query parameters
      if (
        userData &&
        !advancedMatchingSentRef.current &&
        !window._fbqAdvancedMatchingSent
      ) {
        if (userData.email) hashed.em = await hashCustomerData(userData.email);
        if (userData.phone) hashed.ph = await hashPhoneNumber(userData.phone);
        if (userData.firstName)
          hashed.fn = await hashCustomerData(userData.firstName);
        if (userData.lastName)
          hashed.ln = await hashCustomerData(userData.lastName);
        if (userData.city) hashed.ct = await hashCustomerData(userData.city);
        if (userData.state) hashed.st = await hashCustomerData(userData.state);
        if (userData.zip) hashed.zp = await hashCustomerData(userData.zip);
        if (userData.country)
          hashed.country = await hashCustomerData(userData.country);
        if (userData.dob) hashed.db = await hashCustomerData(userData.dob);
        if (userData.gender)
          hashed.ge = await hashCustomerData(userData.gender);

        if (Object.keys(hashed).length > 0) {
          window.fbq("set", "autoConfig", false, pixelId);
          window.fbq("init", pixelId, hashed);
          advancedMatchingSentRef.current = true;
          hasInitialized.current = true;
          window._fbqAdvancedMatchingSent = true;
          window._fbqInitialized = true;
        }
      }

      if (!hasInitialized.current && !window._fbqInitialized) {
        window.fbq("set", "autoConfig", false, pixelId);
        window.fbq("init", pixelId);
        hasInitialized.current = true;
        window._fbqInitialized = true;
      }

      // 1. Generate shared event_id per Meta Hybrid Deduplication spec
      const pageViewEventId = `pv_${generateEventId()}`;
      const fbc = getValidFbc();
      const fbp = getValidFbp();
      const externalId = getExternalId();

      // 2. Fire Browser Meta Pixel PageView with eventID
      window.fbq("track", "PageView", {}, { eventID: pageViewEventId });

      // 3. Fire matching Server-Side Meta CAPI PageView with identical event_id
      //    so iOS Safari / ad-blocker visitors from Google/Organic still enter IG/FB retargeting.
      try {
        await fetch("/api/facebook/conversions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          keepalive: true,
          body: JSON.stringify({
            event_name: "PageView",
            event_id: pageViewEventId,
            event_source_url: window.location.href,
            external_id: externalId,
            fbc,
            fbp,
            customer_email: userData?.email || undefined,
            customer_phone: userData?.phone || undefined,
            first_name: userData?.firstName || undefined,
            last_name: userData?.lastName || undefined,
            country: userData?.country || undefined,
          }),
        });
      } catch {
        // Non-blocking: Pixel already fired
      }
    };

    handlePixelAndCapi();
  }, [pathname, searchParams, pixelId, consent]);

  if (!pixelId) {
    return null;
  }

  return (
    <Script
      id="facebook-pixel"
      src="https://connect.facebook.net/en_US/fbevents.js"
      strategy="afterInteractive"
      onReady={() => {
        syncConsent();
        if (pixelId && ensureFbqStub() && !window._fbqInitialized) {
          window.fbq("set", "autoConfig", false, pixelId);
          window.fbq("init", pixelId);
          hasInitialized.current = true;
          window._fbqInitialized = true;
        }
      }}
    />
  );
}

export function FacebookPixel({ pixelId }: { pixelId?: string | null }) {
  if (!pixelId) {
    return null;
  }

  return (
    <Suspense fallback={null}>
      <FacebookPixelInner pixelId={pixelId} />
    </Suspense>
  );
}

/**
 * @deprecated Consent is now managed automatically inside <FacebookPixel /> via useConsent().
 * Kept for backwards compatibility — safe to call but no longer needed.
 */
export function FacebookPixelConsentUpdate(consentGranted: boolean) {
  if (typeof window === "undefined" || !window.fbq) return;
  if (consentGranted) {
    window.fbq("consent", "grant");
  } else {
    window.fbq("consent", "revoke");
  }
}
