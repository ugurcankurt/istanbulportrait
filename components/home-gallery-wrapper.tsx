import dynamic from "next/dynamic";

const GallerySection = dynamic(() =>
  import("./gallery-section").then((mod) => mod.GallerySection),
);

import type { PackageDB } from "@/lib/packages-service";

export async function HomeGalleryWrapper({
  locale = "en",
  header,
  packages = [],
}: {
  locale?: string;
  header?: React.ReactNode;
  packages?: PackageDB[];
} = {}) {
  // Keep homepage gallery strictly Istanbul-focused and capped at 12 curated photos on the server
  // to avoid serializing 100+ unused image objects into the RSC HTML payload.
  const seen = new Set<string>();
  const galleryImages: Array<{
    id: string;
    src: string;
    alt: string;
    category: string;
  }> = [];

  const istanbulPackages = packages.filter(
    (pkg) => !pkg.slug.toLowerCase().includes("cappadocia"),
  );

  const altCopyByLocale: Record<
    string,
    { portfolio: string; photoshoot: string }
  > = {
    en: {
      portfolio: "Istanbul Photographer Portfolio",
      photoshoot: "Photoshoot in Istanbul",
    },
    tr: {
      portfolio: "İstanbul Fotoğrafçısı Portföyü",
      photoshoot: "İstanbul Fotoğraf Çekimi",
    },
    de: {
      portfolio: "Istanbul Fotograf Portfolio",
      photoshoot: "Fotoshooting in Istanbul",
    },
    fr: {
      portfolio: "Portfolio Photographe à Istanbul",
      photoshoot: "Séance Photo à Istanbul",
    },
    es: {
      portfolio: "Portafolio Fotógrafo en Estambul",
      photoshoot: "Sesión de Fotos en Estambul",
    },
    ru: {
      portfolio: "Портфолио фотографа в Стамбуле",
      photoshoot: "Фотосессия в Стамбуле",
    },
    ar: {
      portfolio: "معرض مصور في إسطنبول",
      photoshoot: "جلسة تصوير في إسطنبول",
    },
    ro: {
      portfolio: "Portofoliu Fotograf Istanbul",
      photoshoot: "Ședință Foto în Istanbul",
    },
    zh: {
      portfolio: "伊斯坦布尔摄影师作品集",
      photoshoot: "伊斯坦布尔旅拍写真",
    },
  };
  const altCopy = altCopyByLocale[locale] || altCopyByLocale.en;

  // First pass: 1 cover photo per active Istanbul package for broad visual variety
  for (const pkg of istanbulPackages) {
    if (galleryImages.length >= 12) break;
    const packageTitle = pkg.title[locale] || pkg.title.en || pkg.slug;
    if (pkg.cover_image && !seen.has(pkg.cover_image)) {
      seen.add(pkg.cover_image);
      galleryImages.push({
        id: `${pkg.slug}-cover`,
        src: pkg.cover_image,
        alt: `${packageTitle} — ${altCopy.portfolio}`,
        category: pkg.slug,
      });
    }
  }

  // Second pass: top up to 12 photos with best gallery highlights (rooftops & landmarks first)
  for (const pkg of istanbulPackages) {
    if (galleryImages.length >= 12) break;
    const packageTitle = pkg.title[locale] || pkg.title.en || pkg.slug;
    if (Array.isArray(pkg.gallery_images)) {
      for (const [idx, src] of pkg.gallery_images.entries()) {
        if (galleryImages.length >= 12) break;
        if (src && !seen.has(src)) {
          seen.add(src);
          galleryImages.push({
            id: `${pkg.slug}-gallery-${idx}`,
            src,
            alt: `${packageTitle} — ${altCopy.photoshoot}`,
            category: pkg.slug,
          });
          break; // 1 extra per package before cycling
        }
      }
    }
  }

  return <GallerySection header={header} images={galleryImages} />;
}
