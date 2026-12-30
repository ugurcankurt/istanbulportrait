import { type NextRequest, NextResponse } from "next/server";
import { canAccessBooking, getServerUser } from "@/lib/auth-server";
import { extractPhotosCount } from "@/lib/features-parser";
import {
  findOrCreateDriveSubfolder,
  getGalleryFilesGrouped,
  moveFilesToFolder,
} from "@/lib/google-drive";
import {
  createServerSupabaseAdminClient,
  createServerSupabaseClient,
} from "@/lib/supabase/server";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ bookingId: string }> },
) {
  try {
    const user = await getServerUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const resolvedParams = await params;
    const { bookingId } = resolvedParams;
    const body = await request.json();
    const rawFileIds = body?.fileIds;

    if (!Array.isArray(rawFileIds) || rawFileIds.length === 0) {
      return NextResponse.json({ error: "No files selected" }, { status: 400 });
    }

    // Deduplicate and sanitize submitted file IDs
    const fileIds = Array.from(
      new Set(
        rawFileIds
          .filter((id): id is string => typeof id === "string")
          .map((id) => id.trim())
          .filter(Boolean),
      ),
    );

    if (fileIds.length === 0) {
      return NextResponse.json({ error: "No files selected" }, { status: 400 });
    }

    const supabase = await createServerSupabaseClient();

    // 1. Verify the booking belongs to the current user (by user_id, email, or admin)
    const { data: booking, error: bookingError } = await supabase
      .from("bookings")
      .select("*")
      .eq("id", bookingId)
      .single();

    if (bookingError || !booking) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    if (!(await canAccessBooking(user, booking))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (!booking.drive_folder_id) {
      return NextResponse.json(
        { error: "No drive folder linked" },
        { status: 400 },
      );
    }

    if (booking.selection_status === "completed") {
      return NextResponse.json(
        { error: "Selection already completed" },
        { status: 409 },
      );
    }

    // 2. Validate max selections
    let maxSelections = 15;
    if (booking.package_id) {
      const isUUID =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          booking.package_id,
        );
      const { data: pkgData } = await supabase
        .from("packages")
        .select("features")
        .eq(isUUID ? "id" : "slug", booking.package_id)
        .single();
      const featuresObj = (pkgData as any)?.features || {};
      const featuresList =
        featuresObj.en || featuresObj.ru || Object.values(featuresObj)[0];
      if (Array.isArray(featuresList) && featuresList.length > 0) {
        maxSelections = extractPhotosCount(featuresList);
      }
    }

    if (fileIds.length > maxSelections) {
      return NextResponse.json(
        { error: `Cannot select more than ${maxSelections} photos` },
        { status: 400 },
      );
    }

    // 3. IDOR Guard: verify EVERY submitted fileId actually resides in this booking's Drive root folder
    const groupedFiles = await getGalleryFilesGrouped(booking.drive_folder_id);
    const allowedRawIds = new Set(
      (groupedFiles.raw || [])
        .map((f: { id?: string }) => f.id)
        .filter(Boolean),
    );
    const unauthorizedFile = fileIds.find((id) => !allowedRawIds.has(id));
    if (unauthorizedFile) {
      return NextResponse.json(
        { error: "One or more selected files do not belong to this gallery" },
        { status: 403 },
      );
    }

    // 4. Atomic claim on selection_status to prevent concurrent double-submit race conditions
    const adminSupabase = await createServerSupabaseAdminClient();
    const { data: claimedBooking, error: claimError } = await adminSupabase
      .from("bookings")
      .update({ selection_status: "completed" })
      .eq("id", bookingId)
      .or("selection_status.is.null,selection_status.neq.completed")
      .select("id")
      .maybeSingle();

    if (claimError || !claimedBooking) {
      return NextResponse.json(
        { error: "Selection already completed or in progress" },
        { status: 409 },
      );
    }

    // 5. Find or create the "edited" folder and move verified files into it
    try {
      const editedFolder = await findOrCreateDriveSubfolder(
        "edited",
        booking.drive_folder_id,
      );
      if (!editedFolder?.id) {
        throw new Error("Failed to resolve edited folder in Google Drive");
      }

      await moveFilesToFolder(
        fileIds,
        editedFolder.id,
        booking.drive_folder_id,
      );
    } catch (driveError) {
      // Roll back selection_status so the customer can retry cleanly
      await adminSupabase
        .from("bookings")
        .update({ selection_status: "pending" })
        .eq("id", bookingId);
      throw driveError;
    }

    // 6. Send Email Notification to Admin
    try {
      const { settingsService } = await import("@/lib/settings-service");
      const { sendAdminSelectionNotificationEmail } = await import(
        "@/lib/resend"
      );
      const settings = await settingsService.getSettings();
      await sendAdminSelectionNotificationEmail(
        booking,
        fileIds.length,
        settings,
      );
    } catch (emailError) {
      console.error(
        "Failed to send admin selection notification email:",
        emailError,
      );
    }

    return NextResponse.json({
      success: true,
      message: "Files successfully moved for editing.",
    });
  } catch (error: any) {
    console.error("Gallery selection error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to submit selections" },
      { status: 500 },
    );
  }
}
