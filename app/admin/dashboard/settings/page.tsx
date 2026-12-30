"use client";

import { Copy, Mail, RefreshCcw, Save, Sparkles } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ThemeCustomizer } from "@/components/admin/theme-customizer";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { WebpImageUploader } from "@/components/ui/webp-image-uploader";
import { defaultSettings, type SiteSettings } from "@/lib/settings-service";

const SUPPORTED_LOCALES = ["en", "ru", "es", "de", "fr", "ro"];

export default function SettingsPage() {
  const [settings, setSettings] = useState<SiteSettings>(defaultSettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isTranslating, setTranslating] = useState(false);
  const [isSyncingCrm, setIsSyncingCrm] = useState(false);
  const [isSyncingIndexNow, setIsSyncingIndexNow] = useState(false);

  const handleIndexNowSync = async () => {
    setIsSyncingIndexNow(true);
    try {
      const res = await fetch("/api/admin/indexnow", { method: "POST" });
      const data = await res.json();

      if (res.ok && data.success) {
        toast.success(
          data.message || "Successfully submitted URLs to IndexNow!",
        );
      } else {
        toast.error(data.message || data.error || "IndexNow submission failed");
      }
    } catch (_err) {
      toast.error("Failed to connect to IndexNow API");
    } finally {
      setIsSyncingIndexNow(false);
    }
  };

  const handleMetaCrmSync = async () => {
    setIsSyncingCrm(true);
    try {
      const res = await fetch("/api/admin/meta-crm-sync", { method: "POST" });
      const data = await res.json();

      if (res.ok && data.success) {
        toast.success(`CRM Sync Complete! Sent ${data.sent} events.`);
      } else {
        toast.error(
          `CRM Sync failed: ${data.error_detail || data.message || "Unknown error"}`,
        );
      }
    } catch (_err) {
      toast.error("Failed to connect to CRM Sync API");
    } finally {
      setIsSyncingCrm(false);
    }
  };

  useEffect(() => {
    async function fetchSettings() {
      try {
        const response = await fetch("/api/admin/settings");
        if (response.ok) {
          const data = await response.json();
          // Merge fetched data with defaults to ensure all keys exist
          setSettings({ ...defaultSettings, ...data });
        }
      } catch (error) {
        console.error("Failed to load settings:", error);
        toast.error("Could not load site settings. Using defaults.");
      } finally {
        setLoading(false);
      }
    }
    fetchSettings();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const response = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });

      if (!response.ok) throw new Error("Failed to save settings");

      toast.success("Site settings have been successfully saved.");
    } catch (_error) {
      toast.error("There was an error updating your site settings.");
    } finally {
      setSaving(false);
    }
  };

  const handleQuickThemeSave = async (nextThemeColor: string) => {
    setSettings((prev) => ({ ...prev, theme_color: nextThemeColor }));
    try {
      const response = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme_color: nextThemeColor }),
      });

      if (!response.ok) throw new Error("Failed to update theme");

      toast.success(
        nextThemeColor === "christmas"
          ? "Christmas Season Mode activated and published!"
          : `Christmas Mode disabled. Restored "${nextThemeColor}" theme.`,
      );
    } catch (_error) {
      toast.error("Could not save seasonal theme setting.");
    }
  };

  const updateSetting = (key: keyof SiteSettings, value: any) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const updateTranslatable = (
    key: "address" | "working_hours" | "site_description",
    locale: string,
    value: string,
  ) => {
    setSettings((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        [locale]: value,
      },
    }));
  };

  const handleAutoTranslate = async () => {
    const enDescription = settings.site_description?.en || "";
    const enAddress = settings.address?.en || "";
    const enWorkingHours = settings.working_hours?.en || "";

    if (!settings.gemini_api_key) {
      toast.error(
        "Please configure your Gemini API Key in the settings first!",
      );
      return;
    }

    if (!enDescription && !enAddress && !enWorkingHours) {
      toast.error(
        "Please fill in the English (EN) fields first to use them as a source.",
      );
      return;
    }

    setTranslating(true);
    const translationToast = toast.loading("Translating using AI...");
    try {
      const res = await fetch("/api/admin/translate-settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          site_description: enDescription,
          address: enAddress,
          working_hours: enWorkingHours,
        }),
      });

      if (!res.ok) {
        throw new Error("Translation failed");
      }

      const rawData = await res.json();

      const newSettings = { ...settings };
      if (!newSettings.site_description) newSettings.site_description = {};
      if (!newSettings.address) newSettings.address = {};
      if (!newSettings.working_hours) newSettings.working_hours = {};

      const translations = rawData.translations || {};

      Object.keys(translations).forEach((loc) => {
        if (translations[loc].site_description)
          newSettings.site_description[loc] =
            translations[loc].site_description;
        if (translations[loc].address)
          newSettings.address[loc] = translations[loc].address;
        if (translations[loc].working_hours)
          newSettings.working_hours[loc] = translations[loc].working_hours;
      });

      setSettings(newSettings);
      toast.success("Translations generated! Click 'Save Changes' to apply.", {
        id: translationToast,
      });
    } catch (err: any) {
      console.error(err);
      toast.error("An error occurred during translation.", {
        id: translationToast,
      });
    } finally {
      setTranslating(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-[400px] items-center justify-center">
        <Spinner className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Site Settings</h1>
          <p className="text-muted-foreground">
            Manage global site configuration, API links, and logos.
          </p>
        </div>
        <Button onClick={handleSave} disabled={saving}>
          {saving ? (
            <Spinner className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Save className="w-4 h-4 mr-2" />
          )}
          Save Changes
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Appearance / Theme Customizer */}
        <div className="lg:col-span-2">
          <ThemeCustomizer
            themeColor={settings.theme_color}
            onThemeChange={(v) => updateSetting("theme_color", v)}
            colorMode={settings.color_mode}
            onColorModeChange={(v) => updateSetting("color_mode", v)}
            onQuickThemeSave={handleQuickThemeSave}
          />
        </div>

        {/* SEO & Brand Identity */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Global SEO & Schema Identity</CardTitle>
            <CardDescription>
              Master metadata for search engines, rich snippets, and social
              sharing.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Site Name (SEO Title Base)</Label>
                <Input
                  value={settings.site_name || ""}
                  onChange={(e) => updateSetting("site_name", e.target.value)}
                  placeholder="Istanbul Photo Session"
                />
              </div>
              <div className="space-y-2">
                <Label>Organization Legal Name (Schema)</Label>
                <Input
                  value={settings.organization_name || ""}
                  onChange={(e) =>
                    updateSetting("organization_name", e.target.value)
                  }
                  placeholder="Istanbul Portrait"
                />
              </div>
              <div className="space-y-2">
                <Label>Founder Name (Schema & About)</Label>
                <Input
                  value={settings.founder_name || ""}
                  onChange={(e) =>
                    updateSetting("founder_name", e.target.value)
                  }
                  placeholder="Uğur Cankurt"
                />
              </div>
              <div className="space-y-2">
                <Label>Founding Date</Label>
                <Input
                  type="date"
                  value={settings.organization_founding_date || ""}
                  onChange={(e) =>
                    updateSetting("organization_founding_date", e.target.value)
                  }
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 border-t pt-6 mt-4">
              <div className="space-y-4">
                <WebpImageUploader
                  label="Default Social Share Image (OG Image)"
                  description="Fallback image when a page is shared on social networks."
                  value={settings.default_og_image_url}
                  onChange={(v) => updateSetting("default_og_image_url", v)}
                  bucket="pages"
                  folder="site-assets"
                />
              </div>
              <div className="space-y-4">
                <WebpImageUploader
                  label="Founder Portrait"
                  description="Used inside Schema.org entity definitions."
                  value={settings.founder_image_url}
                  onChange={(v) => updateSetting("founder_image_url", v)}
                  bucket="pages"
                  folder="site-assets"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Core Assets */}
        <Card>
          <CardHeader>
            <CardTitle>Brand Assets</CardTitle>
            <CardDescription>
              Upload main logos and favicons. Auto-converted to .webp.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <WebpImageUploader
              label="Logo (Light Mode)"
              description="Used on white/light backgrounds."
              value={settings.logo_url}
              onChange={(v) => updateSetting("logo_url", v)}
              bucket="pages"
              folder="site-assets"
            />
            <div className="h-px bg-border my-6" />
            <WebpImageUploader
              label="Logo (Dark Mode)"
              description="Used on dark/black backgrounds."
              value={settings.logo_dark_url}
              onChange={(v) => updateSetting("logo_dark_url", v)}
              bucket="pages"
              folder="site-assets"
            />
            <div className="h-px bg-border my-6" />
            <WebpImageUploader
              label="Favicon"
              description="Small icon displayed in the browser tab."
              value={settings.favicon_url}
              onChange={(v) => updateSetting("favicon_url", v)}
              bucket="pages"
              folder="site-assets"
            />
          </CardContent>
        </Card>

        {/* Global Contact Infos */}
        <Card>
          <CardHeader>
            <CardTitle>Global Support Contact</CardTitle>
            <CardDescription>
              Primary communication channels shared globally.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Support Email</Label>
              <Input
                value={settings.contact_email}
                onChange={(e) => updateSetting("contact_email", e.target.value)}
                placeholder="info@yourdomain.com"
              />
            </div>
            <div className="space-y-2">
              <Label>Support Phone Number</Label>
              <Input
                value={settings.contact_phone}
                onChange={(e) => updateSetting("contact_phone", e.target.value)}
                placeholder="+905551234567"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Please include country code, e.g. +90
              </p>
            </div>
            <div className="space-y-2">
              <Label>WhatsApp Lead Number</Label>
              <Input
                value={settings.whatsapp_number}
                onChange={(e) =>
                  updateSetting("whatsapp_number", e.target.value)
                }
                placeholder="+905551234567"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Directs the WhatsApp Button. Please include full country code.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Localization specific configurations */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <CardTitle>Translatable Locale Specific Settings</CardTitle>
                <CardDescription>
                  Configure localized variants for textual globals like address.
                </CardDescription>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={handleAutoTranslate}
                disabled={isTranslating}
                className="w-fit"
              >
                {isTranslating ? (
                  <Spinner className="w-4 h-4 mr-2" />
                ) : (
                  <Sparkles className="w-4 h-4 mr-2 text-yellow-500" />
                )}
                Auto-Translate (AI)
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="en" className="w-full">
              <TabsList className="mb-4 flex-wrap pb-2 h-auto">
                {SUPPORTED_LOCALES.map((locale) => (
                  <TabsTrigger
                    key={locale}
                    value={locale}
                    className="uppercase"
                  >
                    {locale}
                  </TabsTrigger>
                ))}
              </TabsList>

              {SUPPORTED_LOCALES.map((locale) => (
                <TabsContent key={locale} value={locale} className="space-y-6">
                  <div className="space-y-2">
                    <Label>Global SEO Meta Description</Label>
                    <Textarea
                      value={settings.site_description?.[locale] || ""}
                      onChange={(e) =>
                        updateTranslatable(
                          "site_description",
                          locale,
                          e.target.value,
                        )
                      }
                      placeholder="Expert photographer in Istanbul for professional portrait and lifestyle photography sessions."
                      className="min-h-[80px]"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Local Full Address</Label>
                    <Textarea
                      value={settings.address?.[locale] || ""}
                      onChange={(e) =>
                        updateTranslatable("address", locale, e.target.value)
                      }
                      placeholder="Eminönü, Istanbul, Turkey"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Working Hours Message</Label>
                    <Input
                      value={settings.working_hours?.[locale] || ""}
                      onChange={(e) =>
                        updateTranslatable(
                          "working_hours",
                          locale,
                          e.target.value,
                        )
                      }
                      placeholder="Everyday: 06:00 - 22:00"
                    />
                  </div>
                </TabsContent>
              ))}
            </Tabs>
          </CardContent>
        </Card>

        {/* Social Media */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Social Media Links</CardTitle>
            <CardDescription>
              URLs attached to footers and quick navigations.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Instagram URL</Label>
              <Input
                value={settings.instagram_url || ""}
                onChange={(e) => updateSetting("instagram_url", e.target.value)}
                placeholder="https://instagram.com/..."
              />
            </div>
            <div className="space-y-2">
              <Label>Facebook URL</Label>
              <Input
                value={settings.facebook_url || ""}
                onChange={(e) => updateSetting("facebook_url", e.target.value)}
                placeholder="https://facebook.com/..."
              />
            </div>
            <div className="space-y-2">
              <Label>YouTube URL</Label>
              <Input
                value={settings.youtube_url || ""}
                onChange={(e) => updateSetting("youtube_url", e.target.value)}
                placeholder="https://youtube.com/..."
              />
            </div>
            <div className="space-y-2">
              <Label>TikTok URL</Label>
              <Input
                value={settings.tiktok_url || ""}
                onChange={(e) => updateSetting("tiktok_url", e.target.value)}
                placeholder="https://tiktok.com/..."
              />
            </div>
          </CardContent>
        </Card>

        {/* Developer & Tracking Configurations */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Developer & Tracking Configurations</CardTitle>
            <CardDescription>
              Bypass .env.local completely. Configure analytics and external
              APIs here.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Google Analytics ID</Label>
                <Input
                  value={settings.google_analytics_id || ""}
                  onChange={(e) =>
                    updateSetting("google_analytics_id", e.target.value)
                  }
                  placeholder="G-XXXXXXXXXX"
                />
              </div>
              <div className="space-y-2">
                <Label>Yandex Metrica ID</Label>
                <Input
                  value={settings.yandex_metrica_id || ""}
                  onChange={(e) =>
                    updateSetting("yandex_metrica_id", e.target.value)
                  }
                  placeholder="12345678"
                />
              </div>
              <div className="space-y-2">
                <Label>Gemini API Key (AI Translations)</Label>
                <Input
                  type="password"
                  value={settings.gemini_api_key || ""}
                  onChange={(e) =>
                    updateSetting("gemini_api_key", e.target.value)
                  }
                  placeholder="AIza..."
                />
                <p className="text-xs text-muted-foreground">
                  Get it from{" "}
                  <a
                    href="https://aistudio.google.com/app/apikey"
                    target="_blank"
                    className="text-primary hover:underline"
                    rel="noopener"
                  >
                    Google AI Studio
                  </a>
                </p>
              </div>
              <div className="space-y-2">
                <Label>Resend API Key</Label>
                <Input
                  type="password"
                  value={settings.resend_api_key || ""}
                  onChange={(e) =>
                    updateSetting("resend_api_key", e.target.value)
                  }
                  placeholder="re_xxxxxxxxxxxxxx"
                />
              </div>
              <div className="space-y-2">
                <Label>Resend Audience ID (Optional)</Label>
                <Input
                  value={settings.resend_audience_id || ""}
                  onChange={(e) =>
                    updateSetting("resend_audience_id", e.target.value)
                  }
                  placeholder="aud_xxxxxxxxxxxxx"
                />
              </div>
              <div className="space-y-2">
                <Label>Resend Webhook Signing Secret (Inbound)</Label>
                <Input
                  type="password"
                  value={settings.resend_webhook_secret || ""}
                  onChange={(e) =>
                    updateSetting("resend_webhook_secret", e.target.value)
                  }
                  placeholder="whsec_xxxxxxxxxxxxxx"
                />
                <p className="text-xs text-muted-foreground">
                  From Resend Dashboard → Webhooks (events:{" "}
                  <code>inbox.email.received</code> or{" "}
                  <code>email.received</code>).
                </p>
              </div>
              <div className="space-y-2">
                <Label>Resend Inbox ID (Optional)</Label>
                <Input
                  value={settings.resend_inbox_id || ""}
                  onChange={(e) =>
                    updateSetting("resend_inbox_id", e.target.value)
                  }
                  placeholder="inb_xxxxxxxxxxxxxx or info@istanbulportrait.com"
                />
              </div>
            </div>

            <div className="space-y-4">
              <div className="rounded-xl border border-border/70 bg-muted/20 p-4 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-primary" />
                    <span className="font-medium text-sm">
                      Resend Inbox AI Auto-Reply
                    </span>
                  </div>
                  <Link
                    href="/admin/dashboard/inbox"
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    Open Inbox AI →
                  </Link>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">
                    Webhook Endpoint URL
                  </Label>
                  <div className="flex gap-2">
                    <Input
                      readOnly
                      className="font-mono text-xs"
                      value={`${(settings.app_base_url || "https://istanbulportrait.com").replace(/\/+$/, "")}/api/webhooks/resend-inbound`}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label="Copy webhook URL"
                      onClick={() => {
                        const url = `${(settings.app_base_url || "https://istanbulportrait.com").replace(/\/+$/, "")}/api/webhooks/resend-inbound`;
                        navigator.clipboard.writeText(url);
                        toast.success("Webhook URL copied!");
                      }}
                    >
                      <Copy className="w-4 h-4" />
                    </Button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium">Enable AI Auto-Reply</p>
                    <p className="text-xs text-muted-foreground">
                      When off, incoming emails are still logged & drafted.
                    </p>
                  </div>
                  <Switch
                    checked={Boolean(settings.ai_auto_reply_enabled)}
                    onCheckedChange={(checked) =>
                      updateSetting("ai_auto_reply_enabled", Boolean(checked))
                    }
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Reply Mode</Label>
                    <Select
                      value={settings.ai_auto_reply_mode || "draft"}
                      onValueChange={(val) =>
                        updateSetting(
                          "ai_auto_reply_mode",
                          val === "auto" ? "auto" : "draft",
                        )
                      }
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="draft">
                          Draft Review (Safe)
                        </SelectItem>
                        <SelectItem value="auto">
                          Auto-Reply (Instant)
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Max Auto-Replies / 24h</Label>
                    <Input
                      type="number"
                      min={1}
                      max={20}
                      value={settings.ai_auto_reply_max_per_sender_24h || 3}
                      onChange={(e) =>
                        updateSetting(
                          "ai_auto_reply_max_per_sender_24h",
                          Math.max(
                            1,
                            Math.min(20, parseInt(e.target.value, 10) || 3),
                          ),
                        )
                      }
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium">
                      Email Admin on Escalations
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Alert admin email when a draft or human review is needed.
                    </p>
                  </div>
                  <Switch
                    checked={Boolean(settings.ai_auto_reply_notify_admin)}
                    onCheckedChange={(checked) =>
                      updateSetting(
                        "ai_auto_reply_notify_admin",
                        Boolean(checked),
                      )
                    }
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">
                    Custom AI Tone & Rules (Optional)
                  </Label>
                  <Textarea
                    className="text-xs h-20"
                    value={settings.ai_auto_reply_instructions || ""}
                    onChange={(e) =>
                      updateSetting(
                        "ai_auto_reply_instructions",
                        e.target.value,
                      )
                    }
                    placeholder="Example: Always mention sunrise shoots start at 06:30 and suggest WhatsApp for same-day bookings."
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Custom &lt;head&gt; Scripts</Label>
                <Textarea
                  className="font-mono text-xs h-24"
                  value={settings.custom_head_scripts || ""}
                  onChange={(e) =>
                    updateSetting("custom_head_scripts", e.target.value)
                  }
                  placeholder="<script>...</script>"
                />
                <p className="text-xs text-muted-foreground">
                  Injected directly inside the &lt;head&gt; tag.
                </p>
              </div>
              <div className="space-y-2">
                <Label>Custom &lt;body&gt; Scripts</Label>
                <Textarea
                  className="font-mono text-xs h-24"
                  value={settings.custom_body_scripts || ""}
                  onChange={(e) =>
                    updateSetting("custom_body_scripts", e.target.value)
                  }
                  placeholder="<script>...</script>"
                />
                <p className="text-xs text-muted-foreground">
                  Injected before the closing &lt;/body&gt; tag.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Meta / Facebook Integration */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Meta (Facebook) Tracking</CardTitle>
            <CardDescription>
              Configure Pixel, Conversions API, and Instagram authentication.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label>Facebook Pixel ID</Label>
              <Input
                value={settings.facebook_pixel_id || ""}
                onChange={(e) =>
                  updateSetting("facebook_pixel_id", e.target.value)
                }
                placeholder="Your Pixel ID"
              />
            </div>
            <div className="space-y-2">
              <Label>Facebook Dataset ID</Label>
              <Input
                value={settings.facebook_dataset_id || ""}
                onChange={(e) =>
                  updateSetting("facebook_dataset_id", e.target.value)
                }
                placeholder="Your Dataset ID"
              />
            </div>
            <div className="space-y-2">
              <Label>Conversions API Access Token</Label>
              <Input
                type="password"
                value={settings.facebook_access_token || ""}
                onChange={(e) =>
                  updateSetting("facebook_access_token", e.target.value)
                }
                placeholder="EAAR..."
              />
            </div>
            <div className="space-y-2">
              <Label>Webhook Verify Token</Label>
              <Input
                value={settings.facebook_verify_token || ""}
                onChange={(e) =>
                  updateSetting("facebook_verify_token", e.target.value)
                }
                placeholder="your_secret_verify_token"
              />
            </div>
            <div className="space-y-2">
              <Label>Instagram Account ID</Label>
              <Input
                value={settings.instagram_account_id || ""}
                onChange={(e) =>
                  updateSetting("instagram_account_id", e.target.value)
                }
                placeholder="1784..."
              />
            </div>
            <div className="space-y-2">
              <Label>Instagram Access Token</Label>
              <Input
                type="password"
                value={settings.instagram_access_token || ""}
                onChange={(e) =>
                  updateSetting("instagram_access_token", e.target.value)
                }
                placeholder="EAAR..."
              />
            </div>

            <div className="col-span-1 md:col-span-2 pt-4 flex flex-col md:flex-row gap-4 justify-between items-center border-t mt-2">
              <div className="text-sm text-muted-foreground">
                <strong className="block text-foreground">Meta CRM Sync</strong>
                Send historical confirmed bookings to Meta Conversions API to
                train Lookalike Audiences and resolve "Send CRM Event" warnings.
              </div>
              <Button
                variant="outline"
                onClick={handleMetaCrmSync}
                disabled={isSyncingCrm}
                className="whitespace-nowrap"
              >
                {isSyncingCrm ? (
                  <Spinner className="mr-2 h-4 w-4" />
                ) : (
                  <RefreshCcw className="mr-2 h-4 w-4" />
                )}
                Sync CRM Events
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Global Application Overrides */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Application Core Variables</CardTitle>
            <CardDescription>
              Main website routing variables and absolute backend URLs.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label>Absolute App URL</Label>
              <Input
                value={settings.app_base_url || ""}
                onChange={(e) => updateSetting("app_base_url", e.target.value)}
                placeholder="https://istanbulportrait.com"
              />
            </div>
            <div className="space-y-2">
              <Label>Admin Notification Email</Label>
              <Input
                value={settings.admin_email || ""}
                onChange={(e) => updateSetting("admin_email", e.target.value)}
                placeholder="info@istanbulportrait.com"
              />
            </div>
          </CardContent>
        </Card>

        {/* Webmasters & Web Tracking */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Webmasters & Tracking Extended</CardTitle>
            <CardDescription>
              Configure GA4 Measurement Protocol, Clarity, Bing, Indexnow.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label>GA4 Measurement Protocol Secret</Label>
              <Input
                type="password"
                value={settings.ga4_measurement_protocol_secret || ""}
                onChange={(e) =>
                  updateSetting(
                    "ga4_measurement_protocol_secret",
                    e.target.value,
                  )
                }
                placeholder="da0..."
              />
            </div>
            <div className="space-y-2">
              <Label>Clarity Project ID</Label>
              <Input
                value={settings.clarity_project_id || ""}
                onChange={(e) =>
                  updateSetting("clarity_project_id", e.target.value)
                }
                placeholder="tbm..."
              />
            </div>
            <div className="space-y-2">
              <Label>Yandex Webmaster Key</Label>
              <Input
                value={settings.yandex_webmaster_key || ""}
                onChange={(e) =>
                  updateSetting("yandex_webmaster_key", e.target.value)
                }
                placeholder="326..."
              />
            </div>
            <div className="space-y-2">
              <Label>Bing Webmaster Key</Label>
              <Input
                value={settings.bing_webmaster_key || ""}
                onChange={(e) =>
                  updateSetting("bing_webmaster_key", e.target.value)
                }
                placeholder="02D..."
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>IndexNow API Key</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isSyncingIndexNow || !settings.indexnow_api_key}
                  onClick={handleIndexNowSync}
                  className="h-7 text-xs"
                >
                  {isSyncingIndexNow && <Spinner className="w-3 h-3 mr-1" />}
                  Ping IndexNow (Bing/Yandex)
                </Button>
              </div>
              <Input
                value={settings.indexnow_api_key || ""}
                onChange={(e) =>
                  updateSetting("indexnow_api_key", e.target.value)
                }
                placeholder="74aa..."
              />
            </div>
          </CardContent>
        </Card>

        {/* Miscellaneous Integrations */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Other Integrations & Google Ads</CardTitle>
            <CardDescription>
              Featurable, Instagram Feed, and Google Ads Conversion Labels.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label>Behold URL (Instagram Feed)</Label>
              <Input
                value={settings.behold_url || ""}
                onChange={(e) => updateSetting("behold_url", e.target.value)}
                placeholder="https://feeds.behold.so/..."
              />
            </div>
            <div className="space-y-2">
              <Label>Featurable Widget ID</Label>
              <Input
                value={settings.featurable_widget_id || ""}
                onChange={(e) =>
                  updateSetting("featurable_widget_id", e.target.value)
                }
                placeholder="ce9..."
              />
            </div>
            <div className="space-y-2">
              <Label>Google Ads Tag ID (Conversion ID)</Label>
              <Input
                value={settings.google_ads_id || ""}
                onChange={(e) =>
                  updateSetting("google_ads_id", e.target.value.trim())
                }
                placeholder="AW-1007335227"
              />
              <p className="text-xs text-muted-foreground">
                Must start with AW- (e.g. AW-1007335227) for conversion
                tracking.
              </p>
            </div>
            <div className="space-y-2">
              <Label>Google Ads Customer ID</Label>
              <Input
                value={settings.google_ads_customer_id || ""}
                onChange={(e) =>
                  updateSetting("google_ads_customer_id", e.target.value)
                }
                placeholder="665-014-2504"
              />
            </div>
            <div className="space-y-2">
              <Label>Google Ads Purchase Conversion Label</Label>
              <Input
                value={settings.google_ads_purchase_label || ""}
                onChange={(e) =>
                  updateSetting("google_ads_purchase_label", e.target.value)
                }
                placeholder="ZK4UCPjl-YIdELvuquAD"
              />
            </div>
            <div className="space-y-2">
              <Label>Google Ads Lead Conversion Label</Label>
              <Input
                value={settings.google_ads_lead_label || ""}
                onChange={(e) =>
                  updateSetting("google_ads_lead_label", e.target.value)
                }
                placeholder="4POQCKTq3oEdELvuquAD"
              />
            </div>
            <div className="space-y-2">
              <Label>Google Ads Begin Checkout Conversion Label</Label>
              <Input
                value={settings.google_ads_begin_checkout_label || ""}
                onChange={(e) =>
                  updateSetting(
                    "google_ads_begin_checkout_label",
                    e.target.value,
                  )
                }
                placeholder="Z6sfCJew3YEdELvuquAD"
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Footer safe margin */}
      <div className="h-10 w-full" />
    </div>
  );
}
