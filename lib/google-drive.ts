import { google } from "googleapis";

// Helper to get Google Auth
export const getGoogleAuth = () => {
  const rawKey = process.env.GOOGLE_PRIVATE_KEY;
  const rawEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;

  if (!rawKey || !rawEmail) {
    throw new Error(
      "Google API credentials are missing from environment variables.",
    );
  }

  const clientEmail = rawEmail.trim().replace(/^["']|["']$/g, "");
  const privateKey = rawKey
    .trim()
    .replace(/^["']|["']$/g, "")
    .replace(/\\n/g, "\n");

  return new google.auth.JWT({
    email: clientEmail,
    key: privateKey,
    scopes: ["https://www.googleapis.com/auth/drive"],
  });
};

// Helper to list all non-trashed children of a Drive folder across pages
async function listAllChildrenInFolder(
  drive: ReturnType<typeof google.drive>,
  folderId: string,
  maxPages = 5,
) {
  const allFiles: any[] = [];
  let pageToken: string | undefined;

  for (let page = 0; page < maxPages; page++) {
    const res = await drive.files.list({
      q: `'${folderId}' in parents and trashed = false`,
      fields:
        "nextPageToken, files(id, name, mimeType, thumbnailLink, imageMediaMetadata, createdTime)",
      orderBy: "name",
      pageSize: 1000,
      pageToken,
      supportsAllDrives: true,
      includeItemsFromAllDrives: true,
    });

    if (res.data.files && res.data.files.length > 0) {
      allFiles.push(...res.data.files);
    }

    pageToken = res.data.nextPageToken || undefined;
    if (!pageToken) break;
  }

  return allFiles;
}

// Create an empty folder in Google Drive
export const createDriveFolder = async (
  folderName: string,
  parentFolderId?: string,
) => {
  const auth = getGoogleAuth();
  const drive = google.drive({ version: "v3", auth });

  const fileMetadata: Record<string, any> = {
    name: folderName,
    mimeType: "application/vnd.google-apps.folder",
  };

  // If you want to place it inside a specific main folder (e.g. "Customers")
  if (parentFolderId) {
    fileMetadata.parents = [parentFolderId];
  }

  try {
    const file = await drive.files.create({
      requestBody: fileMetadata,
      fields: "id, name, webViewLink",
      supportsAllDrives: true,
    });
    return file.data; // { id: "...", name: "...", webViewLink: "..." }
  } catch (err) {
    console.error("Google Drive folder creation error:", err);
    throw err;
  }
};

// Reuse an existing subfolder by name (case-insensitive) or create one if missing
export const findOrCreateDriveSubfolder = async (
  folderName: string,
  parentFolderId: string,
) => {
  const auth = getGoogleAuth();
  const drive = google.drive({ version: "v3", auth });

  const existing = await drive.files.list({
    q: `'${parentFolderId}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`,
    fields: "files(id, name, webViewLink)",
    pageSize: 100,
    supportsAllDrives: true,
    includeItemsFromAllDrives: true,
  });

  const targetLower = folderName.trim().toLowerCase();
  const matched = (existing.data.files || []).find(
    (f) => f.name?.trim().toLowerCase() === targetLower && Boolean(f.id),
  );
  if (matched) {
    return matched;
  }

  return createDriveFolder(folderName, parentFolderId);
};

// List image files in a specific folder
export const listFilesInFolder = async (folderId: string) => {
  const auth = getGoogleAuth();
  const drive = google.drive({ version: "v3", auth });

  try {
    return await listAllChildrenInFolder(drive, folderId);
  } catch (err) {
    console.error("Google Drive list files error:", err);
    throw err;
  }
};

// Fetch files grouped by raw, selected (edited folder), and final (final/delivered folder)
export const getGalleryFilesGrouped = async (folderId: string) => {
  const auth = getGoogleAuth();
  const drive = google.drive({ version: "v3", auth });

  try {
    // 1. Fetch folders and files in the root folder (with pagination + Shared Drives support)
    const rootItems = await listAllChildrenInFolder(drive, folderId);
    const rootFiles = rootItems.filter(
      (f: any) => f.mimeType !== "application/vnd.google-apps.folder",
    );
    const subfolders = rootItems.filter(
      (f: any) => f.mimeType === "application/vnd.google-apps.folder",
    );

    let editedFiles: any[] = [];
    let finalFiles: any[] = [];

    // 2. Look for "edited" and "final" folders
    for (const folder of subfolders) {
      const folderName = folder.name?.toLowerCase() || "";
      const isEdited =
        folderName.includes("edit") || folderName.includes("seç");
      const isFinal =
        folderName.includes("final") ||
        folderName.includes("deliver") ||
        folderName.includes("teslim");

      if ((isEdited || isFinal) && folder.id) {
        const folderFiles = (
          await listAllChildrenInFolder(drive, folder.id)
        ).filter(
          (f: any) => f.mimeType !== "application/vnd.google-apps.folder",
        );

        if (isFinal) {
          finalFiles = [...finalFiles, ...folderFiles];
        } else {
          editedFiles = [...editedFiles, ...folderFiles];
        }
      }
    }

    return {
      raw: rootFiles,
      selected: editedFiles,
      final: finalFiles,
    };
  } catch (err) {
    console.error("Google Drive grouped files error:", err);
    throw err;
  }
};

// Get a file stream to serve to the client securely
export const getFileStream = async (fileId: string) => {
  const auth = getGoogleAuth();
  const drive = google.drive({ version: "v3", auth });

  try {
    // First, get the MIME type for proper Content-Type headers
    const fileMeta = await drive.files.get({
      fileId,
      fields: "mimeType",
      supportsAllDrives: true,
    });

    // Request the file content as a stream
    const res = await drive.files.get(
      { fileId, alt: "media", supportsAllDrives: true },
      { responseType: "stream" },
    );

    return {
      stream: res.data as NodeJS.ReadableStream,
      mimeType: fileMeta.data.mimeType || "application/octet-stream",
    };
  } catch (err) {
    console.error("Google Drive get stream error:", err);
    throw err;
  }
};

// Move multiple files to a new folder
export const moveFilesToFolder = async (
  fileIds: string[],
  newParentId: string,
  oldParentId: string,
) => {
  const auth = getGoogleAuth();
  const drive = google.drive({ version: "v3", auth });

  try {
    const promises = fileIds.map((fileId) =>
      drive.files.update({
        fileId: fileId,
        addParents: newParentId,
        removeParents: oldParentId,
        supportsAllDrives: true,
        fields: "id, parents",
      }),
    );
    await Promise.all(promises);
    return true;
  } catch (err) {
    console.error("Google Drive move files error:", err);
    throw err;
  }
};

// Move a folder to trash (used when a booking is cancelled)
export const trashDriveFolder = async (folderId: string) => {
  const auth = getGoogleAuth();
  const drive = google.drive({ version: "v3", auth });

  try {
    await drive.files.update({
      fileId: folderId,
      supportsAllDrives: true,
      requestBody: {
        trashed: true,
      },
    });
    return true;
  } catch (err: unknown) {
    const status =
      typeof err === "object" && err !== null
        ? ((err as { status?: number; code?: number }).status ??
          (err as { code?: number }).code)
        : undefined;
    // 403/404 occur when folder was already deleted or owned by an external Drive account;
    // do not fail booking cancellation over an external Drive permission mismatch.
    if (status === 403 || status === 404) {
      console.warn(
        `Google Drive trash skipped for folder ${folderId} (HTTP ${status})`,
      );
      return false;
    }
    console.error("Google Drive trash folder error:", err);
    throw err;
  }
};
