"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { useConsent } from "@/contexts/consent-context";

const SAFE_CLICK_ID = /^[a-zA-Z0-9_=-]+$/;

function AdTrackerInner() {
  const searchParams = useSearchParams();
  const { consent, isLoading } = useConsent();

  useEffect(() => {
    if (isLoading || consent !== "accepted_all") return;

    const days = 90;
    const date = new Date();
    date.setTime(date.getTime() + days * 24 * 60 * 60 * 1000);
    const expires = date.toUTCString();

    const gclid = searchParams.get("gclid");
    if (gclid && SAFE_CLICK_ID.test(gclid)) {
      document.cookie = `gclid=${gclid};expires=${expires};path=/;SameSite=Lax`;
    }

    const gbraid = searchParams.get("gbraid");
    if (gbraid && SAFE_CLICK_ID.test(gbraid)) {
      document.cookie = `gbraid=${gbraid};expires=${expires};path=/;SameSite=Lax`;
    }

    const wbraid = searchParams.get("wbraid");
    if (wbraid && SAFE_CLICK_ID.test(wbraid)) {
      document.cookie = `wbraid=${wbraid};expires=${expires};path=/;SameSite=Lax`;
    }

    const fbclid = searchParams.get("fbclid");
    if (fbclid && SAFE_CLICK_ID.test(fbclid)) {
      // Create Meta fbc cookie format: fb.1.timestamp.fbclid
      const fbcValue = `fb.1.${Date.now()}.${fbclid}`;
      document.cookie = `_fbc=${fbcValue};expires=${expires};path=/;SameSite=Lax`;
    }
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
