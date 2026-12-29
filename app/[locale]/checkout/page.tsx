import { Suspense } from "react";
import { CheckoutForm } from "@/components/checkout-form";
import { Skeleton } from "@/components/ui/skeleton";
import { addonsService } from "@/lib/addons-service";
import { getLocalizedPaths } from "@/lib/localized-url";
import {
  getCachedActiveDiscounts,
  getCachedActivePackages,
  getCachedTimeSurcharges,
} from "@/lib/public-cache";
import { settingsService } from "@/lib/settings-service";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  const { getTranslations } = await import("next-intl/server");
  const { settingsService } = await import("@/lib/settings-service");
  const [settings, t] = await Promise.all([
    settingsService.getSettings(),
    getTranslations({ locale, namespace: "checkout" }),
  ]);

  const baseUrl = settings.app_base_url || "https://istanbulportrait.com";
  const paths = getLocalizedPaths("/checkout", baseUrl);

  return {
    title: t("title"),
    description: t("description"),
    alternates: {
      canonical: paths.canonical(locale),
    },
    robots: {
      index: false,
      follow: true,
    },
  };
}

function CheckoutSkeleton() {
  return (
    <div className="fixed inset-0 z-[9999] flex flex-col bg-background overflow-hidden">
      {/* Mini header skeleton matching CheckoutForm header */}
      <div className="shrink-0 flex items-center justify-between px-4 py-3 pt-[calc(0.75rem+env(safe-area-inset-top))] border-b bg-background/95">
        <Skeleton className="h-5 w-16" />
        <Skeleton className="h-5 w-36" />
        <Skeleton className="h-5 w-16" />
      </div>
      {/* Content skeleton matching max-w-lg layout */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        <div className="max-w-lg mx-auto space-y-3">
          <Skeleton className="h-28 w-full rounded-2xl" />
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-20 w-full rounded-2xl" />
          <Skeleton className="h-12 w-full rounded-xl mt-4" />
        </div>
      </div>
    </div>
  );
}

export default async function CheckoutPage() {
  const [timeSurcharges, allAddons, activeDiscounts, activePackages, settings] =
    await Promise.all([
      getCachedTimeSurcharges(),
      addonsService.getAllAddonsAdmin(),
      getCachedActiveDiscounts(),
      getCachedActivePackages(),
      settingsService.getSettings(),
    ]);

  const activeAddons = (allAddons || []).filter((addon) => addon.is_active);

  return (
    <Suspense fallback={<CheckoutSkeleton />}>
      <CheckoutForm
        timeSurcharges={timeSurcharges}
        availableAddons={activeAddons}
        activeDiscounts={activeDiscounts}
        packages={activePackages}
        contactEmail={settings.contact_email}
        contactPhone={settings.contact_phone}
      />
    </Suspense>
  );
}
