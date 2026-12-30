import { type NextRequest, NextResponse } from "next/server";
import { canAccessBooking, getServerUser } from "@/lib/auth-server";
import { signDriveToken } from "@/lib/booking-token";
import { extractPhotosCount } from "@/lib/features-parser";
import { getGalleryFilesGrouped } from "@/lib/google-drive";
import {
  createServerSupabaseAdminClient,
  createServerSupabaseClient,
} from "@/lib/supabase/server";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ bookingId: string }> },
) {
  try {
    const user = await getServerUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const resolvedParams = await params;
    const { bookingId } = resolvedParams;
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

    // Self-heal legacy bookings created with null user_id when accessed by the verified email owner
    if (
      !booking.user_id &&
      booking.user_email &&
      user.email &&
      booking.user_email.trim().toLowerCase() ===
        user.email.trim().toLowerCase()
    ) {
      const adminSupabase = await createServerSupabaseAdminClient();
      await adminSupabase
        .from("bookings")
        .update({ user_id: user.id })
        .eq("id", bookingId)
        .is("user_id", null);
    }

    // Determine max selections based on the package features
    let maxSelections = 15; // default fallback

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

    if (!booking.drive_folder_id) {
      return NextResponse.json({
        files: [],
        maxSelections,
        selectionStatus: booking.selection_status || "pending",
      });
    }

    // 2. Fetch files from Google Drive (grouped by folder)
    const groupedFiles = await getGalleryFilesGrouped(booking.drive_folder_id);

    // 3. Format the response to use our proxy route for secure viewing
    const formatFiles = (filesArray: any[]) =>
      filesArray.map((file) => {
        const fileToken = signDriveToken(user.id, bookingId, file.id);
        const signedImageUrl = `/api/drive/image/${file.id}?bookingId=${encodeURIComponent(bookingId)}&token=${encodeURIComponent(fileToken)}`;
        let previewUrl = signedImageUrl;
        let thumbnailUrl = signedImageUrl;

        if (file.thumbnailLink) {
          const baseLink = file.thumbnailLink.split("=")[0];
          const previewTarget = `${baseLink}=w1200`;
          const thumbnailTarget = `${baseLink}=s200`;
          previewUrl = `/api/drive/proxy?bookingId=${encodeURIComponent(bookingId)}&token=${encodeURIComponent(signDriveToken(user.id, bookingId, previewTarget))}&url=${encodeURIComponent(previewTarget)}`;
          thumbnailUrl = `/api/drive/proxy?bookingId=${encodeURIComponent(bookingId)}&token=${encodeURIComponent(signDriveToken(user.id, bookingId, thumbnailTarget))}&url=${encodeURIComponent(thumbnailTarget)}`;
        }

        return {
          id: file.id,
          name: file.name,
          mimeType: file.mimeType,
          thumbnail: thumbnailUrl,
          url: previewUrl,
          downloadUrl: signedImageUrl,
          metadata: file.imageMediaMetadata,
        };
      });

    return NextResponse.json({
      success: true,
      files: formatFiles(groupedFiles.raw),
      selectedFiles: formatFiles(groupedFiles.selected),
      finalFiles: formatFiles(groupedFiles.final),
      maxSelections,
      selectionStatus: booking.selection_status || "pending",
    });
  } catch (error) {
    console.error("Gallery fetch error:", error);
    return NextResponse.json(
      { error: "Failed to fetch gallery" },
      { status: 500 },
    );
  }
}
