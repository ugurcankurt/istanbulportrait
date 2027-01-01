import { Resend } from "resend";
import { signBookingToken, signReviewToken } from "./booking-token";
import {
  ABANDONED_TRANSLATIONS,
  CANCELLATION_TRANSLATIONS,
  EMAIL_TRANSLATIONS,
  FINAL_EDITS_READY_TRANSLATIONS,
  NEWSLETTER_TRANSLATIONS,
  RAW_PHOTOS_READY_TRANSLATIONS,
  RESCHEDULE_TRANSLATIONS,
} from "./email-translations";
import { getLocalizedPaths } from "./localized-url";
import { toStorageProxyPath } from "./seo-utils";
import type { SiteSettings } from "./settings-service";

export const getEmailColors = (settings: SiteSettings) => {
  const isDark = settings.color_mode === "dark";
  const themeColor = settings.theme_color || "bronze";

  // Map shadcn theme presets to realistic primary HEX colors
  const primaryColors: Record<string, string> = {
    bronze: "#b45309",
    zinc: "#18181b",
    slate: "#0f172a",
    stone: "#1c1917",
    gray: "#111827",
    neutral: "#171717",
    red: "#dc2626",
    rose: "#e11d48",
    orange: "#f97316",
    green: "#16a34a",
    blue: "#2563eb",
    yellow: "#eab308",
    violet: "#7c3aed",
    christmas: isDark ? "#237a52" : "#8b152a",
  };

  const primaryHex = primaryColors[themeColor] || "#b45309";

  return {
    primary: primaryHex,
    background: isDark ? "#09090b" : "#f8fafc",
    card: isDark ? "#121214" : "#ffffff",
    text: isDark ? "#f8fafc" : "#1a1a2e",
    textMuted: isDark ? "#a1a1aa" : "#64748b",
    border: isDark ? "#27272a" : "#e2e8f0",
    warning: "#f59e0b",
  };
};

const resolveLocaleValue = (
  dict?: Record<string, string>,
  locale: string = "en",
  fallback: string = "",
) => {
  if (!dict) return fallback;
  return dict[locale] || dict.en || Object.values(dict)[0] || fallback;
};

/**
 * Returns the normalized canonical origin (without trailing slash) for email links and assets.
 */
export const getEmailBaseUrl = (settings: SiteSettings): string => {
  const raw =
    settings.app_base_url ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "https://istanbulportrait.com";
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  return `https://${trimmed}`;
};

/**
 * Resolves dynamic logo/asset URLs from SiteSettings into absolute first-party URLs
 * hosted on the sending domain (e.g. `https://istanbulportrait.com/storage/...`)
 * so email clients can load them and Resend domain alignment passes.
 */
export const resolveEmailAssetUrl = (
  url: string | null | undefined,
  baseUrl: string,
): string => {
  if (!url) return "";
  const proxied = toStorageProxyPath(url.trim());
  if (proxied.startsWith("http://") || proxied.startsWith("https://")) {
    return proxied;
  }
  const normalizedPath = proxied.startsWith("/") ? proxied : `/${proxied}`;
  return `${baseUrl}${normalizedPath}`;
};

export const renderEmailLayout = (
  content: string,
  title: string,
  locale: string = "en",
  settings: SiteSettings,
) => {
  const isRTL = false;
  const colors = getEmailColors(settings);
  const siteName = settings.site_name || "Website";
  const orgName = settings.organization_name || siteName;
  const address = resolveLocaleValue(settings.address, locale, "");
  const isDark = settings.color_mode === "dark";
  const isChristmas = settings.theme_color === "christmas";
  const headerBannerStyle = isChristmas
    ? "background: linear-gradient(135deg, #641220 0%, #8b152a 58%, #133a2a 100%); border-bottom: 2px solid #d4af37; border-radius: 16px 16px 0 0; overflow: hidden; max-width: 100%;"
    : `background: ${colors.primary}; border-radius: 16px 16px 0 0; overflow: hidden; max-width: 100%;`;

  // Resolve dynamic SiteSettings logos (whether raw Supabase URLs or `/storage/...` proxy paths)
  // to absolute URLs on our own sending domain.
  const appBaseUrl = getEmailBaseUrl(settings);

  // Header banner sits on primary background: prefer dark-mode (light-ink) logo, fall back to logo_url
  const headerLogo = resolveEmailAssetUrl(
    settings.logo_dark_url || settings.logo_url,
    appBaseUrl,
  );

  // Footer sits on email background: dark mode uses logo_dark_url, light mode uses logo_url
  const footerLogo = resolveEmailAssetUrl(
    (isDark ? settings.logo_dark_url : settings.logo_url) ||
      settings.logo_url ||
      settings.logo_dark_url,
    appBaseUrl,
  );

  const socials = [];
  if (settings.instagram_url) {
    socials.push(
      `<a href="${settings.instagram_url}" style="color: ${colors.primary}; text-decoration: none; margin: 0 10px;">Instagram</a>`,
    );
  }
  if (settings.facebook_url) {
    socials.push(
      `<a href="${settings.facebook_url}" style="color: ${colors.primary}; text-decoration: none; margin: 0 10px;">Facebook</a>`,
    );
  }
  if (settings.youtube_url) {
    socials.push(
      `<a href="${settings.youtube_url}" style="color: ${colors.primary}; text-decoration: none; margin: 0 10px;">YouTube</a>`,
    );
  }
  if (settings.tiktok_url) {
    socials.push(
      `<a href="${settings.tiktok_url}" style="color: ${colors.primary}; text-decoration: none; margin: 0 10px;">TikTok</a>`,
    );
  }

  return `
    <!DOCTYPE html>
    <html lang="${locale}" dir="${isRTL ? "rtl" : "ltr"}">
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${title}</title>
    </head>
    <body style="margin: 0; padding: 0; font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: ${colors.background}; color: ${colors.text};">
      <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: ${colors.background}; padding: 20px 0;">
        <tr>
          <td align="center">
            <!-- Header Banner -->
            <table width="600" border="0" cellspacing="0" cellpadding="0" style="${headerBannerStyle}">
              <tr>
                <td align="center" style="padding: 40px 20px; text-align: center;">
                  ${
                    headerLogo
                      ? `<img src="${headerLogo}" alt="${siteName} Logo" width="180" style="display: block; margin: 0 auto; max-width: 100%;">`
                      : `<span style="color: #ffffff; font-size: 24px; font-weight: bold; letter-spacing: -0.02em;">${siteName}</span>`
                  }
                </td>
              </tr>
            </table>

            <!-- Main Content Card -->
            <table width="600" border="0" cellspacing="0" cellpadding="0" style="background-color: ${colors.card}; border: 1px solid ${colors.border}; border-top: none; border-radius: 0 0 16px 16px; overflow: hidden; max-width: 100%;">
              <tr>
                <td style="padding: 40px 30px; ${isRTL ? "text-align: right; direction: rtl;" : "text-align: left;"}">
                  ${content}
                </td>
              </tr>
            </table>

            <!-- Footer -->
            <table width="600" border="0" cellspacing="0" cellpadding="0" style="margin-top: 20px; max-width: 100%;">
              <tr>
                <td align="center" style="padding: 30px; text-align: center; color: ${colors.textMuted}; font-size: 14px;">
                  ${
                    footerLogo
                      ? `<img src="${footerLogo}" alt="${siteName} Footer" width="120" style="display: block; margin: 0 auto 15px; opacity: 0.8;">`
                      : ""
                  }
                  ${address ? `<p style="margin: 0 0 15px;">${address}</p>` : ""}
                  
                  ${
                    socials.length > 0
                      ? `<p style="margin: 0 0 20px;">${socials.join("")}</p>`
                      : ""
                  }
                  
                  <hr style="border: none; border-top: 1px solid ${colors.border}; margin: 20px 0;">
                  <p style="font-size: 12px; margin: 0;">© ${new Date().getFullYear()} ${orgName}. All rights reserved.</p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `;
};

export interface BookingConfirmationData {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  packageName: string;
  bookingDate: string;
  bookingTime: string;
  totalAmount: number;
  originalAmount?: number;
  discountAmount?: number;
  depositAmount?: number;
  remainingAmount?: number;
  promoCode?: string;
  bookingId: string;
  peopleCount?: number;
  locale?: string;
  notes?: string;
  packageId?: string;
  /** Selected addon details to display in email */
  addonDetails?: Array<{
    id: string;
    name: string;
    price: number;
    quantity: number;
  }>;
}

export const sendBookingConfirmation = async (
  data: BookingConfirmationData,
  settings: SiteSettings,
) => {
  try {
    const apiKey =
      settings.resend_api_key ||
      process.env.RESEND_API_KEY ||
      "demo-resend-key";
    if (!apiKey || apiKey === "demo-resend-key") return;
    const resend = new Resend(apiKey);
    const colors = getEmailColors(settings);

    const locale =
      data.locale && EMAIL_TRANSLATIONS[data.locale] ? data.locale : "en";
    const t = EMAIL_TRANSLATIONS[locale];

    // Background color of the internal content area if dark mode
    const detailsBg = settings.color_mode === "dark" ? "#1e1e24" : "#fafafa";

    const content = `
      <h2 style="color: ${colors.text}; margin-top: 0; font-size: 24px;">${t.greeting.replace(
        "{name}",
        data.customerName,
      )}</h2>
      <p style="font-size: 16px; line-height: 1.6; color: ${colors.textMuted};">${t.thankYou}</p>

      <div style="border: 1px solid ${colors.border}; padding: 25px; border-radius: 12px; margin: 30px 0; background-color: ${detailsBg};">
        <h3 style="color: ${colors.primary}; margin-top: 0; font-size: 18px; text-transform: uppercase;">${t.detailsTitle}</h3>
        <table width="100%" border="0" cellspacing="0" cellpadding="0">
          <tr>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; color: ${colors.textMuted};"><strong>${t.bookingId}:</strong></td>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; text-align: right; color: ${colors.text};">${data.bookingId}</td>
          </tr>
          <tr>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; color: ${colors.textMuted};"><strong>${t.package}:</strong></td>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; text-align: right; color: ${colors.text};">${data.packageName}</td>
          </tr>
          ${
            data.peopleCount && data.peopleCount > 1
              ? `
          <tr>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; color: ${colors.textMuted};"><strong>${t.peopleCount}:</strong></td>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; text-align: right; color: ${colors.text};">${data.peopleCount}</td>
          </tr>`
              : ""
          }
          <tr>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; color: ${colors.textMuted};"><strong>${t.date}:</strong></td>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; text-align: right; color: ${colors.text};">${data.bookingDate}</td>
          </tr>
          <tr>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; color: ${colors.textMuted};"><strong>${t.time}:</strong></td>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; text-align: right; color: ${colors.text};">${data.bookingTime}</td>
          </tr>
          ${
            data.addonDetails && data.addonDetails.length > 0
              ? data.addonDetails
                  .map(
                    (addon) => `
          <tr>
            <td style="padding: 8px 0 8px 12px; border-bottom: 1px solid ${colors.border}; color: ${colors.textMuted}; font-size: 13px;">+ ${addon.name}${addon.quantity > 1 ? ` (x${addon.quantity})` : ""}</td>
            <td style="padding: 8px 0; border-bottom: 1px solid ${colors.border}; text-align: right; color: ${colors.textMuted}; font-size: 13px;">+€${(addon.price * addon.quantity).toFixed(2)}</td>
          </tr>`,
                  )
                  .join("")
              : ""
          }
          ${
            data.discountAmount && data.discountAmount > 0
              ? `
          <tr>
            <td style="padding: 10px 0; border-bottom: 1px dotted ${colors.border}; color: ${colors.textMuted};"><strong>${t.originalPrice}:</strong></td>
            <td style="padding: 10px 0; border-bottom: 1px dotted ${colors.border}; text-align: right; color: ${colors.textMuted}; text-decoration: line-through;">€${data.originalAmount}</td>
          </tr>
          <tr>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; color: #16a34a;"><strong>${t.discount}:</strong></td>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; text-align: right; color: #16a34a;">-€${data.discountAmount}</td>
          </tr>`
              : ""
          }
          <tr>
            <td style="padding: 15px 0 10px 0; font-size: 16px; color: ${colors.text}; border-bottom: 1px dashed ${colors.border};"><strong>${t.total}:</strong></td>
            <td style="padding: 15px 0 10px 0; text-align: right; font-weight: bold; color: ${colors.text}; font-size: 16px; border-bottom: 1px dashed ${colors.border};">
              €${data.totalAmount}
            </td>
          </tr>
          ${
            data.depositAmount !== undefined
              ? `
          <tr>
            <td style="padding: 10px 0; border-bottom: 1px dotted ${colors.border}; color: ${colors.textMuted};"><strong>${t.depositPaid}:</strong></td>
            <td style="padding: 10px 0; border-bottom: 1px dotted ${colors.border}; text-align: right; color: ${colors.text};">€${data.depositAmount}</td>
          </tr>`
              : ""
          }
          ${
            data.remainingAmount !== undefined
              ? `
          <tr>
            <td style="padding: 15px 0 0 0; font-size: 18px; color: ${colors.text};"><strong>${t.remainingCash}:</strong></td>
            <td style="padding: 15px 0 0 0; text-align: right; font-weight: bold; color: ${colors.primary}; font-size: 20px;">
              €${data.remainingAmount}
            </td>
          </tr>`
              : ""
          }
        </table>
      </div>

      <div style="background: ${colors.background}; padding: 25px; border-radius: 12px; margin: 30px 0; border-left: 4px solid ${colors.primary};">
        <h4 style="color: ${colors.primary}; margin-top: 0; font-size: 16px;">${t.whatsNext}</h4>
        <p style="margin: 0; color: ${colors.textMuted}; line-height: 1.5;">${t.whatsNextDesc}</p>
      </div>

      <div style="text-align: center; margin-top: 40px;">
        <p style="color: ${colors.textMuted}; font-size: 14px;">
          ${t.questions} <a href="mailto:${settings.contact_email}" style="color: ${colors.primary}; text-decoration: none; font-weight: bold;">${settings.contact_email}</a>
        </p>
      </div>
    `;

    await resend.emails.send({
      from: `${settings.site_name || "Photographer"} <${settings.contact_email}>`,
      to: [data.customerEmail],
      subject: `${t.subject} - ${data.packageName}`,
      html: renderEmailLayout(content, t.title, locale, settings),
    });
  } catch (error) {
    console.error("Error sending confirmation email:", error);
  }
};

export const sendAdminBookingNotification = async (
  data: BookingConfirmationData,
  settings: SiteSettings,
) => {
  try {
    const apiKey =
      settings.resend_api_key ||
      process.env.RESEND_API_KEY ||
      "demo-resend-key";
    if (!apiKey || apiKey === "demo-resend-key") return;

    if (!settings.contact_email) return;
    const resend = new Resend(apiKey);
    const colors = getEmailColors(settings);

    const detailsBg = settings.color_mode === "dark" ? "#1e1e24" : "#fafafa";

    const content = `
      <h2 style="color: ${colors.text}; margin-top: 0; font-size: 24px;">New Booking Received! 📸</h2>
      <p style="font-size: 16px; line-height: 1.6; color: ${colors.textMuted};">You have just received an automatic booking from the website.</p>

      <div style="border: 1px solid ${colors.border}; padding: 25px; border-radius: 12px; margin: 30px 0; background-color: ${detailsBg};">
        <h3 style="color: ${colors.primary}; margin-top: 0; font-size: 18px; text-transform: uppercase;">Customer & Booking Details</h3>
        <table width="100%" border="0" cellspacing="0" cellpadding="0">
          <tr>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; color: ${colors.textMuted};"><strong>Booking ID:</strong></td>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; text-align: right; color: ${colors.text};">${data.bookingId}</td>
          </tr>
          <tr>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; color: ${colors.textMuted};"><strong>Name:</strong></td>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; text-align: right; color: ${colors.text};">${data.customerName}</td>
          </tr>
          <tr>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; color: ${colors.textMuted};"><strong>Email:</strong></td>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; text-align: right; color: ${colors.text};">${data.customerEmail}</td>
          </tr>
          <tr>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; color: ${colors.textMuted};"><strong>Phone:</strong></td>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; text-align: right; color: ${colors.text};">${data.customerPhone}</td>
          </tr>
          <tr>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; color: ${colors.textMuted};"><strong>Package:</strong></td>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; text-align: right; color: ${colors.text};">${data.packageName}</td>
          </tr>
          ${
            data.peopleCount
              ? `
          <tr>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; color: ${colors.textMuted};"><strong>People Count:</strong></td>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; text-align: right; color: ${colors.text};">${data.peopleCount}</td>
          </tr>`
              : ""
          }
          <tr>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; color: ${colors.textMuted};"><strong>Date:</strong></td>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; text-align: right; font-weight: bold; color: ${colors.warning};">${data.bookingDate}</td>
          </tr>
          <tr>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; color: ${colors.textMuted};"><strong>Time:</strong></td>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; text-align: right; font-weight: bold; color: ${colors.warning};">${data.bookingTime}</td>
          </tr>
          ${
            data.addonDetails && data.addonDetails.length > 0
              ? `<tr><td colspan="2" style="padding: 8px 0 4px 0; color: ${colors.textMuted}; font-size: 12px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.5px;">Extra Services</td></tr>` +
                data.addonDetails
                  .map(
                    (addon) => `
          <tr>
            <td style="padding: 6px 0 6px 12px; border-bottom: 1px solid ${colors.border}; color: ${colors.textMuted}; font-size: 13px;">+ ${addon.name}${addon.quantity > 1 ? ` (x${addon.quantity})` : ""}</td>
            <td style="padding: 6px 0; border-bottom: 1px solid ${colors.border}; text-align: right; color: ${colors.textMuted}; font-size: 13px;">+€${(addon.price * addon.quantity).toFixed(2)}</td>
          </tr>`,
                  )
                  .join("")
              : ""
          }
          ${
            data.notes
              ? `
          <tr>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; color: ${colors.textMuted};"><strong>Notes:</strong></td>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; text-align: right; font-style: italic; color: ${colors.text};">${data.notes}</td>
          </tr>`
              : ""
          }
          ${
            data.promoCode
              ? `
          <tr>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; color: ${colors.textMuted};"><strong>Promo Code:</strong></td>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; text-align: right; font-weight: bold; color: ${colors.primary};">${data.promoCode}</td>
          </tr>`
              : ""
          }
          ${
            data.discountAmount && data.discountAmount > 0
              ? `
          <tr>
            <td style="padding: 10px 0; border-bottom: 1px dotted ${colors.border}; color: ${colors.textMuted};"><strong>Original Price:</strong></td>
            <td style="padding: 10px 0; border-bottom: 1px dotted ${colors.border}; text-align: right; color: ${colors.textMuted}; text-decoration: line-through;">€${data.originalAmount}</td>
          </tr>
          <tr>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; color: #16a34a;"><strong>Discount / Promo:</strong></td>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; text-align: right; color: #16a34a;">-€${data.discountAmount}</td>
          </tr>`
              : ""
          }
          <tr>
            <td style="padding: 15px 0 10px 0; font-size: 16px; color: ${colors.text}; border-bottom: 1px dashed ${colors.border};"><strong>Total Selected Price:</strong></td>
            <td style="padding: 15px 0 10px 0; text-align: right; font-weight: bold; color: ${colors.text}; font-size: 16px; border-bottom: 1px dashed ${colors.border};">
              €${data.totalAmount}
            </td>
          </tr>
          ${
            data.depositAmount !== undefined
              ? `
          <tr>
            <td style="padding: 10px 0; border-bottom: 1px dotted ${colors.border}; color: ${colors.textMuted};"><strong>Deposit Paid:</strong></td>
            <td style="padding: 10px 0; border-bottom: 1px dotted ${colors.border}; text-align: right; color: ${colors.text};">€${data.depositAmount}</td>
          </tr>`
              : ""
          }
          ${
            data.remainingAmount !== undefined
              ? `
          <tr>
            <td style="padding: 15px 0 0 0; font-size: 18px; color: ${colors.text};"><strong>Remaining (Cash):</strong></td>
            <td style="padding: 15px 0 0 0; text-align: right; font-weight: bold; color: ${colors.primary}; font-size: 20px;">
              €${data.remainingAmount}
            </td>
          </tr>`
              : ""
          }
        </table>
      </div>
      
      <p style="color: ${colors.textMuted}; font-size: 14px; text-align: center;">You can review this inside your Admin Panel bookings tab.</p>
    `;

    await resend.emails.send({
      from: `System <${settings.contact_email}>`,
      to: [settings.admin_email || "info@istanbulportrait.com"],
      subject: `🎉 NEW BOOKING: ${data.packageName} - ${data.bookingDate}`,
      html: renderEmailLayout(
        content,
        "New Booking Notification",
        "en",
        settings,
      ),
    });
  } catch (error) {
    console.error("Error sending admin notification email:", error);
  }
};

export const sendAbandonedBookingEmail = async (
  data: BookingConfirmationData,
  settings: SiteSettings,
) => {
  try {
    const apiKey =
      settings.resend_api_key ||
      process.env.RESEND_API_KEY ||
      "demo-resend-key";

    console.log("Abandoned Email Execution Check:", {
      hasApiKey: !!apiKey && apiKey !== "demo-resend-key",
      contactEmail: settings.contact_email,
    });

    if (!apiKey || apiKey === "demo-resend-key") {
      console.warn(
        "WARNING: Abandoned Email skipped. API Key is missing or default.",
      );
      return;
    }

    const resend = new Resend(apiKey);
    const colors = getEmailColors(settings);

    const locale =
      data.locale && ABANDONED_TRANSLATIONS[data.locale] ? data.locale : "en";
    const t = ABANDONED_TRANSLATIONS[locale];

    const baseUrl = getEmailBaseUrl(settings);
    const localizedCheckoutBase = getLocalizedPaths(
      "/checkout",
      baseUrl,
    ).canonical(locale);
    const checkoutParams = new URLSearchParams();
    if (data.bookingId) {
      checkoutParams.set("bookingId", data.bookingId);
      checkoutParams.set("token", signBookingToken(data.bookingId, "draft"));
    }
    if (data.packageId) {
      checkoutParams.set("package", data.packageId);
    }
    const checkoutQs = checkoutParams.toString();
    const checkoutUrl = `${localizedCheckoutBase}${checkoutQs ? `?${checkoutQs}` : ""}`;

    const content = `
      <h2 style="color: ${colors.text}; margin-top: 0; font-size: 24px;">${t.greeting.replace("{name}", data.customerName.split(" ")[0])}</h2>
      
      <p style="font-size: 16px; line-height: 1.6; color: ${colors.textMuted};">
        ${t.body1.replace("{package}", data.packageName).replace("{date}", data.bookingDate).replace("{time}", data.bookingTime)}
      </p>

      <div style="background: ${settings.color_mode === "dark" ? "#1e1e24" : "#fafafa"}; padding: 20px; border-radius: 8px; margin: 25px 0; border-left: 4px solid ${colors.warning};">
        <p style="margin: 0; color: ${colors.text}; font-size: 15px; line-height: 1.5;">${t.body2}</p>
      </div>

      <div style="text-align: center; margin: 35px 0;">
        <a href="${checkoutUrl}" style="background-color: ${colors.primary}; color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block; font-size: 16px;">
          ${t.button}
        </a>
      </div>

      <div style="text-align: center; margin-top: 30px;">
        <p style="color: ${colors.textMuted}; font-size: 14px;">
          ${t.questions} <a href="mailto:${settings.contact_email}" style="color: ${colors.primary}; text-decoration: none; font-weight: bold;">${settings.contact_email}</a>
        </p>
      </div>
    `;

    const { data: resendData, error: resendError } = await resend.emails.send({
      from: `${settings.site_name || "Photographer"} <${settings.contact_email || "onboarding@resend.dev"}>`,
      to: [data.customerEmail],
      subject: t.subject,
      html: renderEmailLayout(content, t.title, locale, settings),
    });

    if (resendError) {
      console.error("Resend Abandoned Email Error:", resendError);
      throw resendError;
    } else {
      console.log("Resend Abandoned Email Sent Successfully:", resendData);
    }
  } catch (error) {
    console.error("Error sending abandoned booking email:", error);
    throw error;
  }
};
// ─── NEWSLETTER WELCOME NOTIFICATION ──────────────────────────

export const sendNewsletterWelcomeEmail = async (
  email: string,
  promoCode: string,
  promoPercentage: number,
  settings: SiteSettings,
  locale: string = "en",
) => {
  try {
    const apiKey =
      settings.resend_api_key ||
      process.env.RESEND_API_KEY ||
      "demo-resend-key";
    if (!apiKey || apiKey === "demo-resend-key") return;

    const resend = new Resend(apiKey);
    const colors = getEmailColors(settings);
    const t = NEWSLETTER_TRANSLATIONS[locale] || NEWSLETTER_TRANSLATIONS.en;

    const content = `
      <h2 style="color: ${colors.text}; margin-top: 0; font-size: 24px;">${t.title}</h2>
      <p style="font-size: 16px; line-height: 1.6; color: ${colors.textMuted};">${t.greeting}</p>
      
      <p style="font-size: 16px; line-height: 1.6; color: ${colors.textMuted};">${t.body1}</p>

      <div style="background-color: ${colors.background}; border: 1px dashed ${colors.primary}; padding: 25px; border-radius: 12px; margin: 30px 0; text-align: center;">
        <p style="font-size: 15px; color: ${colors.textMuted}; margin-top: 0; margin-bottom: 10px;">${t.body2}</p>
        <div style="font-size: 32px; font-weight: bold; color: ${colors.primary}; letter-spacing: 2px;">
          ${promoCode}
        </div>
        <p style="font-size: 14px; color: #10b981; margin-top: 10px; margin-bottom: 0;">
          (-%${promoPercentage} Discount)
        </p>
      </div>

      <div style="text-align: center; margin: 35px 0;">
         <a href="${getEmailBaseUrl(settings)}/${locale}/packages" style="background-color: ${colors.primary}; color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 16px; display: inline-block;">${t.button}</a>
      </div>

      <div style="text-align: center; margin-top: 40px;">
        <p style="color: ${colors.textMuted}; font-size: 14px;">
          ${t.questions} <a href="mailto:${settings.contact_email}" style="color: ${colors.primary}; text-decoration: none; font-weight: bold;">${settings.contact_email}</a>
        </p>
      </div>
    `;

    await resend.emails.send({
      from: `${settings.site_name || "Photographer"} <${settings.contact_email || "hello@istanbulportrait.com"}>`, // Needs a verified domain like newsletter@istanbulportrait.com
      to: [email],
      subject: t.title,
      html: renderEmailLayout(content, t.title, locale, settings),
    });
    console.log("Newsletter welcome email dispatched successfully.");
  } catch (error) {
    console.error("Error sending newsletter welcome email:", error);
  }
};

// ─── LEAD NOTIFICATION ────────────────────────────────────────

export interface LeadNotificationData {
  source: string;
  campaignId?: string;
  formId?: string;
  fields: Record<string, string>;
}

export const sendAdminLeadNotification = async (
  data: LeadNotificationData,
  settings: SiteSettings,
) => {
  try {
    const apiKey =
      settings.resend_api_key ||
      process.env.RESEND_API_KEY ||
      "demo-resend-key";
    if (!apiKey || apiKey === "demo-resend-key") return;
    if (!settings.contact_email) return;

    const resend = new Resend(apiKey);
    const colors = getEmailColors(settings);
    const detailsBg = settings.color_mode === "dark" ? "#1e1e24" : "#fafafa";

    const fieldsRows = Object.entries(data.fields)
      .map(
        ([key, value]) => `
        <tr>
          <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; color: ${colors.textMuted}; font-size: 14px; word-break: break-all; max-width: 150px;"><strong>${key}:</strong></td>
          <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; text-align: right; color: ${colors.text}; font-weight: 500;">${value}</td>
        </tr>
      `,
      )
      .join("");

    const content = `
      <h2 style="color: ${colors.text}; margin-top: 0; font-size: 24px;">New Lead Received! 📈</h2>
      <p style="font-size: 16px; line-height: 1.6; color: ${colors.textMuted};">You have just received an automatic lead submission from <strong>${data.source}</strong>.</p>

      <div style="border: 1px solid ${colors.border}; padding: 25px; border-radius: 12px; margin: 30px 0; background-color: ${detailsBg};">
        <h3 style="color: ${colors.primary}; margin-top: 0; font-size: 18px; text-transform: uppercase;">Lead Details</h3>
        <table width="100%" border="0" cellspacing="0" cellpadding="0">
          ${
            data.campaignId
              ? `
          <tr>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; color: ${colors.textMuted}; font-size: 14px;"><strong>Campaign ID:</strong></td>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; text-align: right; color: ${colors.warning}; font-weight: bold;">${data.campaignId}</td>
          </tr>`
              : ""
          }
          ${
            data.formId
              ? `
          <tr>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; color: ${colors.textMuted}; font-size: 14px;"><strong>Form ID:</strong></td>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; text-align: right; color: ${colors.primary}; font-weight: bold;">${data.formId}</td>
          </tr>`
              : ""
          }
          ${fieldsRows}
        </table>
      </div>
      
      <p style="color: ${colors.textMuted}; font-size: 14px; text-align: center;">You can view more details in your database.</p>
    `;

    // Only sending to admin_email. Falling back to contact_email.
    const recipient = settings.admin_email || settings.contact_email;
    const fromDomainEmail = `System <${settings.contact_email}>`;

    await resend.emails.send({
      from: fromDomainEmail,
      to: [recipient],
      subject: `🟢 NEW LEAD: ${data.source}`,
      html: renderEmailLayout(content, "New Lead Notification", "en", settings),
    });
  } catch (error) {
    console.error("Error sending lead admin notification email:", error);
  }
};

// ─── RAW PHOTOS READY NOTIFICATION ─────────────────────────

export const sendRawPhotosReadyEmail = async (
  booking: any,
  settings: SiteSettings,
) => {
  try {
    const apiKey =
      settings.resend_api_key ||
      process.env.RESEND_API_KEY ||
      "demo-resend-key";
    if (!apiKey || apiKey === "demo-resend-key") return;

    const resend = new Resend(apiKey);
    const locale = booking.locale || "en";
    const t =
      RAW_PHOTOS_READY_TRANSLATIONS[locale] || RAW_PHOTOS_READY_TRANSLATIONS.en;
    const colors = getEmailColors(settings);

    // Replace dynamic tags
    const emailTitle = t.title.replace("{name}", booking.user_name);
    const greetingText = t.greeting.replace("{name}", booking.user_name);

    const appBaseUrl = getEmailBaseUrl(settings);
    const portalUrl = `${appBaseUrl}/${locale}/account`;

    const content = `
      <h2 style="color: ${colors.text}; margin-top: 0; font-size: 24px;">${emailTitle}</h2>
      <p style="font-size: 16px; line-height: 1.6; color: ${colors.text}; margin-bottom: 20px;">
        ${greetingText}
      </p>
      
      <p style="font-size: 16px; line-height: 1.6; color: ${colors.textMuted}; margin-bottom: 20px;">
        ${t.body1}
      </p>
      
      <p style="font-size: 16px; line-height: 1.6; color: ${colors.textMuted}; margin-bottom: 30px;">
        ${t.body2}
      </p>
      
      <div style="text-align: center; margin: 40px 0;">
        <a href="${portalUrl}" style="display: inline-block; background-color: ${colors.primary}; color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 16px; transition: opacity 0.2s;">
          ${t.button}
        </a>
      </div>
      
      <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid ${colors.border};">
        <p style="color: ${colors.textMuted}; font-size: 14px; margin: 0;">
          ${t.questions} <a href="mailto:${settings.contact_email}" style="color: ${colors.primary}; text-decoration: none; font-weight: bold;">${settings.contact_email}</a>
        </p>
      </div>
    `;

    await resend.emails.send({
      from: `${settings.site_name || "Photographer"} <${settings.contact_email || "hello@istanbulportrait.com"}>`,
      to: [booking.user_email],
      subject: t.subject,
      html: renderEmailLayout(content, emailTitle, locale, settings),
    });
    console.log(`Raw photos ready email dispatched to ${booking.user_email}`);
  } catch (error) {
    console.error("Error sending raw photos ready email:", error);
  }
};

// ─── FINAL EDITS READY NOTIFICATION ────────────────────────

export const sendFinalEditsReadyEmail = async (
  booking: any,
  settings: SiteSettings,
) => {
  try {
    const apiKey =
      settings.resend_api_key ||
      process.env.RESEND_API_KEY ||
      "demo-resend-key";
    if (!apiKey || apiKey === "demo-resend-key") return;

    const resend = new Resend(apiKey);
    const locale = booking.locale || "en";
    const t =
      FINAL_EDITS_READY_TRANSLATIONS[locale] ||
      FINAL_EDITS_READY_TRANSLATIONS.en;
    const colors = getEmailColors(settings);

    // Replace dynamic tags
    const emailTitle = t.title.replace("{name}", booking.user_name);
    const greetingText = t.greeting.replace("{name}", booking.user_name);

    const appBaseUrl = getEmailBaseUrl(settings);
    const portalUrl = `${appBaseUrl}/${locale}/account`;

    const content = `
      <h2 style="color: ${colors.text}; margin-top: 0; font-size: 24px;">${emailTitle}</h2>
      <p style="font-size: 16px; line-height: 1.6; color: ${colors.text}; margin-bottom: 20px;">
        ${greetingText}
      </p>
      
      <p style="font-size: 16px; line-height: 1.6; color: ${colors.textMuted}; margin-bottom: 20px;">
        ${t.body1}
      </p>
      
      <p style="font-size: 16px; line-height: 1.6; color: ${colors.textMuted}; margin-bottom: 30px;">
        ${t.body2}
      </p>
      
      <div style="text-align: center; margin: 40px 0;">
        <a href="${portalUrl}" style="display: inline-block; background-color: ${colors.primary}; color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 16px; transition: opacity 0.2s;">
          ${t.button}
        </a>
      </div>
      
      <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid ${colors.border};">
        <p style="color: ${colors.textMuted}; font-size: 14px; margin: 0;">
          ${t.questions} <a href="mailto:${settings.contact_email}" style="color: ${colors.primary}; text-decoration: none; font-weight: bold;">${settings.contact_email}</a>
        </p>
      </div>
    `;

    await resend.emails.send({
      from: `${settings.site_name || "Photographer"} <${settings.contact_email || "hello@istanbulportrait.com"}>`,
      to: [booking.user_email],
      subject: t.subject,
      html: renderEmailLayout(content, emailTitle, locale, settings),
    });
    console.log(`Final edits ready email dispatched to ${booking.user_email}`);
  } catch (error) {
    console.error("Error sending final edits ready email:", error);
  }
};

// ─── ADMIN NOTIFICATION: CUSTOMER SUBMITTED SELECTIONS ──────

export const sendAdminSelectionNotificationEmail = async (
  booking: any,
  fileCount: number,
  settings: SiteSettings,
) => {
  try {
    const apiKey =
      settings.resend_api_key ||
      process.env.RESEND_API_KEY ||
      "demo-resend-key";
    if (!apiKey || apiKey === "demo-resend-key") return;

    const recipient = settings.admin_email || settings.contact_email;
    if (!recipient) return;

    const resend = new Resend(apiKey);
    const colors = getEmailColors(settings);
    const detailsBg = settings.color_mode === "dark" ? "#1e1e24" : "#fafafa";

    const content = `
      <h2 style="color: ${colors.text}; margin-top: 0; font-size: 24px;">Photo Selections Submitted! 🖼️</h2>
      <p style="font-size: 16px; line-height: 1.6; color: ${colors.textMuted};">The customer has successfully selected their photos and submitted them for final editing.</p>

      <div style="border: 1px solid ${colors.border}; padding: 25px; border-radius: 12px; margin: 30px 0; background-color: ${detailsBg};">
        <h3 style="color: ${colors.primary}; margin-top: 0; font-size: 18px; text-transform: uppercase;">Selection Details</h3>
        <table width="100%" border="0" cellspacing="0" cellpadding="0">
          <tr>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; color: ${colors.textMuted}; font-size: 14px;"><strong>Customer Name:</strong></td>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; text-align: right; color: ${colors.text}; font-weight: 500;">${booking.user_name}</td>
          </tr>
          <tr>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; color: ${colors.textMuted}; font-size: 14px;"><strong>Booking ID:</strong></td>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; text-align: right; color: ${colors.text}; font-weight: 500;">${booking.id.split("-")[0].toUpperCase()}</td>
          </tr>
          <tr>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; color: ${colors.textMuted}; font-size: 14px;"><strong>Number of Photos:</strong></td>
            <td style="padding: 10px 0; border-bottom: 1px solid ${colors.border}; text-align: right; color: ${colors.warning}; font-weight: bold;">${fileCount} photos</td>
          </tr>
        </table>
      </div>
      
      <p style="color: ${colors.textMuted}; font-size: 14px;">The selected photos have been automatically moved to the "edited" folder in the Google Drive directory for this booking.</p>
    `;

    const fromDomainEmail = `System <${settings.contact_email}>`;

    await resend.emails.send({
      from: fromDomainEmail,
      to: [recipient],
      subject: `✅ Selections Ready: ${booking.user_name} (${fileCount} photos)`,
      html: renderEmailLayout(
        content,
        "Photo Selections Submitted",
        "en",
        settings,
      ),
    });
    console.log(`Admin selection notification dispatched to ${recipient}`);
  } catch (error) {
    console.error("Error sending admin selection notification:", error);
  }
};

async function resolveBookingPackageName(
  booking: {
    package_name?: string;
    package_id?: string;
    packages?: { name?: string };
  },
  locale: string,
): Promise<string> {
  if (booking.package_name) return booking.package_name;
  if (booking.packages?.name) return booking.packages.name;

  const packageSlug = booking.package_id;
  if (!packageSlug) return "Photography";

  try {
    const { packagesService } = await import("./packages-service");
    const pkg = await packagesService.getPackageBySlug(packageSlug);
    const titleMap = pkg?.title as Record<string, string> | undefined;
    if (titleMap?.[locale]) return titleMap[locale];
    if (titleMap?.en) return titleMap.en;
  } catch {
    // Fall through to formatted slug fallback
  }

  if (packageSlug === "Photography") return "Photography";
  return `${packageSlug.charAt(0).toUpperCase() + packageSlug.slice(1)} Package`;
}

// ─── CANCELLATION NOTIFICATION ───────────────────────────────

export const sendBookingCancellationEmail = async (
  booking: any,
  settings: SiteSettings,
) => {
  try {
    const apiKey =
      settings.resend_api_key ||
      process.env.RESEND_API_KEY ||
      "demo-resend-key";
    if (!apiKey || apiKey === "demo-resend-key") return;

    const resend = new Resend(apiKey);
    const locale = booking.locale || "en";
    const t = CANCELLATION_TRANSLATIONS[locale] || CANCELLATION_TRANSLATIONS.en;
    const colors = getEmailColors(settings);

    // Replace dynamic tags
    const emailTitle = t.title;
    const greetingText = t.greeting.replace("{name}", booking.user_name);

    // Formatting body parts
    const packageName = await resolveBookingPackageName(booking, locale);
    const body1Text = t.body1
      .replace("{package}", packageName)
      .replace("{date}", booking.booking_date)
      .replace("{time}", booking.booking_time);

    // Determine deposit amount
    let depositAmount = 0;
    if (
      booking.deposit_amount !== undefined &&
      booking.deposit_amount !== null
    ) {
      depositAmount = Number(booking.deposit_amount);
    } else if (booking.payments && booking.payments.length > 0) {
      depositAmount = Number(booking.payments[0].amount);
    }

    let body2Text = "";
    if (depositAmount > 0) {
      body2Text = t.body2.replace("{deposit}", `€${depositAmount}`);
    } else {
      body2Text = t.body2_cash || t.body2.replace("{deposit}", "€0");
    }

    const appBaseUrl = getEmailBaseUrl(settings);
    const newBookingUrl = `${appBaseUrl}/${locale}/packages`;

    const content = `
      <h2 style="color: ${colors.text}; margin-top: 0; font-size: 24px;">${emailTitle}</h2>
      <p style="font-size: 16px; line-height: 1.6; color: ${colors.text}; margin-bottom: 20px;">
        ${greetingText}
      </p>
      
      <div style="background-color: #fef2f2; border-left: 4px solid #ef4444; padding: 20px; border-radius: 0 8px 8px 0; margin-bottom: 25px;">
        <p style="font-size: 16px; line-height: 1.6; color: #991b1b; margin: 0;">
          ${body1Text}
        </p>
      </div>
      
      <p style="font-size: 16px; line-height: 1.6; color: ${colors.textMuted}; margin-bottom: 30px;">
        ${body2Text}
      </p>
      
      <div style="text-align: center; margin: 40px 0;">
        <a href="${newBookingUrl}" style="display: inline-block; background-color: ${colors.primary}; color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 16px; transition: opacity 0.2s;">
          ${t.button}
        </a>
      </div>
      
      <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid ${colors.border};">
        <p style="color: ${colors.textMuted}; font-size: 14px; margin: 0;">
          ${t.questions} <a href="mailto:${settings.contact_email}" style="color: ${colors.primary}; text-decoration: none; font-weight: bold;">${settings.contact_email}</a>
        </p>
      </div>
    `;

    await resend.emails.send({
      from: `${settings.site_name || "Photographer"} <${settings.contact_email || "hello@istanbulportrait.com"}>`,
      to: [booking.user_email],
      subject: t.subject,
      html: renderEmailLayout(content, emailTitle, locale, settings),
    });
    console.log(`Cancellation email dispatched to ${booking.user_email}`);
  } catch (error) {
    console.error("Error sending cancellation email:", error);
  }
};

// ─── RESCHEDULE NOTIFICATION ─────────────────────────────────

export const sendBookingRescheduledEmail = async (
  booking: any,
  settings: SiteSettings,
) => {
  try {
    const apiKey =
      settings.resend_api_key ||
      process.env.RESEND_API_KEY ||
      "demo-resend-key";
    if (!apiKey || apiKey === "demo-resend-key") return;

    const resend = new Resend(apiKey);
    const locale = booking.locale || "en";
    const t = RESCHEDULE_TRANSLATIONS[locale] || RESCHEDULE_TRANSLATIONS.en;
    const colors = getEmailColors(settings);

    // Replace dynamic tags
    const emailTitle = t.title;
    const greetingText = t.greeting.replace("{name}", booking.user_name);

    const packageName = await resolveBookingPackageName(booking, locale);

    const body1Text = t.body1
      .replace("{package}", packageName)
      .replace("{date}", booking.booking_date)
      .replace("{time}", booking.booking_time);

    const appBaseUrl = getEmailBaseUrl(settings);
    const newBookingUrl = `${appBaseUrl}/${locale}/packages`;

    const content = `
      <h2 style="color: ${colors.text}; margin-top: 0; font-size: 24px;">${emailTitle}</h2>
      <p style="font-size: 16px; line-height: 1.6; color: ${colors.text}; margin-bottom: 20px;">
        ${greetingText}
      </p>
      
      <div style="background-color: #f0fdf4; border-left: 4px solid #16a34a; padding: 20px; border-radius: 0 8px 8px 0; margin-bottom: 25px;">
        <p style="font-size: 16px; line-height: 1.6; color: #166534; margin: 0;">
          ${body1Text}
        </p>
      </div>
      
      <p style="font-size: 16px; line-height: 1.6; color: ${colors.textMuted}; margin-bottom: 30px;">
        ${t.body2}
      </p>
      
      <div style="text-align: center; margin: 40px 0;">
        <a href="${newBookingUrl}" style="display: inline-block; background-color: ${colors.primary}; color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 16px; transition: opacity 0.2s;">
          ${t.button}
        </a>
      </div>
      
      <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid ${colors.border};">
        <p style="color: ${colors.textMuted}; font-size: 14px; margin: 0;">
          ${t.questions} <a href="mailto:${settings.contact_email}" style="color: ${colors.primary}; text-decoration: none; font-weight: bold;">${settings.contact_email}</a>
        </p>
      </div>
    `;

    await resend.emails.send({
      from: `${settings.site_name || "Photographer"} <${settings.contact_email || "hello@istanbulportrait.com"}>`,
      to: [booking.user_email],
      subject: t.subject,
      html: renderEmailLayout(content, emailTitle, locale, settings),
    });
    console.log(`Reschedule email dispatched to ${booking.user_email}`);
  } catch (error) {
    console.error("Error sending reschedule email:", error);
  }
};

// ─── INBOUND EMAIL AI AUTO-REPLY & ESCALATION TEMPLATES ──────

const escapeEmailHtml = (text: string): string =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const linkifySafeUrls = (escapedText: string, primaryColor: string): string =>
  escapedText.replace(
    /(https:\/\/[^\s<)]+)/g,
    `<a href="$1" style="color: ${primaryColor}; text-decoration: underline; word-break: break-all;">$1</a>`,
  );

const formatInlineRichText = (
  escapedText: string,
  primaryColor: string,
): string => {
  const withBold = escapedText.replace(
    /\*\*([^*]+)\*\*/g,
    `<strong style="font-weight: 600;">$1</strong>`,
  );
  return linkifySafeUrls(withBold, primaryColor);
};

/**
 * Renders a polished, branded HTML reply body matching Istanbul Portrait's existing
 * Resend automated email templates (header banner, 24px heading, bordered detail cards,
 * left-accent callout box, centered CTA buttons, and branded contact footer).
 */
export const renderInboundReplyHtml = (params: {
  replyText: string;
  subject: string;
  locale?: string;
  settings: SiteSettings;
}): string => {
  const { replyText, subject, locale = "en", settings } = params;
  const colors = getEmailColors(settings);
  const baseUrl = getEmailBaseUrl(settings);
  const detailsBg = settings.color_mode === "dark" ? "#1e1e24" : "#fafafa";
  const whatsappClean = (settings.whatsapp_number || "+905367093724").replace(
    /[^\d]/g,
    "",
  );
  const supportedLocales = new Set(["en", "de", "fr", "es", "ru", "ro"]);
  const linkLocale = supportedLocales.has(locale) ? locale : "en";
  const packagesUrl = getLocalizedPaths("/packages", baseUrl).canonical(
    linkLocale,
  );
  const cleanTitle =
    subject.replace(/^(re:\s*)+/i, "").trim() ||
    settings.site_name ||
    "Istanbul Portrait";

  const rawBlocks = replyText
    .trim()
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  // Promote a short opening greeting (e.g. "Hi Elena," / "Merhaba Ahmet,") into the signature 24px <h2>
  let headingText = cleanTitle;
  let bodyBlocks = rawBlocks;
  if (
    rawBlocks.length > 1 &&
    !rawBlocks[0].includes("\n") &&
    rawBlocks[0].length <= 68 &&
    !/https?:\/\//i.test(rawBlocks[0])
  ) {
    headingText = rawBlocks[0];
    bodyBlocks = rawBlocks.slice(1);
  }

  const renderedBlocks = bodyBlocks
    .map((block) => {
      const lines = block
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean);
      const bulletLines = lines.filter((l) => /^[-*•]\s+/.test(l));

      // Render bulleted lists (e.g. package options or pricing breakdown) inside the signature bordered card
      if (bulletLines.length >= 2 && bulletLines.length === lines.length) {
        const itemsHtml = bulletLines
          .map((line, idx) => {
            const cleanItem = line.replace(/^[-*•]\s+/, "");
            const formatted = formatInlineRichText(
              escapeEmailHtml(cleanItem),
              colors.primary,
            );
            const borderBottom =
              idx < bulletLines.length - 1
                ? `border-bottom: 1px solid ${colors.border};`
                : "";
            return `<tr>
              <td style="padding: 10px 0; ${borderBottom} font-size: 15px; line-height: 1.55; color: ${colors.text};">
                <span style="color: ${colors.primary}; font-weight: bold; margin-right: 8px;">•</span>${formatted}
              </td>
            </tr>`;
          })
          .join("");

        return `
          <div style="border: 1px solid ${colors.border}; padding: 18px 22px; border-radius: 12px; margin: 24px 0; background-color: ${detailsBg};">
            <table width="100%" border="0" cellspacing="0" cellpadding="0">
              ${itemsHtml}
            </table>
          </div>
        `;
      }

      const safeHtml = formatInlineRichText(
        escapeEmailHtml(block),
        colors.primary,
      ).replace(/\n/g, "<br>");
      return `<p style="font-size: 16px; line-height: 1.65; color: ${colors.text}; margin: 0 0 16px 0;">${safeHtml}</p>`;
    })
    .join("");

  const localizedCopy: Record<
    string,
    {
      calloutTitle: string;
      calloutBody: string;
      packages: string;
      whatsapp: string;
      questions: string;
    }
  > = {
    en: {
      calloutTitle: "Ready to Plan Your Session?",
      calloutBody:
        "You can check real-time availability and reserve your preferred date online in minutes, or message us anytime on WhatsApp for quick assistance.",
      packages: "View Packages & Book Online",
      whatsapp: "Message on WhatsApp",
      questions:
        EMAIL_TRANSLATIONS.en?.questions || "Have questions? Contact us at",
    },
    tr: {
      calloutTitle: "Çekiminizi Planlamaya Hazır mısınız?",
      calloutBody:
        "Anlık müsaitlik durumunu görüp birkaç dakika içinde online rezervasyon oluşturabilir veya hızlı destek için WhatsApp üzerinden bize ulaşabilirsiniz.",
      packages: "Paketleri İncele & Rezervasyon Yap",
      whatsapp: "WhatsApp'tan Yazın",
      questions: "Sorularınız mı var? Bize ulaşın:",
    },
    de: {
      calloutTitle: "Bereit für Ihr Fotoshooting?",
      calloutBody:
        "Prüfen Sie unsere Live-Verfügbarkeit und buchen Sie Ihren Wunschtermin in wenigen Minuten online oder schreiben Sie uns direkt auf WhatsApp.",
      packages: "Pakete ansehen & buchen",
      whatsapp: "Auf WhatsApp schreiben",
      questions:
        EMAIL_TRANSLATIONS.de?.questions ||
        "Haben Sie Fragen? Kontaktieren Sie uns unter",
    },
    fr: {
      calloutTitle: "Prêt(e) à planifier votre séance ?",
      calloutBody:
        "Consultez nos disponibilités en temps réel et réservez votre date en quelques minutes en ligne, ou écrivez-nous directement sur WhatsApp.",
      packages: "Voir les forfaits & réserver",
      whatsapp: "Écrire sur WhatsApp",
      questions:
        EMAIL_TRANSLATIONS.fr?.questions || "Des questions ? Contactez-nous à",
    },
    es: {
      calloutTitle: "¿Listo para planificar tu sesión?",
      calloutBody:
        "Consulta la disponibilidad en tiempo real y reserva tu fecha online en minutos, o escríbenos directamente por WhatsApp para ayuda rápida.",
      packages: "Ver paquetes y reservar",
      whatsapp: "Escribir por WhatsApp",
      questions:
        EMAIL_TRANSLATIONS.es?.questions || "¿Tienes preguntas? Contáctanos en",
    },
    ru: {
      calloutTitle: "Готовы запланировать фотосессию?",
      calloutBody:
        "Вы можете проверить свободные даты и забронировать съёмку онлайн за пару минут или написать нам в WhatsApp для быстрой консультации.",
      packages: "Смотреть пакеты и забронировать",
      whatsapp: "Написать в WhatsApp",
      questions:
        EMAIL_TRANSLATIONS.ru?.questions || "Есть вопросы? Свяжитесь с нами:",
    },
    ro: {
      calloutTitle: "Gata să îți planifici ședința foto?",
      calloutBody:
        "Poți verifica disponibilitatea în timp real și rezerva online în câteva minute, sau ne poți scrie direct pe WhatsApp pentru asistență rapidă.",
      packages: "Vezi pachetele & rezervă",
      whatsapp: "Scrie pe WhatsApp",
      questions:
        EMAIL_TRANSLATIONS.ro?.questions || "Ai întrebări? Contactează-ne la",
    },
  };

  const copy = localizedCopy[locale] || localizedCopy.en;
  const contactEmail = settings.contact_email || "info@istanbulportrait.com";

  const content = `
    <h2 style="color: ${colors.text}; margin-top: 0; margin-bottom: 20px; font-size: 24px; line-height: 1.3;">${escapeEmailHtml(headingText)}</h2>

    ${renderedBlocks}

    <div style="background: ${colors.background}; padding: 20px 24px; border-radius: 12px; margin: 28px 0; border-left: 4px solid ${colors.primary};">
      <h4 style="color: ${colors.primary}; margin: 0 0 6px 0; font-size: 16px;">${copy.calloutTitle}</h4>
      <p style="margin: 0; color: ${colors.textMuted}; font-size: 14px; line-height: 1.55;">${copy.calloutBody}</p>
    </div>

    <div style="text-align: center; margin: 32px 0;">
      <a href="${packagesUrl}" style="display: inline-block; background-color: ${colors.primary}; color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 15px; margin: 4px 6px;">
        ${copy.packages}
      </a>
      <a href="https://wa.me/${whatsappClean}" style="display: inline-block; background-color: ${detailsBg}; color: ${colors.text}; border: 1px solid ${colors.border}; padding: 13px 22px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 15px; margin: 4px 6px;">
        ${copy.whatsapp}
      </a>
    </div>

    <div style="text-align: center; margin-top: 32px; padding-top: 20px; border-top: 1px solid ${colors.border};">
      <p style="color: ${colors.textMuted}; font-size: 14px; margin: 0;">
        ${copy.questions} <a href="mailto:${contactEmail}" style="color: ${colors.primary}; text-decoration: none; font-weight: bold;">${contactEmail}</a>
      </p>
    </div>
  `;

  return renderEmailLayout(content, cleanTitle, linkLocale, settings);
};

/**
 * Sends a concise internal alert to admin_email when an inbound email needs human attention
 * or when a draft is waiting for review.
 */
export const sendAdminInboundAlertEmail = async (params: {
  fromEmail: string;
  fromName?: string | null;
  subject: string;
  category: string;
  summary: string;
  status: string;
  reason?: string | null;
  settings: SiteSettings;
}) => {
  try {
    const {
      fromEmail,
      fromName,
      subject,
      category,
      summary,
      status,
      reason,
      settings,
    } = params;
    const apiKey = settings.resend_api_key || process.env.RESEND_API_KEY;
    if (!apiKey || apiKey === "demo-resend-key") return;

    const recipient = settings.admin_email || settings.contact_email;
    if (!recipient) return;

    const resend = new Resend(apiKey);
    const colors = getEmailColors(settings);
    const baseUrl = getEmailBaseUrl(settings);
    const detailsBg = settings.color_mode === "dark" ? "#1e1e24" : "#fafafa";

    const content = `
      <h2 style="color: ${colors.text}; margin-top: 0; font-size: 22px;">Inbound Email Requires Review</h2>
      <p style="font-size: 15px; line-height: 1.6; color: ${colors.textMuted};">
        An incoming customer email was logged in your AI Inbox with status <strong>${escapeEmailHtml(status)}</strong>.
      </p>
      <div style="border: 1px solid ${colors.border}; padding: 20px; border-radius: 12px; margin: 24px 0; background-color: ${detailsBg};">
        <p style="margin: 0 0 8px 0; font-size: 14px;"><strong>From:</strong> ${escapeEmailHtml(fromName ? `${fromName} <${fromEmail}>` : fromEmail)}</p>
        <p style="margin: 0 0 8px 0; font-size: 14px;"><strong>Subject:</strong> ${escapeEmailHtml(subject)}</p>
        <p style="margin: 0 0 8px 0; font-size: 14px;"><strong>Category:</strong> ${escapeEmailHtml(category)}</p>
        ${reason ? `<p style="margin: 0 0 8px 0; font-size: 14px;"><strong>Reason:</strong> ${escapeEmailHtml(reason)}</p>` : ""}
        <p style="margin: 12px 0 0 0; font-size: 14px; color: ${colors.textMuted};"><strong>AI Summary:</strong> ${escapeEmailHtml(summary)}</p>
      </div>
      <div style="text-align: center; margin: 28px 0;">
        <a href="${baseUrl}/admin/dashboard/inbox" style="display: inline-block; background-color: ${colors.primary}; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 15px;">
          Open Admin Inbox
        </a>
      </div>
    `;

    await resend.emails.send({
      from: `Inbox AI <${settings.contact_email || "info@istanbulportrait.com"}>`,
      to: [recipient],
      subject: `[Inbox AI: ${status.toUpperCase()}] ${subject}`,
      html: renderEmailLayout(content, "Inbound Email Alert", "en", settings),
      headers: {
        "X-IstanbulPortrait-Auto": "admin-alert",
      },
    });
  } catch (error) {
    console.error("Failed to send admin inbound email alert:", error);
  }
};

const REVIEW_INVITE_COPY: Record<
  string,
  {
    subject: (pkg: string) => string;
    heading: string;
    intro: (name: string, pkg: string) => string;
    body: string;
    cta: string;
    note: string;
    signoff: string;
  }
> = {
  en: {
    subject: (pkg) => `How was your ${pkg} in Istanbul?`,
    heading: "Thank You for Shooting With Us in Istanbul!",
    intro: (name, pkg) =>
      `Hi ${name}, thank you for choosing Istanbul Portrait for your <strong>${pkg}</strong>.`,
    body: "We truly value your honest feedback — it takes less than a minute and helps future travelers choose the right photoshoot experience in Istanbul.",
    cta: "Share Your Verified Review",
    note: "This personal link is verified for your completed booking — no login required.",
    signoff: "Warm regards from Istanbul,",
  },
  de: {
    subject: (pkg) => `Wie hat Ihnen Ihr ${pkg} in Istanbul gefallen?`,
    heading: "Vielen Dank für Ihr Fotoshooting in Istanbul!",
    intro: (name, pkg) =>
      `Hallo ${name}, vielen Dank, dass Sie Istanbul Portrait für Ihr <strong>${pkg}</strong> gewählt haben.`,
    body: "Ihre ehrliche Bewertung bedeutet uns sehr viel — sie dauert weniger als eine Minute und hilft anderen Reisenden bei der Planung ihres Shootings.",
    cta: "Verifizierte Bewertung schreiben",
    note: "Dieser persönliche Link ist für Ihre abgeschlossene Buchung verifiziert — kein Login erforderlich.",
    signoff: "Herzliche Grüße aus Istanbul,",
  },
  fr: {
    subject: (pkg) => `Comment s'est passée votre séance ${pkg} à Istanbul ?`,
    heading: "Merci pour votre séance photo à Istanbul !",
    intro: (name, pkg) =>
      `Bonjour ${name}, merci d'avoir choisi Istanbul Portrait pour votre <strong>${pkg}</strong>.`,
    body: "Votre avis sincère est précieux — il ne prend qu'une minute et aide les futurs voyageurs à choisir leur séance photo à Istanbul.",
    cta: "Laisser un avis vérifié",
    note: "Ce lien personnel est vérifié pour votre réservation terminée — aucune connexion requise.",
    signoff: "Chaleureusement depuis Istanbul,",
  },
  es: {
    subject: (pkg) => `¿Qué tal fue tu ${pkg} en Estambul?`,
    heading: "¡Gracias por tu sesión de fotos en Estambul!",
    intro: (name, pkg) =>
      `Hola ${name}, gracias por elegir Istanbul Portrait para tu <strong>${pkg}</strong>.`,
    body: "Valoramos mucho tu opinión sincera — te tomará menos de un minuto y ayuda a otros viajeros a elegir su sesión de fotos en Estambul.",
    cta: "Dejar tu reseña verificada",
    note: "Este enlace personal está verificado para tu reserva completada — no necesitas iniciar sesión.",
    signoff: "Un cordial saludo desde Estambul,",
  },
  ru: {
    subject: (pkg) => `Как прошла ваша фотосессия «${pkg}» в Стамбуле?`,
    heading: "Спасибо за фотосессию в Стамбуле!",
    intro: (name, pkg) =>
      `Здравствуйте, ${name}! Спасибо, что выбрали Istanbul Portrait для пакета <strong>${pkg}</strong>.`,
    body: "Мы очень ценим ваш честный отзыв — это займёт меньше минуты и поможет другим путешественникам выбрать идеальную фотосессию в Стамбуле.",
    cta: "Оставить проверенный отзыв",
    note: "Эта персональная ссылка привязана к вашему завершённому бронированию — вход в аккаунт не требуется.",
    signoff: "С тёплыми пожеланиями из Стамбула,",
  },
  ro: {
    subject: (pkg) => `Cum a fost experiența ta ${pkg} în Istanbul?`,
    heading: "Mulțumim că ai ales o ședință foto cu noi în Istanbul!",
    intro: (name, pkg) =>
      `Bună ${name}, îți mulțumim că ai ales Istanbul Portrait pentru <strong>${pkg}</strong>.`,
    body: "Apreciem sincer părerea ta — durează mai puțin de un minut și îi ajută pe viitorii călători să aleagă ședința foto potrivită în Istanbul.",
    cta: "Lasă o recenzie verificată",
    note: "Acest link personal este verificat pentru rezervarea ta finalizată — nu este necesară autentificarea.",
    signoff: "Cu drag din Istanbul,",
  },
};

/**
 * Sends a neutral, Google-policy-compliant verified review invitation email
 * to a customer whose photoshoot booking has been completed.
 */
export const sendPackageReviewInviteEmail = async (params: {
  booking: {
    id: string;
    user_name: string;
    user_email: string;
    package_id: string;
    booking_date?: string | null;
    locale?: string | null;
  };
  packageTitle: string;
  settings: SiteSettings;
}): Promise<{ emailId: string | null; reviewUrl: string }> => {
  const { booking, packageTitle, settings } = params;
  const locale =
    booking.locale && REVIEW_INVITE_COPY[booking.locale]
      ? booking.locale
      : "en";
  const copy = REVIEW_INVITE_COPY[locale] || REVIEW_INVITE_COPY.en;

  const baseUrl = getEmailBaseUrl(settings);
  const token = signReviewToken(booking.id);
  const reviewUrl = `${baseUrl}/${locale}/review/${encodeURIComponent(booking.id)}?token=${encodeURIComponent(token)}`;

  const apiKey = settings.resend_api_key || process.env.RESEND_API_KEY;
  if (!apiKey || apiKey === "demo-resend-key") {
    return { emailId: null, reviewUrl };
  }

  const resend = new Resend(apiKey);
  const colors = getEmailColors(settings);
  const firstName = (booking.user_name || "there").trim().split(/\s+/)[0];
  const siteName = settings.site_name || "Istanbul Portrait";
  const fromEmail = settings.contact_email || "info@istanbulportrait.com";

  const content = `
    <h2 style="color: ${colors.text}; margin-top: 0; font-size: 24px; line-height: 1.3;">${copy.heading}</h2>
    <p style="font-size: 16px; line-height: 1.65; color: ${colors.text};">
      ${copy.intro(escapeEmailHtml(firstName), escapeEmailHtml(packageTitle))}
    </p>
    <p style="font-size: 15px; line-height: 1.65; color: ${colors.textMuted};">
      ${copy.body}
    </p>
    <div style="text-align: center; margin: 32px 0;">
      <a href="${reviewUrl}" style="display: inline-block; background-color: ${colors.primary}; color: #ffffff; padding: 15px 32px; text-decoration: none; border-radius: 999px; font-weight: bold; font-size: 16px;">
        ★ ${copy.cta}
      </a>
    </div>
    <p style="font-size: 13px; line-height: 1.5; color: ${colors.textMuted}; text-align: center; margin-top: 12px;">
      ${copy.note}
    </p>
    <p style="font-size: 14px; line-height: 1.6; color: ${colors.textMuted}; margin-top: 28px; padding-top: 18px; border-top: 1px solid ${colors.border};">
      ${copy.signoff}<br/>
      <strong style="color: ${colors.text};">${escapeEmailHtml(siteName)}</strong>
    </p>
  `;

  const subject = copy.subject(packageTitle);
  const result = await resend.emails.send({
    from: `${siteName} <${fromEmail}>`,
    to: [booking.user_email.trim()],
    replyTo: fromEmail,
    subject,
    html: renderEmailLayout(content, subject, locale, settings),
    headers: {
      "X-IstanbulPortrait-Auto": "review-invite",
    },
  });

  if (result.error) {
    throw new Error(result.error.message || "Resend failed to send invite");
  }

  return { emailId: result.data?.id || null, reviewUrl };
};
