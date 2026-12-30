import { NextResponse } from "next/server";
import { routing } from "@/i18n/routing";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const SUPPORTED_LOCALES = new Set<string>(routing.locales);

function resolveRedirectLocale(request: Request): string {
  const referer = request.headers.get("referer");
  if (referer) {
    try {
      const pathSeg = new URL(referer).pathname.split("/")[1]?.toLowerCase();
      if (pathSeg && SUPPORTED_LOCALES.has(pathSeg)) {
        return pathSeg;
      }
    } catch {
      // Ignore malformed referer
    }
  }
  return "en";
}

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  await supabase.auth.signOut();

  const locale = resolveRedirectLocale(request);
  return NextResponse.redirect(
    new URL(`/${locale}/account/login`, request.url),
    { status: 303 },
  );
}
