import "server-only";

import { randomBytes } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { v2 as cloudinary, type UploadApiResponse } from "cloudinary";

export type StorageDriver = "cloudinary" | "local";

export type UploadInput = {
  buffer: Buffer;
  fileName: string;
  mimeType: string;
  folder?: string;
};

export type StoredFile = {
  url: string;
  publicId: string | null;
  fileName: string;
  fileSize: number;
  mimeType: string;
  thumbnailUrl: string | null;
};

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET,
  );
}

export function storageDriver(): StorageDriver {
  const configured = (process.env.STORAGE_DRIVER ?? "").toLowerCase();
  if (configured === "cloudinary" || configured === "local") return configured;
  return isCloudinaryConfigured() ? "cloudinary" : "local";
}

export function uploadFolder(): string {
  return (process.env.CLOUDINARY_UPLOAD_FOLDER || "campusvault")
    .trim()
    .replace(/^\/+|\/+$/g, "");
}

function configureCloudinary() {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

function localUploadDir(): string {
  return (
    process.env.LOCAL_UPLOAD_DIR ??
    path.join(process.cwd(), "public", "uploads")
  );
}

function safeExtension(fileName: string): string {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  return /^[a-z0-9]{2,5}$/.test(ext) ? ext : "bin";
}

function cloudinaryThumbnail(
  publicId: string,
  mimeType: string,
): string | null {
  try {
    if (mimeType.startsWith("image/")) {
      return cloudinary.url(publicId, {
        secure: true,
        width: 600,
        height: 400,
        crop: "fill",
      });
    }
    if (mimeType === "application/pdf") {
      return cloudinary.url(publicId, {
        secure: true,
        width: 600,
        height: 400,
        crop: "fill",
        page: 1,
        format: "jpg",
      });
    }
  } catch {
    return null;
  }
  return null;
}

async function uploadToCloudinary(input: UploadInput): Promise<StoredFile> {
  if (!isCloudinaryConfigured()) {
    throw new Error("Cloudinary is not configured.");
  }
  configureCloudinary();

  const result = await new Promise<UploadApiResponse>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: input.folder || uploadFolder(),
        resource_type: "auto",
        use_filename: false,
        unique_filename: true,
        overwrite: false,
      },
      (error, response) => {
        if (error || !response) {
          reject(error ?? new Error("Cloudinary upload failed"));
          return;
        }
        resolve(response);
      },
    );
    stream.end(input.buffer);
  });

  return {
    url: result.secure_url,
    publicId: result.public_id,
    fileName: input.fileName,
    fileSize: input.buffer.byteLength,
    mimeType: input.mimeType,
    thumbnailUrl: cloudinaryThumbnail(result.public_id, input.mimeType),
  };
}

async function uploadToLocalDisk(input: UploadInput): Promise<StoredFile> {
  // In production the app is serverless/read-only: refuse to silently lose files.
  if (
    process.env.NODE_ENV === "production" &&
    process.env.ALLOW_LOCAL_STORAGE_IN_PRODUCTION !== "true"
  ) {
    throw new Error(
      "Local storage is disabled in production. Configure Cloudinary (STORAGE_DRIVER=cloudinary).",
    );
  }

  const dir = localUploadDir();
  await mkdir(dir, { recursive: true });
  const fileName = `${Date.now()}-${randomBytes(8).toString("hex")}.${safeExtension(input.fileName)}`;
  await writeFile(path.join(dir, fileName), input.buffer);

  return {
    url: `/api/files/${fileName}`,
    publicId: null,
    fileName: input.fileName,
    fileSize: input.buffer.byteLength,
    mimeType: input.mimeType,
    thumbnailUrl: input.mimeType.startsWith("image/")
      ? `/api/files/${fileName}`
      : null,
  };
}

export async function uploadFile(input: UploadInput): Promise<StoredFile> {
  if (storageDriver() === "cloudinary") {
    return uploadToCloudinary(input);
  }
  return uploadToLocalDisk(input);
}

export async function deleteStoredFile(file: {
  url: string;
  publicId?: string | null;
}): Promise<void> {
  try {
    if (file.publicId && isCloudinaryConfigured()) {
      configureCloudinary();
      // Uploads use resource_type "auto", so an asset may be stored as
      // "image" (PDFs) or "raw" (Office documents). Try both.
      let deleted = false;
      for (const resourceType of ["image", "raw"] as const) {
        try {
          const result = await cloudinary.uploader.destroy(file.publicId, {
            resource_type: resourceType,
            invalidate: true,
          });
          if (result.result === "ok" || result.result === "not found") {
            deleted = true;
            break;
          }
        } catch {
          // Try the next resource type.
        }
      }
      if (deleted) return;
      console.warn("[storage] Could not delete Cloudinary asset:", file.publicId);
      return;
    }
    if (file.url.startsWith("/api/files/")) {
      const fileName = file.url.replace("/api/files/", "").split("?")[0];
      if (!/^[a-zA-Z0-9._-]+$/.test(fileName)) return;
      try {
        await unlink(path.join(localUploadDir(), fileName));
      } catch (error) {
        // Already gone is fine (e.g. a retried delete).
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      }
    }
  } catch (error) {
    console.warn("[storage] Failed to delete file:", error);
  }
}

export function isAllowedCloudinaryUrl(url: string): boolean {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  if (!cloudName) return false;
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === "https:" &&
      parsed.hostname === "res.cloudinary.com" &&
      parsed.pathname.startsWith(`/${cloudName}/`) &&
      parsed.pathname.includes(`/${uploadFolder()}/`)
    );
  } catch {
    return false;
  }
}

export function cloudinaryUploadSignature() {
  if (!isCloudinaryConfigured()) return null;
  configureCloudinary();
  const folder = uploadFolder();
  const timestamp = Math.round(Date.now() / 1000);
  const params = { folder, timestamp };
  const signature = cloudinary.utils.api_sign_request(
    params,
    process.env.CLOUDINARY_API_SECRET as string,
  );
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME as string;
  return {
    cloudName,
    apiKey: process.env.CLOUDINARY_API_KEY as string,
    timestamp,
    folder,
    signature,
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/auto/upload`,
  };
}

export function downloadUrl(url: string, fileName?: string): string {
  if (url.startsWith("/api/files/")) {
    const params = new URLSearchParams({ download: "1" });
    if (fileName) params.set("name", fileName);
    return `${url}?${params.toString()}`;
  }
  if (url.includes("/upload/")) {
    return url.replace("/upload/", "/upload/fl_attachment/");
  }
  return url;
}

export async function readLocalUpload(
  fileName: string,
): Promise<Buffer | null> {
  if (!/^[a-zA-Z0-9._-]+$/.test(fileName)) return null;
  try {
    return await readFile(path.join(localUploadDir(), fileName));
  } catch {
    return null;
  }
}

/** Confirms an asset exists in Cloudinary and returns its real size. */
export async function verifyCloudinaryAsset(
  publicId: string,
): Promise<{ bytes: number; format?: string } | null> {
  if (!isCloudinaryConfigured()) return null;
  configureCloudinary();
  for (const resourceType of ["image", "raw"] as const) {
    try {
      const asset = await cloudinary.api.resource(publicId, {
        resource_type: resourceType,
      });
      return {
        bytes: Number(asset.bytes ?? 0),
        format: typeof asset.format === "string" ? asset.format : undefined,
      };
    } catch {
      // Try the next resource type.
    }
  }
  return null;
}
