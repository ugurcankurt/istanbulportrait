import { type NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { settingsService } from "@/lib/settings-service";

export const runtime = "nodejs";
export const revalidate = 86400;

const SUPABASE_STORAGE_BASE = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? `${process.env.NEXT_PUBLIC_SUPABASE_URL.replace(/\/$/, "")}/storage/v1/object/public`
  : "https://xfntnamwfnqjgqmyxwfz.supabase.co/storage/v1/object/public";

export async function GET(request: NextRequest) {
  try {
    const settings = await settingsService.getSettings();
    const sourceIcon = settings.favicon_url || settings.logo_url;

    if (sourceIcon) {
      let targetUrl: string | null = null;
      if (sourceIcon.startsWith("/storage/")) {
        const rel = sourceIcon.slice("/storage/".length);
        if (!rel.includes("..")) {
          targetUrl = `${SUPABASE_STORAGE_BASE}/${rel}`;
        }
      } else {
        try {
          const base = settings.app_base_url || new URL(request.url).origin;
          const resolved = new URL(sourceIcon, base);
          if (resolved.protocol === "https:" || resolved.protocol === "http:") {
            targetUrl = resolved.toString();
          }
        } catch {
          targetUrl = null;
        }
      }

      if (targetUrl) {
        const res = await fetch(targetUrl);
        if (res.ok) {
          const inputBuffer = Buffer.from(await res.arrayBuffer());
          const pngBuffer = await sharp(inputBuffer)
            .resize(180, 180, {
              fit: "contain",
              background: { r: 250, g: 248, b: 245, alpha: 1 },
            })
            .png()
            .toBuffer();

          return new NextResponse(new Uint8Array(pngBuffer), {
            status: 200,
            headers: {
              "Content-Type": "image/png",
              "Cache-Control":
                "public, max-age=604800, s-maxage=604800, stale-while-revalidate=86400",
              "X-Content-Type-Options": "nosniff",
            },
          });
        }
      }
    }
  } catch {
    // Fall through to generated brand fallback icon
  }

  const fallbackPng = await sharp({
    create: {
      width: 180,
      height: 180,
      channels: 4,
      background: { r: 22, g: 20, b: 18, alpha: 1 },
    },
  })
    .png()
    .toBuffer();

  return new NextResponse(new Uint8Array(fallbackPng), {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=86400",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
