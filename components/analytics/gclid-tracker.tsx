"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { useConsent } from "@/contexts/consent-context";

const SAFE_CLICK_ID = /^[a-zA-Z0-9_=-]{1,256}$/;
const PENDING_ATTR_KEY = "ip_pending_attribution_v1";

interface PendingAttribution {
  gclid?: string;
  gbraid?: string;
  wbraid?: string;
  fbclid?: string;
}

function readPendingAttribution(): PendingAttribution {
  try {
    const raw = sessionStorage.getItem(PENDING_ATTR_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writePendingAttribution(data: PendingAttribution) {
  try {
    sessionStorage.setItem(PENDING_ATTR_KEY, JSON.stringify(data));
  } catch {
    // Ignore restricted WebView / private mode storage errors
  }
}

function clearPendingAttribution() {
  try {
    sessionStorage.removeItem(PENDING_ATTR_KEY);
  } catch {
    // Ignore
  }
}

function AdTrackerInner() {
  const searchParams = useSearchParams();
  const { consent, isLoading } = useConsent();

  // 1. Capture incoming click IDs transiently in tab-scoped sessionStorage on landing
  //    so they survive page navigations before the user clicks "Accept All".
  useEffect(() => {
    const gclid = searchParams.get("gclid");
    const gbraid = searchParams.get("gbraid");
    const wbraid = searchParams.get("wbraid");
    const fbclid = searchParams.get("fbclid");

    const incoming: PendingAttribution = {};
    if (gclid && SAFE_CLICK_ID.test(gclid)) incoming.gclid = gclid;
    if (gbraid && SAFE_CLICK_ID.test(gbraid)) incoming.gbraid = gbraid;
    if (wbraid && SAFE_CLICK_ID.test(wbraid)) incoming.wbraid = wbraid;
    if (fbclid && SAFE_CLICK_ID.test(fbclid)) incoming.fbclid = fbclid;

    if (Object.keys(incoming).length > 0) {
      const existing = readPendingAttribution();
      writePendingAttribution({ ...existing, ...incoming });
    }
  }, [searchParams]);

  // 2. Once consent is resolved:
  //    - If "essential_only": wipe transient sessionStorage immediately.
  //    - If "accepted_all": promote to durable 1st-party HTTP Set-Cookie via
  //      /api/analytics/attribution (bypasses iOS Safari/Chrome WebKit ITP 24h-7d JS cap).
  useEffect(() => {
    if (isLoading) return;

    if (consent === "essential_only") {
      clearPendingAttribution();
      return;
    }

    if (consent !== "accepted_all") return;

    const pending = readPendingAttribution();
    const gclid = searchParams.get("gclid");
    const gbraid = searchParams.get("gbraid");
    const wbraid = searchParams.get("wbraid");
    const fbclid = searchParams.get("fbclid");

    const payload: PendingAttribution = {
      ...pending,
      ...(gclid && SAFE_CLICK_ID.test(gclid) ? { gclid } : {}),
      ...(gbraid && SAFE_CLICK_ID.test(gbraid) ? { gbraid } : {}),
      ...(wbraid && SAFE_CLICK_ID.test(wbraid) ? { wbraid } : {}),
      ...(fbclid && SAFE_CLICK_ID.test(fbclid) ? { fbclid } : {}),
    };

    const hasNewClickIds = Object.keys(payload).length > 0;
    const fbpCookieMissing = !document.cookie.includes("_fbp=");

    if (!hasNewClickIds && !fbpCookieMissing) return;

    fetch("/api/analytics/attribution", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      keepalive: true,
    })
      .then((res) => {
        if (res.ok) clearPendingAttribution();
      })
      .catch(() => {
        // Non-blocking fallback
      });
  }, [searchParams, consent, isLoading]);

  return null;
}

export function GclidTracker() {
  return (
    <Suspense fallback={null}>
      <AdTrackerInner />
    </Suspense>
  );
}
