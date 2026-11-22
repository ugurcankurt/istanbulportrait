import { type NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  return NextResponse.redirect(
    new URL("/.well-known/ai-catalog.json", request.url),
    308,
  );
}
