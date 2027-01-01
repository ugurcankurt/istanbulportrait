import { parsePhoneNumber } from "libphonenumber-js/min";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createServerAdminClient,
  getAdminErrorStatus,
  requireServerAdmin,
} from "@/lib/auth-server";
import {
  DatabaseConnectionError,
  handleSupabaseError,
  logError,
  sanitizeErrorForProduction,
  ValidationError,
} from "@/lib/errors";
import { revalidatePublicBookingsStatsCache } from "@/lib/public-cache";
import {
  sendBookingCancellationEmail,
  sendBookingConfirmation,
  sendBookingRescheduledEmail,
  sendPackageReviewInviteEmail,
} from "@/lib/resend";
import { settingsService } from "@/lib/settings-service";

const manualBookingSchema = z.object({
  customerName: z.string().trim().min(2, "Customer name is required").max(160),
  customerPhone: z.string().trim().min(5, "Phone number is required").max(40),
  customerEmail: z
    .string()
    .trim()
    .max(200)
    .optional()
    .default("")
    .refine(
      (val) => val === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val),
      "Invalid email address",
    ),
  packageId: z.string().trim().min(1, "Package is required").max(120),
  bookingDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
  bookingTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, "Time must be HH:MM"),
  peopleCount: z.number().int().min(1).max(50).optional().default(1),
  totalAmount: z.number().min(0).max(100000),
  depositPaid: z.number().min(0).max(100000).optional().default(0),
  status: z
    .enum(["pending", "confirmed", "completed"])
    .optional()
    .default("confirmed"),
  locale: z.enum(["en", "de", "fr", "es", "ru", "ro"]).optional().default("en"),
  channel: z
    .enum(["whatsapp", "instagram", "phone", "walk_in"])
    .optional()
    .default("whatsapp"),
  whatsappRefCode: z.string().trim().max(32).optional(),
  notes: z.string().trim().max(2000).optional(),
  sendConversionEvents: z.boolean().optional().default(true),
  createDriveFolder: z.boolean().optional().default(true),
  sendConfirmationEmail: z.boolean().optional().default(false),
});

export async function GET(request: NextRequest) {
  try {
    // Verify admin access
    await requireServerAdmin();

    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const limit = Math.min(
      100,
      Math.max(1, parseInt(searchParams.get("limit") || "20", 10)),
    );
    const status = searchParams.get("status");
    const search = searchParams.get("search");
    const sortBy = searchParams.get("sortBy") || "created_at";
    const sortOrder = searchParams.get("sortOrder") === "asc" ? "asc" : "desc";

    const offset = (page - 1) * limit;

    // Get admin client
    const supabase = await createServerAdminClient();

    try {
      let query = supabase.from("bookings").select(
        `
          *,
          payments (
            id,
            payment_id,
            status,
            amount,
            currency,
            provider,
            created_at
          )
        `,
        { count: "exact" },
      );

      const fromDate = searchParams.get("fromDate");

      // Apply filters
      if (status && status !== "all") {
        query = query.eq("status", status);
      }

      if (fromDate) {
        query = query.gte("booking_date", fromDate);
      }

      if (search) {
        query = query.or(
          `user_name.ilike.%${search}%,user_email.ilike.%${search}%,user_phone.ilike.%${search}%`,
        );
      }

      // Apply sorting
      query = query.order(sortBy, { ascending: sortOrder === "asc" });

      // Apply pagination
      query = query.range(offset, offset + limit - 1);

      const { data: bookings, error, count } = await query;

      if (error) {
        throw error;
      }

      return NextResponse.json({
        success: true,
        bookings: bookings || [],
        pagination: {
          page,
          limit,
          total: count || 0,
          totalPages: Math.ceil((count || 0) / limit),
        },
      });
    } catch (supabaseError) {
      const dbError = new DatabaseConnectionError();
      logError(handleSupabaseError(supabaseError), {
        endpoint: "admin/bookings",
        action: "fetch_bookings",
      });

      return NextResponse.json(
        {
          error: sanitizeErrorForProduction(dbError),
          details:
            process.env.NODE_ENV === "development"
              ? handleSupabaseError(supabaseError).message
              : undefined,
        },
        { status: 503 },
      );
    }
  } catch (error) {
    logError(error, {
      endpoint: "admin/bookings",
      action: "auth_or_unexpected",
    });

    return NextResponse.json(
      { error: sanitizeErrorForProduction(error) },
      { status: getAdminErrorStatus(error) },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireServerAdmin();

    const rawBody = await request.json();
    const parsed = manualBookingSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Invalid booking data",
          details: parsed.error.issues,
        },
        { status: 400 },
      );
    }

    const data = parsed.data;
    const supabase = await createServerAdminClient();

    // 1. Lookup WhatsApp attribution session by Ref Code (if provided)
    const normalizedRefCode = data.whatsappRefCode
      ? data.whatsappRefCode.trim().toUpperCase()
      : null;

    let waSession: {
      id: string;
      ref_code: string;
      package_id: string | null;
      landing_page: string | null;
      utm_source: string | null;
      utm_medium: string | null;
      utm_campaign: string | null;
      gclid: string | null;
      gbraid: string | null;
      wbraid: string | null;
      fbc: string | null;
      fbp: string | null;
      external_id: string | null;
      ga_client_id: string | null;
      ga_session_id: string | null;
      ip_address: string | null;
      user_agent: string | null;
      marketing_consent: boolean;
    } | null = null;

    if (normalizedRefCode) {
      const { data: sessionRow } = await supabase
        .from("whatsapp_sessions")
        .select("*")
        .ilike("ref_code", normalizedRefCode)
        .maybeSingle();

      if (sessionRow) {
        waSession = sessionRow;
      }
    }

    // 2. Determine customer country code from phone number
    let countryCode = "TR";
    try {
      const parsedPhone = parsePhoneNumber(data.customerPhone);
      if (parsedPhone?.country) {
        countryCode = parsedPhone.country;
      }
    } catch {
      // Keep default TR fallback
    }

    // 3. Resolve package display name for emails & GA4
    const { data: packageRow } = await supabase
      .from("packages")
      .select("title")
      .eq("slug", data.packageId)
      .maybeSingle();

    const titleMap = packageRow?.title as Record<string, string> | undefined;
    const packageName =
      titleMap?.[data.locale] ||
      titleMap?.en ||
      `${data.packageId.charAt(0).toUpperCase() + data.packageId.slice(1)} Package`;

    // 4. Optional Google Drive folder creation
    let driveFolderId: string | null = null;
    if (data.createDriveFolder) {
      try {
        const { createDriveFolder } = await import("@/lib/google-drive");
        const formattedDate = new Date(data.bookingDate)
          .toLocaleDateString("tr-TR")
          .replace(/\./g, "-");
        const folder = await createDriveFolder(
          `${data.customerName} - ${formattedDate}`,
          "1rKj5qIUzm8nTZ-hm7hspZaWupsKkiOCS",
        );
        if (folder?.id) {
          driveFolderId = folder.id;
        }
      } catch (driveErr) {
        console.error(
          "[Admin Manual Booking] Failed to create Drive folder:",
          driveErr,
        );
      }
    }

    // 5. Optional Auth / Customer upsert ONLY when email is provided
    const normalizedEmail = data.customerEmail.trim().toLowerCase();
    let authUserId: string | null = null;

    if (normalizedEmail) {
      const { data: existingCustomer } = await supabase
        .from("customers")
        .select("user_id")
        .ilike("email", normalizedEmail)
        .not("user_id", "is", null)
        .limit(1)
        .maybeSingle();

      if (existingCustomer?.user_id) {
        authUserId = existingCustomer.user_id;
      } else {
        const { data: existingBookingUser } = await supabase
          .from("bookings")
          .select("user_id")
          .ilike("user_email", normalizedEmail)
          .not("user_id", "is", null)
          .limit(1)
          .maybeSingle();

        if (existingBookingUser?.user_id) {
          authUserId = existingBookingUser.user_id;
        }
      }

      const customerUpsert: Record<string, unknown> = {
        email: normalizedEmail,
        name: data.customerName,
        phone: data.customerPhone,
      };
      if (authUserId) customerUpsert.user_id = authUserId;

      await supabase
        .from("customers")
        .upsert(customerUpsert, { onConflict: "email" });
    }

    // 6. Insert Booking
    const providerKey =
      data.channel === "whatsapp"
        ? "whatsapp_manual"
        : `${data.channel}_manual`;
    const referralSource = waSession?.utm_source
      ? `${data.channel}_${waSession.utm_source}`.slice(0, 64)
      : data.channel;

    const notePrefix = normalizedRefCode ? `[Ref: ${normalizedRefCode}] ` : "";
    const finalNotes = data.notes
      ? `${notePrefix}${data.notes}`.trim()
      : normalizedRefCode
        ? `Manual ${data.channel} booking (${normalizedRefCode})`
        : `Manual ${data.channel} booking`;

    const { data: booking, error: insertError } = await supabase
      .from("bookings")
      .insert({
        package_id: data.packageId,
        user_name: data.customerName,
        // Empty string keeps NOT NULL valid while google_ads_conversions_view treats '' as NULL (never hashes a fake address)
        user_email: normalizedEmail,
        user_phone: data.customerPhone,
        booking_date: data.bookingDate,
        booking_time: data.bookingTime,
        status: data.status,
        total_amount: data.totalAmount,
        notes: finalNotes,
        locale: data.locale,
        people_count: data.peopleCount,
        user_id: authUserId,
        drive_folder_id: driveFolderId,
        referral_source: referralSource,
        payment_provider: providerKey,
        payment_status:
          data.depositPaid >= data.totalAmount && data.totalAmount > 0
            ? "paid"
            : data.status === "completed"
              ? "paid"
              : "pending",
        gclid: waSession?.gclid || null,
        gbraid: waSession?.gbraid || null,
        wbraid: waSession?.wbraid || null,
        ip_address: waSession?.ip_address || null,
        country_code: countryCode,
      })
      .select()
      .single();

    if (insertError || !booking) {
      throw insertError || new Error("Booking insert returned empty row");
    }

    // 7. Insert Payment row (gives google_ads_conversions_view authoritative paid_at & persists attribution metadata)
    const nowTs = Date.now();
    const paymentStatus =
      data.status === "confirmed" || data.status === "completed"
        ? "success"
        : "pending";
    const paymentAmount =
      data.status === "completed" && data.depositPaid === 0
        ? data.totalAmount
        : data.depositPaid;

    const trackingMetadata = {
      manual: true,
      channel: data.channel,
      ...(normalizedRefCode ? { whatsapp_ref_code: normalizedRefCode } : {}),
      ...(waSession?.utm_source ? { utm_source: waSession.utm_source } : {}),
      ...(waSession?.utm_campaign
        ? { utm_campaign: waSession.utm_campaign }
        : {}),
      ...(waSession?.ga_client_id
        ? { ga_client_id: waSession.ga_client_id }
        : {}),
      ...(waSession?.ga_session_id
        ? { ga_session_id: waSession.ga_session_id }
        : {}),
      ...(waSession?.fbc ? { fbc: waSession.fbc } : {}),
      ...(waSession?.fbp ? { fbp: waSession.fbp } : {}),
      ...(waSession?.external_id ? { external_id: waSession.external_id } : {}),
    };

    await supabase.from("payments").insert({
      booking_id: booking.id,
      payment_id: `${providerKey}_${nowTs}`,
      conversation_id: waSession?.ref_code || `${providerKey}_${nowTs}`,
      status: paymentStatus,
      amount: paymentAmount,
      currency: "EUR",
      provider: providerKey,
      provider_response: trackingMetadata,
    });

    // 8. Mark WhatsApp session as converted
    if (waSession) {
      await supabase
        .from("whatsapp_sessions")
        .update({
          converted_booking_id: booking.id,
          converted_at: new Date().toISOString(),
        })
        .eq("id", waSession.id);
    }

    // 9. Optional confirmation email (only when email is provided and requested)
    if (data.sendConfirmationEmail && normalizedEmail) {
      try {
        const settings = await settingsService.getSettings();
        await sendBookingConfirmation(
          {
            customerName: data.customerName,
            customerEmail: normalizedEmail,
            customerPhone: data.customerPhone,
            packageName,
            bookingDate: data.bookingDate,
            bookingTime: data.bookingTime,
            totalAmount: data.totalAmount,
            bookingId: booking.id,
            peopleCount: data.peopleCount,
            depositAmount: data.depositPaid,
            remainingAmount: Math.max(0, data.totalAmount - data.depositPaid),
            locale: data.locale,
          },
          settings,
        );
      } catch (emailErr) {
        console.error(
          "[Admin Manual Booking] Failed to send confirmation email:",
          emailErr,
        );
      }
    }

    // 10. Server-side Conversions (Meta CAPI Purchase + Meta CRM + GA4 MP Purchase)
    //     Google Ads offline Purchase flows automatically via public.google_ads_conversions_view!
    let metaCapiSent = false;
    let ga4Sent = false;
    const isConvertedStatus =
      data.status === "confirmed" || data.status === "completed";

    if (
      data.sendConversionEvents &&
      isConvertedStatus &&
      data.totalAmount > 0
    ) {
      const nameParts = data.customerName.trim().split(/\s+/);
      const firstName = nameParts[0] || undefined;
      const lastName =
        nameParts.length > 1 ? nameParts.slice(1).join(" ") : undefined;

      try {
        const { trackFacebookPurchase, trackMetaCRMLeadEvent } = await import(
          "@/lib/facebook"
        );
        const purchaseResult = await trackFacebookPurchase(
          normalizedEmail,
          data.customerPhone,
          data.packageId,
          data.totalAmount,
          booking.id,
          booking.id,
          {
            actionSource:
              data.channel === "whatsapp" || data.channel === "instagram"
                ? "chat"
                : "system_generated",
            eventSourceUrl: waSession?.landing_page || undefined,
            fbc: waSession?.fbc || undefined,
            fbp: waSession?.fbp || undefined,
            externalId: waSession?.external_id || booking.id,
            clientIpAddress: waSession?.ip_address || undefined,
            clientUserAgent: waSession?.user_agent || undefined,
            firstName,
            lastName,
            country: countryCode,
            checkinDate: data.bookingDate,
          },
        );
        metaCapiSent = purchaseResult.success === true;

        await trackMetaCRMLeadEvent(
          normalizedEmail,
          data.customerPhone,
          booking.id,
          `crm_${booking.id}`,
          {
            fbc: waSession?.fbc || undefined,
            fbp: waSession?.fbp || undefined,
            externalId: waSession?.external_id || booking.id,
            clientIpAddress: waSession?.ip_address || undefined,
            clientUserAgent: waSession?.user_agent || undefined,
            firstName,
            lastName,
            country: countryCode,
          },
        );
      } catch (fbErr) {
        console.error("[Admin Manual Booking] Meta CAPI error:", fbErr);
      }

      try {
        const { trackGA4ServerPurchase } = await import("@/lib/ga4-server");
        await trackGA4ServerPurchase(
          booking.id,
          data.packageId,
          packageName,
          data.totalAmount,
          "EUR",
          waSession?.ga_client_id || undefined,
          waSession?.ga_session_id || undefined,
          waSession ? waSession.marketing_consent : true,
          authUserId,
        );
        ga4Sent = true;
      } catch (ga4Err) {
        console.error("[Admin Manual Booking] GA4 MP error:", ga4Err);
      }
    }

    if (data.status === "completed") {
      revalidatePublicBookingsStatsCache();
    }

    return NextResponse.json(
      {
        success: true,
        booking,
        attribution: {
          matchedRefCode: waSession?.ref_code || null,
          hasGoogleClickId: Boolean(
            waSession?.gclid || waSession?.gbraid || waSession?.wbraid,
          ),
          hasMetaSignals: Boolean(waSession?.fbc || waSession?.fbp),
          hasGaClientId: Boolean(waSession?.ga_client_id),
          metaCapiSent,
          ga4Sent,
          googleAdsViewEligible: isConvertedStatus && data.totalAmount > 0,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    logError(error, {
      endpoint: "admin/bookings",
      action: "create_manual_booking",
    });

    return NextResponse.json(
      { error: sanitizeErrorForProduction(error) },
      { status: getAdminErrorStatus(error) },
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    // Verify admin access
    await requireServerAdmin();

    const body = await request.json();
    const { bookingId, status, notes, booking_date, booking_time } = body;

    if (!bookingId) {
      throw new ValidationError("Booking ID is required");
    }

    if (!["pending", "confirmed", "cancelled", "completed"].includes(status)) {
      throw new ValidationError("Invalid status");
    }

    // Get admin client
    const supabase = await createServerAdminClient();

    try {
      // Fetch the current booking to see its previous status and data
      const { data: currentBooking, error: fetchError } = await supabase
        .from("bookings")
        .select(`
          *,
          payments (
            id,
            amount,
            provider_response
          )
        `)
        .eq("id", bookingId)
        .single();

      if (fetchError) {
        throw fetchError;
      }

      const paymentMeta =
        Array.isArray(currentBooking.payments) &&
        currentBooking.payments.length > 0 &&
        currentBooking.payments[0]?.provider_response &&
        typeof currentBooking.payments[0].provider_response === "object"
          ? (currentBooking.payments[0].provider_response as Record<
              string,
              string | undefined
            >)
          : {};

      const updateData: Record<string, unknown> = {
        status,
        updated_at: new Date().toISOString(),
      };

      if (notes !== undefined) {
        updateData.notes = notes;
      }

      if (booking_date !== undefined) {
        updateData.booking_date = booking_date;
      }

      if (booking_time !== undefined) {
        updateData.booking_time = booking_time;
      }

      const { data: booking, error } = await supabase
        .from("bookings")
        .update(updateData)
        .eq("id", bookingId)
        .select()
        .single();

      if (error) {
        throw error;
      }

      // If status is changed to cancelled from something else, send email
      if (status === "cancelled" && currentBooking.status !== "cancelled") {
        try {
          const settings = await settingsService.getSettings();
          await sendBookingCancellationEmail(currentBooking, settings);
        } catch (emailError) {
          console.error("Failed to send cancellation email:", emailError);
        }

        // Trash Google Drive folder if linked
        if (currentBooking.drive_folder_id) {
          try {
            const { trashDriveFolder } = await import("@/lib/google-drive");
            await trashDriveFolder(currentBooking.drive_folder_id);
          } catch (driveError) {
            console.error(
              "Failed to trash Google Drive folder for cancelled booking:",
              driveError,
            );
          }
        }

        // Track GA4 Server Refund ONLY if the booking was actually confirmed/completed and paid
        if (
          currentBooking.status === "confirmed" ||
          currentBooking.status === "completed"
        ) {
          try {
            const { trackGA4ServerRefund } = await import("@/lib/ga4-server");

            // Fetch package name for accurate GA4 tracking
            const { data: packageData } = await supabase
              .from("packages")
              .select("title")
              .eq("slug", currentBooking.package_id)
              .single();

            const localeKey = currentBooking.locale || "en";
            const packageName =
              packageData?.title?.[localeKey] ||
              packageData?.title?.en ||
              currentBooking.package_id;

            await trackGA4ServerRefund(
              bookingId,
              currentBooking.package_id,
              packageName,
              currentBooking.total_amount,
              "EUR",
              paymentMeta.ga_client_id || null,
              currentBooking.user_id || null,
            );
          } catch (ga4Error) {
            console.error("Failed to track GA4 refund event:", ga4Error);
          }
        }
      }

      // If date or time is changed, send rescheduled email
      const isRescheduled =
        (booking_date && booking_date !== currentBooking.booking_date) ||
        (booking_time && booking_time !== currentBooking.booking_time);

      if (isRescheduled) {
        try {
          const settings = await settingsService.getSettings();
          await sendBookingRescheduledEmail(booking, settings);
        } catch (emailError) {
          console.error("Failed to send rescheduled email:", emailError);
        }
      }

      // If status is changed to completed, update the cash payment amount to total_amount
      if (status === "completed" && currentBooking.status !== "completed") {
        try {
          // Check if there is an existing cash payment
          const { data: payments } = await supabase
            .from("payments")
            .select("*")
            .eq("booking_id", bookingId)
            .eq("provider", "cash");

          if (payments && payments.length > 0) {
            // Update existing cash payment
            await supabase
              .from("payments")
              .update({
                amount: currentBooking.total_amount,
                status: "success",
              })
              .eq("id", payments[0].id);
          } else {
            // Create a new cash payment record
            await supabase.from("payments").insert({
              booking_id: bookingId,
              payment_id: `cash_${Date.now()}`,
              conversation_id: `cash_${Date.now()}`,
              status: "success",
              amount: currentBooking.total_amount,
              currency: "EUR",
              provider: "cash",
              provider_response: { method: "cash", auto_completed: true },
            });
          }
        } catch (paymentError) {
          console.error(
            "Failed to process payment on completion:",
            paymentError,
          );
        }

        // Send a neutral verified review invitation email once when a completed booking has an email
        if (
          currentBooking.user_email?.includes("@") &&
          !currentBooking.review_invite_sent_at
        ) {
          try {
            const [settings, { data: packageData }] = await Promise.all([
              settingsService.getSettings(),
              supabase
                .from("packages")
                .select("title")
                .eq("slug", currentBooking.package_id)
                .maybeSingle(),
            ]);
            const localeKey = currentBooking.locale || "en";
            const packageTitle =
              packageData?.title?.[localeKey] ||
              packageData?.title?.en ||
              currentBooking.package_id.replace(/-/g, " ");

            await sendPackageReviewInviteEmail({
              booking: currentBooking,
              packageTitle,
              settings,
            });

            await supabase
              .from("bookings")
              .update({ review_invite_sent_at: new Date().toISOString() })
              .eq("id", bookingId);
          } catch (reviewInviteError) {
            console.error(
              "Failed to send automatic package review invite:",
              reviewInviteError,
            );
          }
        }
      }

      // Track Meta CRM Status Change (Qualified Lead or Converted Lead)
      if (
        (status === "confirmed" || status === "completed") &&
        currentBooking.status !== status
      ) {
        try {
          const { trackMetaCRMStatusEvent } = await import("@/lib/facebook");
          const nameParts = (currentBooking.user_name || "")
            .trim()
            .split(/\s+/);
          const firstName = nameParts[0] || undefined;
          const lastName =
            nameParts.length > 1 ? nameParts.slice(1).join(" ") : undefined;

          await trackMetaCRMStatusEvent(
            currentBooking.user_email,
            currentBooking.user_phone,
            bookingId,
            status as "confirmed" | "completed",
            {
              firstName,
              lastName,
              country: currentBooking.country_code || undefined,
              clientIpAddress: currentBooking.ip_address || undefined,
              fbc: paymentMeta.fbc || undefined,
              fbp: paymentMeta.fbp || undefined,
              externalId: paymentMeta.external_id || bookingId,
              amount: Number(currentBooking.total_amount) || undefined,
              packageId: currentBooking.package_id || undefined,
            },
          );
        } catch (crmError) {
          console.error("Failed to track Meta CRM status event:", crmError);
        }
      }

      if (status === "completed" || currentBooking.status === "completed") {
        revalidatePublicBookingsStatsCache();
      }

      return NextResponse.json({
        success: true,
        booking,
      });
    } catch (supabaseError) {
      const dbError = new DatabaseConnectionError();
      logError(handleSupabaseError(supabaseError), {
        endpoint: "admin/bookings",
        action: "update_booking",
        bookingId,
      });

      return NextResponse.json(
        {
          error: sanitizeErrorForProduction(dbError),
          details:
            process.env.NODE_ENV === "development"
              ? handleSupabaseError(supabaseError).message
              : undefined,
        },
        { status: 503 },
      );
    }
  } catch (error) {
    logError(error, {
      endpoint: "admin/bookings",
      action: "auth_or_unexpected",
    });

    return NextResponse.json(
      { error: sanitizeErrorForProduction(error) },
      { status: getAdminErrorStatus(error) },
    );
  }
}
