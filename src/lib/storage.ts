import "server-only";

import { randomBytes } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { v2 as cloudinary, type UploadApiResponse } from "cloudinary";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export type StorageDriver = "cloudinary" | "local" | "supabase";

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

/** Supabase project URL, for example https://abcdefgh.supabase.co */
export function supabaseUrl(): string | null {
  const url = process.env.SUPABASE_URL?.trim();
  if (!url) return null;
  return url.replace(/\/+$/, "");
}

/**
 * Service role key. It bypasses the storage policies of the project, so it
 * must only ever be used on the server.
 */
export function supabaseServiceRoleKey(): string | null {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  return key ? key : null;
}

export function supabaseBucket(): string {
  return (process.env.SUPABASE_STORAGE_BUCKET || "campusvault")
    .trim()
    .replace(/^\/+|\/+$/g, "");
}

export function isSupabaseConfigured(): boolean {
  return Boolean(supabaseUrl() && supabaseServiceRoleKey());
}

export function storageDriver(): StorageDriver {
  const configured = (process.env.STORAGE_DRIVER ?? "").toLowerCase();
  if (
    configured === "cloudinary" ||
    configured === "local" ||
    configured === "supabase"
  ) {
    return configured;
  }
  if (isCloudinaryConfigured()) return "cloudinary";
  if (isSupabaseConfigured()) return "supabase";
  return "local";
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

async function uploadToSupabase(input: UploadInput): Promise<StoredFile> {
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase storage is not configured.");
  }
  const client = supabaseClient();
  const bucket = supabaseBucket();
  const path = `${uploadFolder()}/${storageObjectName(input.fileName)}`;

  const { error } = await client.storage
    .from(bucket)
    .upload(path, input.buffer, {
      contentType: input.mimeType,
      upsert: false,
    });
  if (error) {
    throw new Error(`Supabase upload failed: ${error.message}`);
  }

  return {
    url: supabasePublicUrl(path),
    publicId: path,
    fileName: input.fileName,
    fileSize: input.buffer.byteLength,
    mimeType: input.mimeType,
    thumbnailUrl: input.mimeType.startsWith("image/")
      ? supabasePublicUrl(path)
      : null,
  };
}

/** Object name inside the bucket: timestamp + random suffix + extension. */
function storageObjectName(fileName: string): string {
  return `${Date.now()}-${randomBytes(8).toString("hex")}.${safeExtension(fileName)}`;
}

let supabaseClientInstance: SupabaseClient | null = null;

function supabaseClient(): SupabaseClient {
  if (supabaseClientInstance) return supabaseClientInstance;
  const url = supabaseUrl();
  const key = supabaseServiceRoleKey();
  if (!url || !key) {
    throw new Error("Supabase storage is not configured.");
  }
  supabaseClientInstance = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return supabaseClientInstance;
}

/** Public URL of an object in a public bucket. */
export function supabasePublicUrl(path: string): string {
  const base = supabaseUrl();
  if (!base) return path;
  return `${base}/storage/v1/object/public/${supabaseBucket()}/${path}`;
}

/**
 * Creates a short-lived signed upload URL.
 *
 * The browser uploads straight to Supabase, so a 25 MB file never passes
 * through the application server (which would hit the request body limit on
 * serverless hosts).
 */
export async function supabaseUploadTarget(fileName: string) {
  if (!isSupabaseConfigured()) return null;
  const client = supabaseClient();
  const bucket = supabaseBucket();
  const path = `${uploadFolder()}/${storageObjectName(fileName)}`;

  const { data, error } = await client.storage
    .from(bucket)
    .createSignedUploadUrl(path);
  if (error || !data) {
    throw new Error(`Supabase could not prepare the upload: ${error?.message ?? "unknown error"}`);
  }

  return {
    bucket,
    path,
    token: data.token,
    uploadUrl: data.signedUrl,
    publicUrl: supabasePublicUrl(path),
  };
}

/** Only accepts public URLs that belong to this Supabase project. */
export function isAllowedSupabaseUrl(url: string): boolean {
  const base = supabaseUrl();
  if (!base) return false;
  try {
    const parsed = new URL(url);
    const expected = new URL(base);
    return (
      parsed.protocol === "https:" &&
      parsed.host === expected.host &&
      parsed.pathname.startsWith(
        `/storage/v1/object/public/${supabaseBucket()}/${uploadFolder()}/`,
      )
    );
  } catch {
    return false;
  }
}

/** Confirms an object exists in the bucket and returns its real size. */
export async function verifySupabaseAsset(
  path: string,
): Promise<{ bytes: number; format?: string } | null> {
  if (!isSupabaseConfigured()) return null;
  if (!path.startsWith(`${uploadFolder()}/`)) return null;
  const client = supabaseClient();
  const bucket = supabaseBucket();
  const folder = path.slice(0, path.lastIndexOf("/"));
  const name = path.slice(path.lastIndexOf("/") + 1);

  const { data, error } = await client.storage
    .from(bucket)
    .list(folder, { search: name, limit: 10 });
  if (error || !data || data.length === 0) return null;

  const object = data.find((entry) => entry.name === name);
  if (!object) return null;

  const size = (object.metadata?.size ?? 0) as number;
  return {
    bytes: Number(size),
    format: path.split(".").pop()?.toLowerCase(),
  };
}

async function uploadToLocalDisk(input: UploadInput): Promise<StoredFile> {
  // In production the app is serverless/read-only: refuse to silently lose files.
  if (
    process.env.NODE_ENV === "production" &&
    process.env.ALLOW_LOCAL_STORAGE_IN_PRODUCTION !== "true"
  ) {
    throw new Error(
      "Local storage is disabled in production. Configure Cloudinary or Supabase (STORAGE_DRIVER=cloudinary|supabase).",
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
  const driver = storageDriver();
  if (driver === "cloudinary") {
    return uploadToCloudinary(input);
  }
  if (driver === "supabase") {
    return uploadToSupabase(input);
  }
  return uploadToLocalDisk(input);
}

export async function deleteStoredFile(file: {
  url: string;
  publicId?: string | null;
}): Promise<void> {
  try {
    if (
      file.publicId &&
      storageDriver() === "supabase" &&
      isSupabaseConfigured()
    ) {
      const { error } = await supabaseClient()
        .storage.from(supabaseBucket())
        .remove([file.publicId]);
      if (error) {
        console.warn("[storage] Could not delete Supabase object:", file.publicId);
      }
      return;
    }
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
  if (isAllowedSupabaseUrl(url)) {
    const params = new URLSearchParams();
    params.set("download", fileName || "download");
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
