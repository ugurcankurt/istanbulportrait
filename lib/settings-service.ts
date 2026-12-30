import { unstable_cache } from "next/cache";
import { toStorageProxyPath } from "./seo-utils";
import { supabase, supabaseAdmin } from "./supabase";

const PUBLIC_SETTINGS_COLUMNS = [
  "contact_email",
  "contact_phone",
  "whatsapp_number",
  "instagram_url",
  "facebook_url",
  "youtube_url",
  "tiktok_url",
  "logo_url",
  "logo_dark_url",
  "favicon_url",
  "address",
  "working_hours",
  "google_analytics_id",
  "yandex_metrica_id",
  "site_name",
  "site_description",
  "default_og_image_url",
  "organization_name",
  "organization_founding_date",
  "founder_name",
  "founder_image_url",
  "theme_color",
  "color_mode",
  "city",
  "country_code",
  "latitude",
  "longitude",
  "opening_time",
  "closing_time",
  "working_days",
  "facebook_pixel_id",
  "facebook_dataset_id",
  "instagram_account_id",
  "app_base_url",
  "clarity_project_id",
  "yandex_webmaster_key",
  "bing_webmaster_key",
  "behold_url",
  "featurable_widget_id",
  "google_ads_id",
  "google_ads_purchase_label",
  "google_ads_lead_label",
  "google_ads_begin_checkout_label",
  "google_ads_customer_id",
].join(", ");

export interface SiteSettings {
  contact_email: string;
  contact_phone: string;
  whatsapp_number: string;
  instagram_url: string;
  facebook_url: string;
  youtube_url: string;
  tiktok_url: string;
  logo_url: string | null;
  logo_dark_url: string | null;
  favicon_url: string | null;
  address: Record<string, string>; // locale -> address
  working_hours: Record<string, string>; // locale -> working_hours
  google_analytics_id: string | null;
  yandex_metrica_id: string | null;
  resend_api_key: string | null;
  resend_audience_id: string | null;
  resend_webhook_secret: string | null;
  resend_inbox_id: string | null;
  ai_auto_reply_enabled: boolean;
  ai_auto_reply_mode: "auto" | "draft";
  ai_auto_reply_instructions: string | null;
  ai_auto_reply_max_per_sender_24h: number;
  ai_auto_reply_notify_admin: boolean;
  custom_head_scripts: string | null;
  custom_body_scripts: string | null;
  gemini_api_key: string | null;
  site_name: string | null;
  site_description: Record<string, string>; // locale -> description

  default_og_image_url: string | null;
  organization_name: string | null;
  organization_founding_date: string | null;
  founder_name: string | null;
  founder_image_url: string | null;
  ai_search_config: Record<string, any>; // JSON schema config
  theme_color: string;
  color_mode: "light" | "dark" | "system" | string;
  city: string | null;
  country_code: string | null;
  latitude: number | null;
  longitude: number | null;
  opening_time: string | null;
  closing_time: string | null;
  working_days: string[] | null;

  // Modern Dynamic Environment Settings

  facebook_pixel_id: string | null;
  facebook_dataset_id: string | null;
  facebook_access_token: string | null;
  facebook_verify_token: string | null;

  instagram_access_token: string | null;
  instagram_account_id: string | null;

  ga4_measurement_protocol_secret: string | null;
  app_base_url: string | null;
  admin_email: string | null;

  clarity_project_id: string | null;
  yandex_webmaster_key: string | null;
  bing_webmaster_key: string | null;
  indexnow_api_key: string | null;

  behold_url: string | null;

  featurable_widget_id: string | null;

  // Google Ads Conversion Tracking
  google_ads_id: string | null;
  google_ads_purchase_label: string | null;
  google_ads_lead_label: string | null;
  google_ads_begin_checkout_label: string | null;
  google_ads_customer_id: string | null;
  google_ads_webhook_key: string | null;

  // Marketing Drip & Lead Recovery Automation (server-only)
  marketing_drip_enabled: boolean;
  booking_recovery_drip_enabled: boolean;
}

export interface PublicSiteSettings {
  contact_email: string;
  contact_phone: string;
  whatsapp_number: string;
  instagram_url: string;
  facebook_url: string;
  youtube_url: string;
  tiktok_url: string;
  logo_url: string | null;
  logo_dark_url: string | null;
  favicon_url: string | null;
  address: Record<string, string>;
  working_hours: Record<string, string>;
  site_name: string | null;
  site_description: Record<string, string>;
  default_og_image_url: string | null;
  organization_name: string | null;
  organization_founding_date: string | null;
  founder_name: string | null;
  founder_image_url: string | null;
  theme_color: string;
  color_mode: "light" | "dark" | "system" | string;
  app_base_url: string | null;
}

function pickLocalizedMap(
  map: Record<string, string> | undefined,
  locale?: string,
): Record<string, string> {
  if (!map) return {};
  if (!locale) return map;
  const out: Record<string, string> = {};
  if (map.en) out.en = map.en;
  if (map[locale]) out[locale] = map[locale];
  return out;
}

export const defaultSettings: SiteSettings = {
  contact_email: "",
  contact_phone: "",
  whatsapp_number: "",
  instagram_url: "",
  facebook_url: "",
  youtube_url: "",
  tiktok_url: "",
  logo_url: "",
  logo_dark_url: "",
  favicon_url: "",
  address: {},
  working_hours: {},
  google_analytics_id: null,
  yandex_metrica_id: null,
  resend_api_key: null,
  resend_webhook_secret: null,
  resend_inbox_id: null,
  ai_auto_reply_enabled: false,
  ai_auto_reply_mode: "draft",
  ai_auto_reply_instructions: null,
  ai_auto_reply_max_per_sender_24h: 3,
  ai_auto_reply_notify_admin: true,
  custom_head_scripts: null,
  custom_body_scripts: null,
  gemini_api_key: null,
  site_name: "",
  site_description: {},
  default_og_image_url: "",
  organization_name: "",
  organization_founding_date: "",
  founder_name: "",
  founder_image_url: "",
  ai_search_config: {},
  theme_color: "bronze",
  color_mode: "system",
  city: null,
  country_code: null,
  latitude: null,
  longitude: null,
  opening_time: null,
  closing_time: null,
  working_days: null,

  facebook_pixel_id: null,
  facebook_dataset_id: null,
  facebook_access_token: null,
  facebook_verify_token: null,
  instagram_access_token: null,
  instagram_account_id: null,
  ga4_measurement_protocol_secret: null,
  app_base_url: null,
  admin_email: null,
  clarity_project_id: null,
  yandex_webmaster_key: null,
  bing_webmaster_key: null,
  indexnow_api_key: null,
  behold_url: null,

  featurable_widget_id: null,
  resend_audience_id: null,

  google_ads_id: null,
  google_ads_purchase_label: null,
  google_ads_lead_label: null,
  google_ads_begin_checkout_label: null,
  google_ads_customer_id: null,
  google_ads_webhook_key: null,

  marketing_drip_enabled: true,
  booking_recovery_drip_enabled: true,
};

export const settingsService = {
  /**
   * Fetch site settings from Supabase (runs on Server or Client).
   * Falls back to default settings if query fails or table is empty.
   */
  getSettings: unstable_cache(
    async (): Promise<SiteSettings> => {
      try {
        const isServer = typeof window === "undefined";
        const client = isServer ? supabaseAdmin : supabase;
        const columns = isServer ? "*" : PUBLIC_SETTINGS_COLUMNS;

        const { data, error } = await client
          .from("site_settings")
          .select(columns)
          .eq("id", 1)
          .single();

        if (error) {
          console.warn(
            "Notice fetching site settings:",
            error.message || error,
          );
          return defaultSettings;
        }

        if (!data) return defaultSettings;

        const rawData = data as any;

        // Merge fetched data with defaults to ensure all fields exist
        return {
          contact_email: rawData.contact_email || defaultSettings.contact_email,
          contact_phone: rawData.contact_phone || defaultSettings.contact_phone,
          whatsapp_number:
            rawData.whatsapp_number || defaultSettings.whatsapp_number,
          instagram_url: rawData.instagram_url || defaultSettings.instagram_url,
          facebook_url: rawData.facebook_url || defaultSettings.facebook_url,
          youtube_url: rawData.youtube_url || defaultSettings.youtube_url,
          tiktok_url: rawData.tiktok_url || defaultSettings.tiktok_url,
          logo_url: rawData.logo_url
            ? toStorageProxyPath(rawData.logo_url)
            : defaultSettings.logo_url,
          logo_dark_url: rawData.logo_dark_url
            ? toStorageProxyPath(rawData.logo_dark_url)
            : defaultSettings.logo_dark_url,
          favicon_url: rawData.favicon_url
            ? toStorageProxyPath(rawData.favicon_url)
            : defaultSettings.favicon_url,
          address:
            (rawData.address as Record<string, string>) ||
            defaultSettings.address,
          working_hours:
            (rawData.working_hours as Record<string, string>) ||
            defaultSettings.working_hours,
          google_analytics_id:
            rawData.google_analytics_id || defaultSettings.google_analytics_id,
          yandex_metrica_id:
            rawData.yandex_metrica_id || defaultSettings.yandex_metrica_id,
          resend_api_key:
            rawData.resend_api_key || defaultSettings.resend_api_key,
          resend_audience_id:
            rawData.resend_audience_id || defaultSettings.resend_audience_id,
          resend_webhook_secret:
            rawData.resend_webhook_secret ||
            defaultSettings.resend_webhook_secret,
          resend_inbox_id:
            rawData.resend_inbox_id || defaultSettings.resend_inbox_id,
          ai_auto_reply_enabled:
            typeof rawData.ai_auto_reply_enabled === "boolean"
              ? rawData.ai_auto_reply_enabled
              : defaultSettings.ai_auto_reply_enabled,
          ai_auto_reply_mode:
            rawData.ai_auto_reply_mode === "auto" ? "auto" : "draft",
          ai_auto_reply_instructions:
            rawData.ai_auto_reply_instructions ||
            defaultSettings.ai_auto_reply_instructions,
          ai_auto_reply_max_per_sender_24h:
            typeof rawData.ai_auto_reply_max_per_sender_24h === "number" &&
            rawData.ai_auto_reply_max_per_sender_24h > 0
              ? rawData.ai_auto_reply_max_per_sender_24h
              : defaultSettings.ai_auto_reply_max_per_sender_24h,
          ai_auto_reply_notify_admin:
            typeof rawData.ai_auto_reply_notify_admin === "boolean"
              ? rawData.ai_auto_reply_notify_admin
              : defaultSettings.ai_auto_reply_notify_admin,
          custom_head_scripts:
            rawData.custom_head_scripts || defaultSettings.custom_head_scripts,
          custom_body_scripts:
            rawData.custom_body_scripts || defaultSettings.custom_body_scripts,
          gemini_api_key:
            rawData.gemini_api_key || defaultSettings.gemini_api_key,
          site_name: rawData.site_name || defaultSettings.site_name,
          site_description:
            (rawData.site_description as Record<string, string>) ||
            defaultSettings.site_description,

          default_og_image_url: rawData.default_og_image_url
            ? toStorageProxyPath(rawData.default_og_image_url)
            : defaultSettings.default_og_image_url,
          organization_name:
            rawData.organization_name || defaultSettings.organization_name,
          organization_founding_date:
            rawData.organization_founding_date ||
            defaultSettings.organization_founding_date,
          founder_name: rawData.founder_name || defaultSettings.founder_name,
          founder_image_url: rawData.founder_image_url
            ? toStorageProxyPath(rawData.founder_image_url)
            : defaultSettings.founder_image_url,
          ai_search_config:
            (rawData.ai_search_config as Record<string, any>) ||
            defaultSettings.ai_search_config,
          theme_color: rawData.theme_color || defaultSettings.theme_color,
          color_mode: rawData.color_mode || defaultSettings.color_mode,
          city: rawData.city || defaultSettings.city,
          country_code: rawData.country_code || defaultSettings.country_code,
          latitude: rawData.latitude || defaultSettings.latitude,
          longitude: rawData.longitude || defaultSettings.longitude,
          opening_time: rawData.opening_time || defaultSettings.opening_time,
          closing_time: rawData.closing_time || defaultSettings.closing_time,
          working_days: rawData.working_days || defaultSettings.working_days,

          facebook_pixel_id:
            rawData.facebook_pixel_id || defaultSettings.facebook_pixel_id,
          facebook_dataset_id:
            rawData.facebook_dataset_id || defaultSettings.facebook_dataset_id,
          facebook_access_token:
            rawData.facebook_access_token ||
            defaultSettings.facebook_access_token,
          facebook_verify_token:
            rawData.facebook_verify_token ||
            defaultSettings.facebook_verify_token,

          instagram_access_token:
            rawData.instagram_access_token ||
            defaultSettings.instagram_access_token,
          instagram_account_id:
            rawData.instagram_account_id ||
            defaultSettings.instagram_account_id,

          ga4_measurement_protocol_secret:
            rawData.ga4_measurement_protocol_secret ||
            defaultSettings.ga4_measurement_protocol_secret,
          app_base_url: rawData.app_base_url || defaultSettings.app_base_url,
          admin_email: rawData.admin_email || defaultSettings.admin_email,

          clarity_project_id:
            rawData.clarity_project_id || defaultSettings.clarity_project_id,
          yandex_webmaster_key:
            rawData.yandex_webmaster_key ||
            defaultSettings.yandex_webmaster_key,
          bing_webmaster_key:
            rawData.bing_webmaster_key || defaultSettings.bing_webmaster_key,
          indexnow_api_key:
            rawData.indexnow_api_key || defaultSettings.indexnow_api_key,

          behold_url: rawData.behold_url || defaultSettings.behold_url,

          featurable_widget_id:
            rawData.featurable_widget_id ||
            defaultSettings.featurable_widget_id,

          google_ads_id: rawData.google_ads_id || defaultSettings.google_ads_id,
          google_ads_purchase_label:
            rawData.google_ads_purchase_label ||
            defaultSettings.google_ads_purchase_label,
          google_ads_lead_label:
            rawData.google_ads_lead_label ||
            defaultSettings.google_ads_lead_label,
          google_ads_begin_checkout_label:
            rawData.google_ads_begin_checkout_label ||
            defaultSettings.google_ads_begin_checkout_label,
          google_ads_customer_id:
            rawData.google_ads_customer_id ||
            defaultSettings.google_ads_customer_id,
          google_ads_webhook_key:
            rawData.google_ads_webhook_key ||
            defaultSettings.google_ads_webhook_key,

          marketing_drip_enabled:
            typeof rawData.marketing_drip_enabled === "boolean"
              ? rawData.marketing_drip_enabled
              : defaultSettings.marketing_drip_enabled,
          booking_recovery_drip_enabled:
            typeof rawData.booking_recovery_drip_enabled === "boolean"
              ? rawData.booking_recovery_drip_enabled
              : defaultSettings.booking_recovery_drip_enabled,
        };
      } catch (_e) {
        return defaultSettings;
      }
    },
    ["site-settings"],
    { tags: ["site-settings"], revalidate: 3600 },
  ),

  /**
   * Strict allowlist for SiteSettings before serializing from Server Components
   * to Client Components via RSC props. Never exposes server secret keys,
   * tokens, admin fields, or unneeded translations.
   */
  toPublicSettings(
    settings: SiteSettings,
    locale?: string,
  ): PublicSiteSettings {
    return {
      contact_email: settings.contact_email,
      contact_phone: settings.contact_phone,
      whatsapp_number: settings.whatsapp_number,
      instagram_url: settings.instagram_url,
      facebook_url: settings.facebook_url,
      youtube_url: settings.youtube_url,
      tiktok_url: settings.tiktok_url,
      logo_url: settings.logo_url,
      logo_dark_url: settings.logo_dark_url,
      favicon_url: settings.favicon_url,
      address: pickLocalizedMap(settings.address, locale),
      working_hours: pickLocalizedMap(settings.working_hours, locale),
      site_name: settings.site_name,
      site_description: pickLocalizedMap(settings.site_description, locale),
      default_og_image_url: settings.default_og_image_url,
      organization_name: settings.organization_name,
      organization_founding_date: settings.organization_founding_date,
      founder_name: settings.founder_name,
      founder_image_url: settings.founder_image_url,
      theme_color: settings.theme_color,
      color_mode: settings.color_mode,
      app_base_url: settings.app_base_url,
    };
  },

  /**
   * Helper to resolve translatable fields explicitly.
   */
  resolveTranslatable(
    field: Record<string, string>,
    locale: string,
    fallbackLocale = "en",
  ): string {
    if (!field) return "";
    return (
      field[locale] || field[fallbackLocale] || Object.values(field)[0] || ""
    );
  },
};
