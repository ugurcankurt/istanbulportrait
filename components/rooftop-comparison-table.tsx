import { ArrowRight, Check, Minus } from "lucide-react";
import NextLink from "next/link";
import type { DiscountDB } from "@/lib/discount-service";
import type { PackageDB } from "@/lib/packages-service";
import { calculateDiscountedPrice } from "@/lib/pricing";
import { generateNativeSlug } from "@/lib/slug-generator";

interface RooftopComparisonTableProps {
  packages: PackageDB[];
  activeDiscounts?: DiscountDB[] | null;
  locale: string;
  parentSegment: string;
  currentPackageSlug?: string;
}

const ROOFTOP_SLUGS = [
  "private-rooftop-photoshoot-with-bosphorus-views",
  "flying-dress-rooftop-photoshoot",
  "rooftop-swing-photoshoot",
  "surprise-rooftop-marriage-proposal-in-istanbul",
] as const;

interface RooftopRowMeta {
  photos: string;
  rawPhotos: boolean;
  flyingDress: string;
  reels: string;
  rooftopFee: string;
  bestFor: { en: string; tr: string };
}

const ROOFTOP_META: Record<string, RooftopRowMeta> = {
  "private-rooftop-photoshoot-with-bosphorus-views": {
    photos: "20 Edited",
    rawPhotos: false,
    flyingDress: "Optional add-on",
    reels: "Optional add-on",
    rooftopFee: "Included (No hidden fee)",
    bestFor: {
      en: "Classic Bosphorus & skyline portraits",
      tr: "Klasik Boğaz ve silüet portreleri",
    },
  },
  "flying-dress-rooftop-photoshoot": {
    photos: "10 Edited + All Raw",
    rawPhotos: true,
    flyingDress: "1 Dress Included",
    reels: "1 Reel Included",
    rooftopFee: "Included (No hidden fee)",
    bestFor: {
      en: "Most booked flying dress experience",
      tr: "En çok tercih edilen uçan elbise çekimi",
    },
  },
  "rooftop-swing-photoshoot": {
    photos: "20 Edited + All Raw",
    rawPhotos: true,
    flyingDress: "1 Dress Included",
    reels: "2 Reels Included",
    rooftopFee: "Included (No hidden fee)",
    bestFor: {
      en: "Iconic swing + flying dress + 2 Reels",
      tr: "İkonik salıncak + uçan elbise + 2 Reels",
    },
  },
  "surprise-rooftop-marriage-proposal-in-istanbul": {
    photos: "25 Edited",
    rawPhotos: false,
    flyingDress: "Rose Bouquet Included",
    reels: "1 Proposal Reel",
    rooftopFee: "Private Terrace Included",
    bestFor: {
      en: "Private surprise engagement & celebration",
      tr: "Özel terasta sürpriz evlilik teklifi",
    },
  },
};

export function RooftopComparisonTable({
  packages,
  activeDiscounts,
  locale,
  parentSegment,
  currentPackageSlug,
}: RooftopComparisonTableProps) {
  const rooftopPackages = ROOFTOP_SLUGS.map((slug) =>
    packages.find((p) => p.slug === slug),
  ).filter((p): p is PackageDB => Boolean(p));

  if (rooftopPackages.length < 2) return null;

  const isTr = locale === "tr";

  const heading = isTr
    ? "İstanbul Rooftop Fotoğraf Çekimi Paket Karşılaştırması (2026)"
    : "Compare Istanbul Rooftop Photoshoot Packages (2026)";
  const subheading = isTr
    ? "Tüm teras paketlerimizde Süleymaniye özel çatı stüdyosu giriş ücreti dahildir — kapıda gizli €55–€75 ekstra ücret yoktur."
    : "Every rooftop session includes exclusive private Süleymaniye terrace access with panoramic Bosphorus & Golden Horn views — zero hidden €55–€75 door fees.";

  return (
    <section
      id="compare-istanbul-rooftop-photoshoot-packages"
      aria-labelledby="rooftop-comparison-heading"
      className="py-10 sm:py-14 border-t border-border/40 bg-muted/10"
    >
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mb-6 sm:mb-8">
          <h2
            id="rooftop-comparison-heading"
            className="text-2xl sm:text-3xl md:text-4xl font-serif font-normal tracking-tight leading-tight mb-2 sm:mb-3 text-foreground"
          >
            {heading}
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground font-light leading-relaxed">
            {subheading}
          </p>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-border/60 bg-background shadow-sm">
          <table className="w-full min-w-[760px] text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-border/60 bg-muted/30 text-xs uppercase tracking-wider text-muted-foreground">
                <th className="py-3.5 px-4 font-semibold">
                  {isTr ? "Rooftop Paketi" : "Rooftop Package"}
                </th>
                <th className="py-3.5 px-4 font-semibold">
                  {isTr ? "Fiyat (EUR)" : "Price (EUR)"}
                </th>
                <th className="py-3.5 px-4 font-semibold">
                  {isTr ? "Süre" : "Duration"}
                </th>
                <th className="py-3.5 px-4 font-semibold">
                  {isTr ? "Fotoğraflar" : "Photos"}
                </th>
                <th className="py-3.5 px-4 font-semibold">
                  {isTr ? "Uçan Elbise / Ekstra" : "Flying Dress / Prop"}
                </th>
                <th className="py-3.5 px-4 font-semibold">Reels</th>
                <th className="py-3.5 px-4 font-semibold">
                  {isTr ? "Teras Giriş Ücreti" : "Rooftop Access Fee"}
                </th>
                <th className="py-3.5 px-4 font-semibold text-right">
                  {isTr ? "İncele" : "Details"}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {rooftopPackages.map((pkg) => {
                const title = pkg.title?.[locale] || pkg.title?.en || pkg.slug;
                const duration =
                  pkg.duration?.[locale] || pkg.duration?.en || "30 Min";
                const pricing = calculateDiscountedPrice(
                  pkg.price,
                  activeDiscounts ?? null,
                );
                const meta = ROOFTOP_META[pkg.slug];
                const localizedTitle = pkg.title?.[locale];
                const pkgSegment = localizedTitle
                  ? generateNativeSlug(localizedTitle) || pkg.slug
                  : pkg.slug;
                const href = `/${locale}/${parentSegment}/${pkgSegment}`;
                const isCurrent = pkg.slug === currentPackageSlug;

                return (
                  <tr
                    key={pkg.id}
                    className={
                      isCurrent
                        ? "bg-primary/[0.04] font-medium"
                        : "hover:bg-muted/20 transition-colors"
                    }
                  >
                    <td className="py-4 px-4">
                      <div className="flex flex-col gap-0.5">
                        <NextLink
                          href={href}
                          className="font-serif text-base text-foreground hover:text-primary transition-colors"
                        >
                          {title}
                        </NextLink>
                        {meta && (
                          <span className="text-xs text-muted-foreground font-light">
                            {isTr ? meta.bestFor.tr : meta.bestFor.en}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-4 px-4 whitespace-nowrap">
                      <div className="flex flex-col">
                        <span className="text-base font-semibold text-primary">
                          €{pricing.isDiscounted ? pricing.price : pkg.price}
                          <span className="text-[11px] font-normal text-muted-foreground ml-1">
                            {pkg.is_per_person
                              ? isTr
                                ? "/ kişi"
                                : "/ person"
                              : isTr
                                ? "/ çift"
                                : "/ couple"}
                          </span>
                        </span>
                        {pricing.isDiscounted && (
                          <span className="text-xs text-muted-foreground line-through">
                            €{pkg.price}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-4 px-4 whitespace-nowrap text-muted-foreground">
                      {duration}
                    </td>
                    <td className="py-4 px-4 whitespace-nowrap text-foreground">
                      {meta?.photos || "20 Edited"}
                    </td>
                    <td className="py-4 px-4 whitespace-nowrap text-muted-foreground">
                      {meta?.flyingDress === "Optional add-on" ? (
                        <span className="inline-flex items-center gap-1 text-muted-foreground">
                          <Minus className="h-3.5 w-3.5" />
                          {meta.flyingDress}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-foreground">
                          <Check className="h-3.5 w-3.5 text-primary shrink-0" />
                          {meta?.flyingDress}
                        </span>
                      )}
                    </td>
                    <td className="py-4 px-4 whitespace-nowrap text-muted-foreground">
                      {meta?.reels}
                    </td>
                    <td className="py-4 px-4 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-medium text-xs">
                        <Check className="h-3.5 w-3.5 shrink-0" />
                        {meta?.rooftopFee || "Included"}
                      </span>
                    </td>
                    <td className="py-4 px-4 text-right whitespace-nowrap">
                      {isCurrent ? (
                        <span className="text-xs uppercase tracking-wider font-semibold text-primary">
                          {isTr ? "Seçili Paket" : "Viewing"}
                        </span>
                      ) : (
                        <NextLink
                          href={href}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline underline-offset-4"
                        >
                          <span>{isTr ? "Detaylar" : "View"}</span>
                          <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                        </NextLink>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
