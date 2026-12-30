import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminErrorStatus, requireServerAdmin } from "@/lib/auth-server";
import { hasMarketingConsent } from "@/lib/consent-server";
import {
  logError,
  sanitizeErrorForProduction,
  ValidationError,
} from "@/lib/errors";
import {
  type FacebookConversionEvent,
  hashCustomerData,
  hashPhoneNumber,
  sendToFacebookConversionsAPI,
} from "@/lib/facebook";
import {
  checkRateLimit,
  createRateLimitError,
  getClientIP,
} from "@/lib/rate-limit";

// Validation schema for Facebook conversion events
const facebookConversionSchema = z.object({
  event_name: z.enum([
    "Lead",
    "Purchase",
    "ViewContent",
    "InitiateCheckout",
    "AddPaymentInfo",
    "Contact",
    "Schedule",
    "PageView",
    "AddToCart",
    "Search",
  ]),
  event_id: z.string().optional(), // For deduplication with Pixel
  customer_email: z
    .string()
    .email({ message: "Invalid email format" })
    .or(z.literal(""))
    .optional()
    .transform((e) => (e === "" ? undefined : e)),
  customer_phone: z.string().optional(),
  first_name: z.string().optional(),
  last_name: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  zip: z.string().optional(),
  country: z.string().optional(),
  dob: z.string().optional(),
  gender: z.string().optional(),
  package_id: z.string().min(1).default("general"),
  amount: z.number().optional(),
  transaction_id: z.string().optional(),
  lead_id: z.number().optional(),
  event_source_url: z.string().optional(),
  external_id: z.string().optional(),
  fbc: z.string().optional(),
  fbp: z.string().optional(),
  custom_data: z.record(z.string(), z.unknown()).optional(),
});

export async function POST(request: NextRequest) {
  const startTime = Date.now();

  try {
    // Get client IP for rate limiting
    const ip = getClientIP(request);

    // Apply rate limiting — high enough for multi-page navigation (PageView + ViewContent + Lead)
    const rateLimitResult = await checkRateLimit(ip, {
      windowMs: 60 * 1000, // 1 minute
      maxRequests: 60, // Max 60 requests per minute per IP
    });

    if (!rateLimitResult.success) {
      logError(new Error("Rate limit exceeded"), {
        ip,
        endpoint: "facebook-conversions",
      });
      return createRateLimitError(rateLimitResult.resetTime);
    }

    // Meta CAPI receives personal data: only forward with explicit consent
    if (!hasMarketingConsent(request)) {
      return NextResponse.json({ success: true, skipped: "no_consent" });
    }

    // Parse request body
    const body = await request.json();

    // Validate the request
    const validationResult = facebookConversionSchema.safeParse(body);
    if (!validationResult.success) {
      const validationError = new ValidationError(
        "Invalid Facebook conversion data",
      );
      console.error(
        "Facebook API Validation Error:",
        JSON.stringify(validationResult.error.issues, null, 2),
      );
      logError(validationError, {
        ip,
        endpoint: "facebook-conversions",
        validationIssues: validationResult.error.issues,
      });

      return NextResponse.json(
        {
          error: sanitizeErrorForProduction(validationError),
          details:
            process.env.NODE_ENV === "development"
              ? validationResult.error.issues
              : undefined,
        },
        { status: 400 },
      );
    }

    const {
      event_name,
      event_id,
      customer_email,
      customer_phone,
      first_name,
      last_name,
      city,
      state,
      zip,
      country,
      dob,
      gender,
      package_id,
      amount,
      transaction_id,
      lead_id,
      event_source_url,
      external_id,
      fbc: bodyFbc,
      fbp: bodyFbp,
      custom_data = {},
    } = validationResult.data;

    // Extract Meta matching parameters directly from cookies
    const rawFbc = bodyFbc || request.cookies.get("_fbc")?.value;
    const rawFbp = bodyFbp || request.cookies.get("_fbp")?.value;

    // Validate Meta cookie formats to prevent 'modified fbclid' errors
    const fbc =
      rawFbc &&
      /^fb\.[0-9]\.[0-9]{13,}\.[a-zA-Z0-9_=-]+(\.[a-zA-Z0-9_=-]+)?$/.test(
        rawFbc,
      )
        ? rawFbc
        : undefined;
    const fbp =
      rawFbp &&
      /^fb\.[0-9]\.[0-9]{13,}\.[0-9]+(\.[a-zA-Z0-9_=-]+)?$/.test(rawFbp)
        ? rawFbp
        : undefined;

    const clientIpAddress = ip;

    // Prepare user data with hashed customer information
    const user_data: FacebookConversionEvent["user_data"] = {
      client_ip_address: clientIpAddress,
      client_user_agent: request.headers.get("user-agent") || undefined,
      fbc,
      fbp,
    };

    if (external_id) {
      const h = await hashCustomerData(external_id);
      if (h) user_data.external_id = [h];
    }

    if (customer_email) {
      const h = await hashCustomerData(customer_email);
      if (h) user_data.em = [h];
    }

    if (customer_phone) {
      const h = await hashPhoneNumber(customer_phone);
      if (h) user_data.ph = [h];
    }

    if (first_name) {
      const h = await hashCustomerData(first_name);
      if (h) user_data.fn = [h];
    }

    if (last_name) {
      const h = await hashCustomerData(last_name);
      if (h) user_data.ln = [h];
    }

    if (city) {
      const h = await hashCustomerData(city);
      if (h) user_data.ct = [h];
    }

    if (state) {
      const h = await hashCustomerData(state);
      if (h) user_data.st = [h];
    }

    if (zip) {
      const h = await hashCustomerData(zip);
      if (h) user_data.zp = [h];
    }

    if (country) {
      const h = await hashCustomerData(country);
      if (h) user_data.country = [h];
    }

    if (dob) {
      const h = await hashCustomerData(dob);
      if (h) user_data.db = [h];
    }

    if (gender) {
      const h = await hashCustomerData(gender);
      if (h) user_data.ge = [h];
    }

    // Only attach lead_id if an actual Meta Lead Ads (Instant Forms) ID was provided
    if (event_name === "Lead" && lead_id) {
      user_data.lead_id = lead_id;
    }

    const customDataPayload: Record<string, unknown> = {
      ...custom_data,
    };

    if (
      event_name !== "PageView" &&
      package_id &&
      package_id !== "general" &&
      package_id !== "newsletter"
    ) {
      customDataPayload.content_ids = [package_id];
      customDataPayload.content_type =
        customDataPayload.content_type || "product";
    }

    if (amount !== undefined && amount > 0) {
      customDataPayload.value = Number(amount.toFixed(2));
      customDataPayload.currency = customDataPayload.currency || "EUR";
    } else {
      delete customDataPayload.value;
      delete customDataPayload.currency;
    }

    // Add transaction_id for Purchase events
    if (event_name === "Purchase" && transaction_id) {
      customDataPayload.transaction_id = transaction_id;
    }

    const resolvedSourceUrl =
      event_source_url ||
      request.headers.get("referer") ||
      "https://istanbulportrait.com";

    // Prepare the conversion event
    const conversionEvent: FacebookConversionEvent = {
      event_name,
      event_time: Math.floor(Date.now() / 1000),
      event_id: event_id, // Top-level field — Meta uses this for Pixel deduplication
      action_source: "website",
      event_source_url: resolvedSourceUrl, // Required by Meta for action_source: "website"
      user_data,
      ...(Object.keys(customDataPayload).length > 0
        ? { custom_data: customDataPayload }
        : {}),
    };

    // Send to Facebook Conversions API
    const success = await sendToFacebookConversionsAPI([conversionEvent]);

    if (success !== true) {
      const apiError = new Error("Facebook Conversions API request failed");
      logError(apiError, {
        ip,
        endpoint: "facebook-conversions",
        event_name,
        package_id,
      });

      return NextResponse.json(
        {
          success: false,
          error: "Failed to send conversion event",
          details:
            process.env.NODE_ENV === "development"
              ? "Check server logs for Facebook API response"
              : undefined,
        },
        { status: 500 },
      );
    }

    // Success response
    const processingTime = Date.now() - startTime;

    const response = NextResponse.json({
      success: true,
      event_name,
      lead_id: user_data.lead_id,
      processing_time_ms: processingTime,
    });

    return response;
  } catch (error) {
    const processingTime = Date.now() - startTime;

    logError(error instanceof Error ? error : new Error("Unknown error"), {
      endpoint: "facebook-conversions",
      processing_time_ms: processingTime,
    });

    return NextResponse.json(
      {
        success: false,
        error: sanitizeErrorForProduction(
          error instanceof Error ? error : new Error("Internal server error"),
        ),
      },
      { status: 500 },
    );
  }
}

// Health check endpoint for Facebook Conversions API (Admin only)
export async function GET() {
  try {
    await requireServerAdmin();

    const { settingsService } = await import("@/lib/settings-service");
    const settings = await settingsService.getSettings();

    const configured = Boolean(
      settings.facebook_access_token &&
        settings.facebook_dataset_id &&
        settings.facebook_pixel_id,
    );

    if (!configured) {
      return NextResponse.json(
        {
          status: "error",
          message: "Facebook Conversions API not properly configured",
        },
        { status: 500 },
      );
    }

    return NextResponse.json({
      status: "healthy",
      message: "Facebook Conversions API endpoint is ready",
      dataset_configured: Boolean(settings.facebook_dataset_id),
      access_token_configured: Boolean(settings.facebook_access_token),
    });
  } catch (error) {
    const status = getAdminErrorStatus(error);
    return NextResponse.json(
      {
        status: "error",
        message:
          status === 401
            ? "Authentication required"
            : status === 403
              ? "Admin access required"
              : "Health check failed",
      },
      { status },
    );
  }
}
