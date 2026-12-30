"use client";

import {
  getExternalId,
  getValidFbc,
  getValidFbp,
  trackContact,
} from "@/lib/analytics";

export type WhatsAppSourceSurface =
  | "floating_button"
  | "booking_card"
  | "contact_page"
  | "footer"
  | "navigation";

const REF_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const PENDING_ATTR_KEY = "ip_pending_attribution_v1";
const UTM_ATTR_KEY = "ip_utm_attribution_v1";

interface StoredUtmAttribution {
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmTerm?: string;
  utmContent?: string;
  landingPage?: string;
  referrer?: string;
}

interface PendingClickIds {
  gclid?: string;
  gbraid?: string;
  wbraid?: string;
  fbclid?: string;
}

/**
 * Generates a short, human-readable, unambiguous WhatsApp session code (e.g. "WA-7K4M").
 * Uses 32 characters (excludes 0/O/1/I) -> 1,048,576 combinations.
 */
export function generateWhatsAppRefCode(): string {
  const length = 4;
  let code = "";

  try {
    if (typeof crypto !== "undefined" && crypto.getRandomValues) {
      const bytes = crypto.getRandomValues(new Uint8Array(length));
      for (let i = 0; i < length; i++) {
        code += REF_ALPHABET[bytes[i] % REF_ALPHABET.length];
      }
      return `WA-${code}`;
    }
  } catch {
    // Fallback to Math.random below
  }

  for (let i = 0; i < length; i++) {
    code += REF_ALPHABET[Math.floor(Math.random() * REF_ALPHABET.length)];
  }
  return `WA-${code}`;
}

/**
 * Appends `[Ref: WA-XXXX]` naturally to the WhatsApp pre-filled message
 * and builds the wa.me URL.
 */
export function buildTrackedWhatsAppUrl(
  phoneNumber: string,
  baseMessage: string,
  refCode: string,
): string {
  const digits = phoneNumber.replace(/[^\d]/g, "");
  const trimmedMsg = baseMessage.trim();
  const fullMessage = trimmedMsg
    ? `${trimmedMsg} [Ref: ${refCode}]`
    : `Hi! I would like to inquire about an Istanbul photoshoot. [Ref: ${refCode}]`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(fullMessage)}`;
}

function readSessionJson<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as T) : null;
  } catch {
    return null;
  }
}

export interface StartWhatsAppSessionOptions {
  sourceSurface: WhatsAppSourceSurface;
  packageId?: string;
  locale?: string;
  refCode?: string;
}

/**
 * Synchronously records a WhatsApp click attribution session (fire-and-forget via keepalive)
 * and fires GA4 + Meta Pixel/CAPI Contact tracking.
 *
 * Designed to stay strictly synchronous so iOS Safari / Android Chrome popup blockers
 * never block opening the WhatsApp link.
 */
export function startWhatsAppSession(
  options: StartWhatsAppSessionOptions,
): string {
  const refCode = options.refCode || generateWhatsAppRefCode();

  // Fire standard Contact tracking (GA4 + Meta Pixel + Meta CAPI)
  trackContact("whatsapp", {
    refCode,
    packageId: options.packageId,
  });

  if (typeof window === "undefined") return refCode;

  try {
    const urlParams = new URLSearchParams(window.location.search);
    const storedUtm = readSessionJson<StoredUtmAttribution>(UTM_ATTR_KEY);
    const pendingClicks = readSessionJson<PendingClickIds>(PENDING_ATTR_KEY);

    const gclid = urlParams.get("gclid") || pendingClicks?.gclid || undefined;
    const gbraid =
      urlParams.get("gbraid") || pendingClicks?.gbraid || undefined;
    const wbraid =
      urlParams.get("wbraid") || pendingClicks?.wbraid || undefined;

    const payload = {
      refCode,
      sourceSurface: options.sourceSurface,
      packageId: options.packageId || null,
      locale: options.locale || "en",
      landingPage: window.location.href,
      referrer: storedUtm?.referrer || document.referrer || null,
      utmSource: urlParams.get("utm_source") || storedUtm?.utmSource || null,
      utmMedium: urlParams.get("utm_medium") || storedUtm?.utmMedium || null,
      utmCampaign:
        urlParams.get("utm_campaign") || storedUtm?.utmCampaign || null,
      utmTerm: urlParams.get("utm_term") || storedUtm?.utmTerm || null,
      utmContent: urlParams.get("utm_content") || storedUtm?.utmContent || null,
      gclid: gclid || null,
      gbraid: gbraid || null,
      wbraid: wbraid || null,
      fbc: getValidFbc() || null,
      fbp: getValidFbp() || null,
      externalId: getExternalId() || null,
    };

    fetch("/api/whatsapp/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify(payload),
    }).catch(() => {
      // Non-blocking: never prevent WhatsApp navigation
    });
  } catch {
    // Non-blocking
  }

  return refCode;
}
