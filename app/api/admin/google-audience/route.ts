/**
 * Google Ads Customer Match CSV Export API
 *
 * Exports SHA-256 hashed customer data strictly following Google Ads Customer Match formatting:
 *   Header: Email,Phone,First Name,Last Name,Country,Zip
 *   - Email: lowercase, trimmed, Gmail/Googlemail dots stripped before '@' -> SHA-256 hex
 *   - Phone: E.164 WITH leading '+' (e.g. +14155552671) -> SHA-256 hex
 *   - First Name / Last Name: lowercase, trimmed -> SHA-256 hex
 *   - Country: UNHASHED 2-letter uppercase ISO-3166-1 alpha-2 (e.g. US, GB, DE, RU)
 *   - Zip: UNHASHED (empty when unavailable)
 *
 * Usage:
 *   GET /api/admin/google-audience?segment=buyers   -> Confirmed & completed buyers (default)
 *   GET /api/admin/google-audience?segment=all      -> Buyers + opted-in travel_guide/newsletter/resend_audience leads
 *   GET /api/admin/google-audience?raw=true         -> Unhashed (debug only!)
 *
 * @see https://support.google.com/google-ads/answer/7659867
 */

import { createHash } from "node:crypto";
import { parsePhoneNumber } from "libphonenumber-js/min";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  createServerAdminClient,
  getAdminErrorStatus,
  requireServerAdmin,
} from "@/lib/auth-server";
import { logError, sanitizeErrorForProduction } from "@/lib/errors";

function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function normalizeGoogleEmail(raw: string): string {
  const cleaned = raw.trim().toLowerCase();
  const atIdx = cleaned.indexOf("@");
  if (atIdx <= 0) return "";
  const local = cleaned.slice(0, atIdx);
  const domain = cleaned.slice(atIdx + 1);
  if (domain === "gmail.com" || domain === "googlemail.com") {
    return `${local.replace(/\./g, "")}@${domain}`;
  }
  return cleaned;
}

function normalizeGooglePhone(raw?: string | null): {
  e164: string;
  country: string;
} {
  if (!raw?.trim()) return { e164: "", country: "" };
  try {
    const parsed = parsePhoneNumber(raw.trim());
    if (parsed?.isValid()) {
      return {
        e164: parsed.number, // Includes leading '+' per Google Ads spec
        country: parsed.country || "",
      };
    }
  } catch {
    // Fall back to digit extraction below
  }
  const digits = raw.replace(/\D/g, "");
  if (digits.length >= 8 && digits.length <= 15) {
    return { e164: `+${digits}`, country: "" };
  }
  return { e164: "", country: "" };
}

function splitName(fullName: string): { first: string; last: string } {
  const parts = (fullName || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { first: "", last: "" };
  if (parts.length === 1) return { first: parts[0], last: "" };
  const last = parts.pop() ?? "";
  return { first: parts.join(" "), last };
}

function csvEscape(val: string): string {
  if (/[",\n\r]/.test(val)) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

interface AudienceContact {
  email: string;
  phoneE164: string;
  firstName: string;
  lastName: string;
  country: string;
}

export async function GET(request: NextRequest) {
  try {
    await requireServerAdmin();

    const { searchParams } = new URL(request.url);
    const segment = searchParams.get("segment") || "buyers";
    const rawMode = searchParams.get("raw") === "true";

    const supabase = await createServerAdminClient();
    const contactsByEmail = new Map<string, AudienceContact>();

    // 1. Always load confirmed & completed buyers
    const { data: bookings, error: bookingsError } = await supabase
      .from("bookings")
      .select("user_name, user_email, user_phone, country_code, status")
      .in("status", ["confirmed", "completed"])
      .not("user_email", "is", null)
      .not("user_email", "eq", "");

    if (bookingsError) throw bookingsError;

    for (const b of (bookings as Array<{
      user_name: string | null;
      user_email: string;
      user_phone: string | null;
      country_code: string | null;
    }> | null) || []) {
      const email = normalizeGoogleEmail(b.user_email || "");
      if (!email) continue;

      const { first, last } = splitName(b.user_name || "");
      const phoneInfo = normalizeGooglePhone(b.user_phone);
      const dbCountry = (b.country_code || "").trim().toUpperCase();
      const country = /^[A-Z]{2}$/.test(dbCountry)
        ? dbCountry
        : phoneInfo.country;

      const existing = contactsByEmail.get(email);
      if (!existing) {
        contactsByEmail.set(email, {
          email,
          phoneE164: phoneInfo.e164,
          firstName: first,
          lastName: last,
          country,
        });
      } else {
        if (!existing.phoneE164 && phoneInfo.e164)
          existing.phoneE164 = phoneInfo.e164;
        if (!existing.firstName && first) existing.firstName = first;
        if (!existing.lastName && last) existing.lastName = last;
        if (!existing.country && country) existing.country = country;
      }
    }

    // 2. Optionally include opted-in, non-unsubscribed leads (Travel Guide / Newsletter / Resend Audience)
    if (segment === "all") {
      const { data: leads, error: leadsError } = await supabase
        .from("leads")
        .select("first_name, last_name, email, phone")
        .eq("marketing_consent", true)
        .is("unsubscribed_at", null)
        .not("email", "is", null)
        .not("email", "eq", "");

      if (leadsError) throw leadsError;

      for (const lead of (leads as Array<{
        first_name: string | null;
        last_name: string | null;
        email: string;
        phone: string | null;
      }> | null) || []) {
        const email = normalizeGoogleEmail(lead.email || "");
        if (!email) continue;

        const phoneInfo = normalizeGooglePhone(lead.phone);
        const existing = contactsByEmail.get(email);
        if (!existing) {
          contactsByEmail.set(email, {
            email,
            phoneE164: phoneInfo.e164,
            firstName: (lead.first_name || "").trim(),
            lastName: (lead.last_name || "").trim(),
            country: phoneInfo.country,
          });
        }
      }
    }

    const contacts = Array.from(contactsByEmail.values());
    if (contacts.length === 0) {
      return new NextResponse("No eligible contacts found for export", {
        status: 404,
      });
    }

    const header = "Email,Phone,First Name,Last Name,Country,Zip";
    const rows = contacts.map((c) => {
      if (rawMode) {
        return [
          csvEscape(c.email),
          csvEscape(c.phoneE164),
          csvEscape(c.firstName),
          csvEscape(c.lastName),
          csvEscape(c.country),
          "",
        ].join(",");
      }

      return [
        c.email ? sha256Hex(c.email) : "",
        c.phoneE164 ? sha256Hex(c.phoneE164) : "",
        c.firstName ? sha256Hex(c.firstName.toLowerCase().trim()) : "",
        c.lastName ? sha256Hex(c.lastName.toLowerCase().trim()) : "",
        c.country, // Country MUST stay unhashed per Google Ads Customer Match spec
        "", // Zip unhashed
      ].join(",");
    });

    const csv = [header, ...rows].join("\n");
    const filename = `google-ads-customer-match-${segment}-${new Date().toISOString().split("T")[0]}.csv`;

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
        "X-Total-Contacts": String(contacts.length),
        "X-Export-Mode": rawMode ? "raw-debug" : "hashed",
        "X-Segment": segment,
      },
    });
  } catch (error) {
    logError(error instanceof Error ? error : new Error("Unknown error"), {
      endpoint: "admin/google-audience",
    });

    return NextResponse.json(
      { error: sanitizeErrorForProduction(error) },
      { status: getAdminErrorStatus(error) },
    );
  }
}
