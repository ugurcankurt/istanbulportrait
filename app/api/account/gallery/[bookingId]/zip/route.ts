import { PassThrough } from "node:stream";
import { ZipArchive } from "archiver";
import { type NextRequest, NextResponse } from "next/server";
import { canAccessBooking, getServerUser } from "@/lib/auth-server";
import { getFileStream, getGalleryFilesGrouped } from "@/lib/google-drive";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 300;

const ALLOWED_TABS = new Set(["raw", "selected", "final"] as const);
type GalleryTab = "raw" | "selected" | "final";

function nodeStreamToWebStream(
  nodeStream: NodeJS.ReadableStream,
): ReadableStream {
  return new ReadableStream({
    start(controller) {
      nodeStream.on("data", (chunk) => controller.enqueue(chunk));
      nodeStream.on("end", () => controller.close());
      nodeStream.on("error", (err) => controller.error(err));
    },
    cancel() {
      if ("destroy" in nodeStream) {
        (nodeStream as { destroy: () => void }).destroy();
      }
    },
  });
}

function sanitizeZipEntryName(rawName: string, fallbackIndex: number): string {
  const base = rawName.split(/[/\\]/).pop() || `photo_${fallbackIndex + 1}.jpg`;
  return (
    base.replace(/[\r\n"]/g, "").trim() || `photo_${fallbackIndex + 1}.jpg`
  );
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ bookingId: string }> },
) {
  try {
    const user = await getServerUser();
    if (!user) return new NextResponse("Unauthorized", { status: 401 });

    const resolvedParams = await params;
    const { bookingId } = resolvedParams;

    const supabase = await createServerSupabaseClient();
    const { data: booking } = await supabase
      .from("bookings")
      .select("id, user_id, user_email, drive_folder_id")
      .eq("id", bookingId)
      .single();

    if (!booking || !(await canAccessBooking(user, booking))) {
      return new NextResponse("Forbidden", { status: 403 });
    }

    if (!booking.drive_folder_id) {
      return new NextResponse("No gallery folder found", { status: 404 });
    }

    let rawTab = "raw";
    const contentType = request.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      const body = await request.json();
      if (typeof body?.tabName === "string") rawTab = body.tabName;
    } else {
      const formData = await request.formData();
      const tabVal = formData.get("tabName");
      if (typeof tabVal === "string") rawTab = tabVal;
    }

    const tabName: GalleryTab = ALLOWED_TABS.has(rawTab as GalleryTab)
      ? (rawTab as GalleryTab)
      : "raw";

    // Authoritative server-side Drive lookup prevents IDOR via spoofed client file IDs
    const groupedFiles = await getGalleryFilesGrouped(booking.drive_folder_id);
    const serverFiles: Array<{ id?: string | null; name?: string | null }> =
      tabName === "final"
        ? groupedFiles.final
        : tabName === "selected"
          ? groupedFiles.selected
          : groupedFiles.raw;

    const validFiles = serverFiles.filter(
      (f): f is { id: string; name?: string | null } => Boolean(f.id),
    );

    if (validFiles.length === 0) {
      return new NextResponse("No files available in this tab", {
        status: 404,
      });
    }

    // Level 0 compression because images are already compressed (JPEG/PNG/RAW)
    // and we want maximum streaming speed
    const archive = new ZipArchive({ zlib: { level: 0 } });
    const passThrough = new PassThrough();

    archive.on("error", (err) => {
      console.error("Archive stream error:", err);
      passThrough.destroy(err);
    });

    archive.pipe(passThrough);

    const webStream = nodeStreamToWebStream(passThrough);

    // Stream verified Drive files sequentially into the ZIP archive
    (async () => {
      try {
        const usedNames = new Map<string, number>();
        for (let i = 0; i < validFiles.length; i++) {
          const file = validFiles[i];
          const baseName = sanitizeZipEntryName(file.name || "", i);
          const seenCount = usedNames.get(baseName) || 0;
          usedNames.set(baseName, seenCount + 1);
          const entryName =
            seenCount === 0
              ? baseName
              : baseName.replace(/(\.[^/.]+)?$/, `_${seenCount}$1`);

          const { stream } = await getFileStream(file.id);
          archive.append(stream as any, { name: entryName });
        }
        await archive.finalize();
      } catch (err) {
        console.error("Error building zip:", err);
        archive.abort();
        passThrough.destroy(
          err instanceof Error ? err : new Error("ZIP streaming failed"),
        );
      }
    })();

    return new NextResponse(webStream, {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="istanbulportrait_${tabName}_photos.zip"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  } catch (error) {
    console.error("ZIP creation error:", error);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}
