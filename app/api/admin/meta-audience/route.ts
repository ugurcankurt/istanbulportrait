/**
 * Meta Custom Audience Export API
 *
 * Exports customers from Supabase BOOKINGS table as a Meta-compatible Value-Based Lookalike CSV.
 * Uses real `bookings.country_code` (with E.164 phone country fallback) instead of hardcoded "TR"
 * so international tourists (US/UK/DE/RU/FR/ES/RO) achieve maximum Meta Event Match Quality (EMQ).
 *
 * Meta SHA256 requirements:
 * - Email: lowercase + trim -> SHA256
 * - Phone: E.164 digits only -> SHA256
 * - Name: lowercase + trimmed first/last -> SHA256
 * - Country: lowercase 2-letter ISO-3166-1 alpha-2 -> SHA256 (empty if unknown)
 * - value / LOOKALIKE_VALUE: unhashed numeric EUR amount
 *
 * Usage:
 *   GET /api/admin/meta-audience                     -> All bookings
 *   GET /api/admin/meta-audience?status=buyers       -> Confirmed & completed buyers (recommended for Lookalike)
 *   GET /api/admin/meta-audience?status=confirmed    -> Confirmed bookings only
 *   GET /api/admin/meta-audience?min_bookings=2      -> Repeat customers only
 *   GET /api/admin/meta-audience?raw=true            -> Unhashed (debug only!)
 *
 * @see https://www.facebook.com/business/help/2082575038703844
 */

import { parsePhoneNumber } from "libphonenumber-js/min";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  createServerAdminClient,
  getAdminErrorStatus,
  requireServerAdmin,
} from "@/lib/auth-server";
import { logError, sanitizeErrorForProduction } from "@/lib/errors";
import { hashCustomerData, hashPhoneNumber } from "@/lib/facebook";

function splitName(fullName: string): { first: string; last: string } {
  const parts = (fullName || "").trim().split(/\s+/);
  if (parts.length === 1) return { first: parts[0] ?? "", last: "" };
  const last = parts.pop() ?? "";
  return { first: parts.join(" "), last };
}

function resolveCountryCode(
  dbCountry?: string | null,
  phone?: string | null,
): string {
  const cleaned = (dbCountry || "").trim().toUpperCase();
  if (/^[A-Z]{2}$/.test(cleaned)) {
    return cleaned;
  }
  if (phone) {
    try {
      const parsed = parsePhoneNumber(phone);
      if (parsed?.country && /^[A-Z]{2}$/.test(parsed.country)) {
        return parsed.country;
      }
    } catch {
      // Ignore unparseable phone numbers
    }
  }
  return "";
}

function csvEscape(val: string | number): string {
  const str = String(val ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

interface BookingRow {
  user_name: string;
  user_email: string;
  user_phone: string;
  total_amount: number;
  package_id: string;
  status: string;
  country_code?: string | null;
}

export async function GET(request: NextRequest) {
  try {
    await requireServerAdmin();

    const { searchParams } = new URL(request.url);
    const rawMode = searchParams.get("raw") === "true";
    const minBookings = Math.max(
      1,
      parseInt(searchParams.get("min_bookings") || "1", 10),
    );
    const statusFilter = searchParams.get("status") || "buyers";

    const supabase = await createServerAdminClient();

    // ── 1. Query bookings table directly ────────────────────────────────────
    let query = supabase
      .from("bookings")
      .select(
        "user_name, user_email, user_phone, total_amount, package_id, status, country_code",
      )
      .not("user_email", "is", null)
      .not("user_email", "eq", "");

    if (statusFilter === "buyers") {
      query = query.in("status", ["confirmed", "completed"]);
    } else if (statusFilter !== "all") {
      query = query.eq("status", statusFilter);
    }

    const { data: bookings, error } = await query;

    if (error) throw error;
    if (!bookings || bookings.length === 0) {
      return new NextResponse(
        `No bookings found with status: ${statusFilter}`,
        { status: 404 },
      );
    }

    // ── 2. Deduplicate by email — one row per customer ────────────────────────
    const customerMap = new Map<
      string,
      {
        name: string;
        email: string;
        phone: string;
        country: string;
        booking_count: number;
        total_value: number;
        packages: string[];
      }
    >();

    for (const b of bookings as BookingRow[]) {
      const email = (b.user_email || "").toLowerCase().trim();
      if (!email) continue;

      const resolvedCountry = resolveCountryCode(b.country_code, b.user_phone);

      let entry = customerMap.get(email);
      if (!entry) {
        entry = {
          name: b.user_name || "",
          email,
          phone: b.user_phone || "",
          country: resolvedCountry,
          booking_count: 0,
          total_value: 0,
          packages: [],
        };
        customerMap.set(email, entry);
      }

      entry.booking_count++;
      entry.total_value += Number(b.total_amount) || 0;
      if (!entry.country && resolvedCountry) {
        entry.country = resolvedCountry;
      }
      if (!entry.phone && b.user_phone) {
        entry.phone = b.user_phone;
      }
      if (b.package_id && !entry.packages.includes(b.package_id)) {
        entry.packages.push(b.package_id);
      }
    }

    // ── 3. Filter by minimum booking count ────────────────────────────────────
    const eligible = Array.from(customerMap.values()).filter(
      (c) => c.booking_count >= minBookings,
    );

    if (eligible.length === 0) {
      return new NextResponse(
        `No customers with at least ${minBookings} booking(s) found`,
        { status: 404 },
      );
    }

    // ── 4. Build Meta-compatible CSV ──────────────────────────────────────────
    // Columns: email, phone, fn, ln, country, value, LOOKALIKE_VALUE
    const csvHeader = "email,phone,fn,ln,country,value,LOOKALIKE_VALUE";

    const csvRows = await Promise.all(
      eligible.map(async (customer) => {
        const { first, last } = splitName(customer.name);
        const value = Math.round(customer.total_value * 100) / 100;

        if (rawMode) {
          return [
            csvEscape(customer.email),
            csvEscape(customer.phone),
            csvEscape(first),
            csvEscape(last),
            csvEscape(customer.country),
            value,
            value,
          ].join(",");
        }

        return [
          customer.email ? await hashCustomerData(customer.email) : "",
          customer.phone ? await hashPhoneNumber(customer.phone) : "",
          first ? await hashCustomerData(first.toLowerCase().trim()) : "",
          last ? await hashCustomerData(last.toLowerCase().trim()) : "",
          customer.country
            ? await hashCustomerData(customer.country.toLowerCase())
            : "",
          value,
          value,
        ].join(",");
      }),
    );

    const csv = [csvHeader, ...csvRows].join("\n");

    // ── 5. Return downloadable CSV ─────────────────────────────────────────────
    const filename = `meta-lookalike-audience-${statusFilter}-${new Date().toISOString().split("T")[0]}${minBookings > 1 ? `-repeat${minBookings}x` : ""}.csv`;

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
        "X-Total-Customers": String(eligible.length),
        "X-Total-Bookings": String(bookings.length),
        "X-Export-Mode": rawMode ? "raw-debug" : "hashed",
        "X-Status-Filter": statusFilter,
        "X-Min-Bookings": String(minBookings),
      },
    });
  } catch (error) {
    logError(error instanceof Error ? error : new Error("Unknown error"), {
      endpoint: "admin/meta-audience",
    });

    return NextResponse.json(
      { error: sanitizeErrorForProduction(error) },
      { status: getAdminErrorStatus(error) },
    );
  }
}
