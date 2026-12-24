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

  // Track PageView on every route change
  // biome-ignore lint/correctness/useExhaustiveDependencies: Track page views on route change
  useEffect(() => {
    const handlePixel = async () => {
      if (!pixelId || !ensureFbqStub()) return;

      const { getUserDataForAdvancedMatching } = await import(
        "@/lib/analytics"
      );
      const userData = getUserDataForAdvancedMatching();
      const hashed: Record<string, string> = {};

      // Never read raw PII (email/phone/name) from URL query parameters to prevent
      // PII leakage into GA4 page_location, server logs, and HTTP referrers.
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

      // Initialize normally if advanced matching wasn't applied
      if (!hasInitialized.current && !window._fbqInitialized) {
        window.fbq("set", "autoConfig", false, pixelId);
        window.fbq("init", pixelId);
        hasInitialized.current = true;
        window._fbqInitialized = true;
      }

      window.fbq("track", "PageView");
    };

    // Ensure _fbc and _fbp cookies exist and are valid before firing events
    if (typeof window !== "undefined") {
      let currentFbc: string | null = null;
      let currentFbp: string | null = null;
      const fbcMatch = document.cookie.match(/(^| )_fbc=([^;]+)/);
      if (fbcMatch) currentFbc = fbcMatch[2];
      const fbpMatch = document.cookie.match(/(^| )_fbp=([^;]+)/);
      if (fbpMatch) currentFbp = fbpMatch[2];

      const isValidFbc =
        currentFbc &&
        /^fb\.[0-9]\.[0-9]{13,}\.[a-zA-Z0-9_=-]+(\.[a-zA-Z0-9_=-]+)?$/.test(
          currentFbc,
        );
      const isValidFbp =
        currentFbp &&
        /^fb\.[0-9]\.[0-9]{13,}\.[0-9]+(\.[a-zA-Z0-9_=-]+)?$/.test(currentFbp);

      const fbclid = searchParams.get("fbclid");
      if (fbclid && /^[a-zA-Z0-9_=-]+$/.test(fbclid)) {
        // Always update _fbc if fbclid is in URL to ensure it's fresh and correct
        const fbc = `fb.1.${Date.now()}.${fbclid}`;
        document.cookie = `_fbc=${fbc}; path=/; max-age=7776000; SameSite=Lax`;
      } else if (currentFbc && !isValidFbc) {
        // Clear corrupted fbc cookie
        document.cookie = `_fbc=; path=/; max-age=0; SameSite=Lax`;
      }

      if (!isValidFbp) {
        const fbp = `fb.1.${Date.now()}.${Math.floor(Math.random() * 10000000000)}`;
        document.cookie = `_fbp=${fbp}; path=/; max-age=7776000; SameSite=Lax`;
      }
    }

    handlePixel();
  }, [pathname, searchParams, pixelId]);

  // Don't render if no Pixel ID is configured
  if (!pixelId) {
    return null;
  }

  return (
    <>
      {/* Facebook Pixel Base Script — fbq queue & init are bootstrapped in layout.tsx beforeInteractive */}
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

      {/* Facebook Pixel NoScript Fallback */}
      <noscript>
        {/* biome-ignore lint/performance/noImgElement: Facebook Pixel requires img for noscript */}
        <img
          height="1"
          width="1"
          style={{ display: "none" }}
          src={`https://www.facebook.com/tr?id=${pixelId}&ev=PageView&noscript=1`}
          alt=""
          aria-hidden="true"
        />
      </noscript>

      {/* Meta Conversions API Parameter Builder (Client JS) removed to prevent fbc suffix corruption */}
    </>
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
