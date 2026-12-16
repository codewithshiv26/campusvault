import "server-only";

import { z } from "zod";
import { AppError } from "./errors";
import {
  maxUploadBytes,
  resourceInputSchema,
  validateFile,
  type ResourceInput,
} from "./validation";
import {
  isAllowedCloudinaryUrl,
  isAllowedSupabaseUrl,
  storageDriver,
  uploadFile,
  uploadFolder,
  verifyCloudinaryAsset,
  verifySupabaseAsset,
  type StoredFile,
} from "./storage";
import { MIME_BY_EXTENSION } from "./constants";
import { hashBuffer } from "./hash";

const preuploadSchema = z.object({
  url: z.string().url().max(2000),
  publicId: z.string().max(500).nullable().optional(),
  fileName: z.string().min(1).max(200),
  fileSize: z.coerce.number().int().positive(),
  mimeType: z.string().max(120),
  thumbnailUrl: z.string().url().max(2000).nullable().optional(),
});

const changelogSchema = z.string().trim().max(300).optional();

const jsonSchema = resourceInputSchema.extend({
  file: preuploadSchema,
  changelog: changelogSchema,
});

function formString(value: FormDataEntryValue | null): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function mimeForExtension(ext: string): string {
  return MIME_BY_EXTENSION[ext]?.[0] ?? "application/octet-stream";
}

export async function parseResourcePayload(
  request: Request,
  options: { fileRequired?: boolean } = {},
): Promise<{
  input: ResourceInput;
  file: StoredFile | null;
  fileHash: string | null;
  changelog: string | null;
}> {
  const contentType = request.headers.get("content-type") ?? "";

  if (contentType.includes("multipart/form-data")) {
    const form = await request.formData();
    const input = resourceInputSchema.parse({
      title: formString(form.get("title")),
      description: formString(form.get("description")),
      type: formString(form.get("type")),
      collegeId: formString(form.get("collegeId")),
      branchId: formString(form.get("branchId")),
      semesterId: formString(form.get("semesterId")),
      subjectId: formString(form.get("subjectId")),
      examYear: formString(form.get("examYear")),
      tags: formString(form.get("tags")),
    });
    const changelog =
      changelogSchema.parse(formString(form.get("changelog"))) ?? null;

    const uploaded = form.get("file");
    if (uploaded instanceof File && uploaded.size > 0) {
      const buffer = Buffer.from(await uploaded.arrayBuffer());
      if (buffer.byteLength > maxUploadBytes()) {
        throw new AppError(
          `File is too large. Maximum size is ${Math.round(maxUploadBytes() / (1024 * 1024))} MB.`,
          413,
          "FILE_TOO_LARGE",
        );
      }
      const check = validateFile({
        fileName: uploaded.name,
        fileSize: buffer.byteLength,
        mimeType: uploaded.type,
        buffer,
      });
      if (!check.ok) {
        throw new AppError(check.error, 400, "INVALID_FILE");
      }
      const file = await uploadFile({
        buffer,
        fileName: uploaded.name,
        mimeType: uploaded.type || mimeForExtension(check.ext),
        folder: uploadFolder(),
      });
      return { input, file, fileHash: hashBuffer(buffer), changelog };
    }

    if (options.fileRequired) {
      throw new AppError("Please attach a file to upload.", 400, "FILE_REQUIRED");
    }
    return { input, file: null, fileHash: null, changelog };
  }

  // JSON payload = file already uploaded directly to Cloudinary via a signature.
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    throw new AppError("Invalid JSON body", 400, "INVALID_JSON");
  }
  const parsed = jsonSchema.parse(json);
  const { file: meta, changelog, ...rest } = parsed;

  const driver = storageDriver();
  if (driver !== "cloudinary" && driver !== "supabase") {
    throw new AppError(
      "Direct uploads require Cloudinary or Supabase. Send a multipart form when using local storage.",
      400,
      "STORAGE_MODE",
    );
  }
  const isCloudinary = driver === "cloudinary";
  const allowedUrl = isCloudinary
    ? isAllowedCloudinaryUrl(meta.url)
    : isAllowedSupabaseUrl(meta.url);
  if (!allowedUrl) {
    throw new AppError("The file URL is not from this app's storage.", 400, "INVALID_FILE_URL");
  }
  if (meta.thumbnailUrl) {
    const thumbnailAllowed = isCloudinary
      ? isAllowedCloudinaryUrl(meta.thumbnailUrl)
      : isAllowedSupabaseUrl(meta.thumbnailUrl);
    if (!thumbnailAllowed) {
      throw new AppError(
        "The thumbnail URL is not from this app's storage.",
        400,
        "INVALID_THUMBNAIL_URL",
      );
    }
  }
  if (!meta.publicId) {
    throw new AppError(
      "The uploaded file is missing its storage reference. Please upload again.",
      400,
      "MISSING_STORAGE_ID",
    );
  }
  if (!meta.publicId.startsWith(`${uploadFolder()}/`)) {
    throw new AppError("The file is stored outside the allowed folder.", 400, "INVALID_FILE_PATH");
  }

  let actualSize = meta.fileSize;
  const asset = isCloudinary
    ? await verifyCloudinaryAsset(meta.publicId)
    : await verifySupabaseAsset(meta.publicId);
  if (!asset) {
    throw new AppError(
      "We could not verify the uploaded file with storage. Please try again.",
      400,
      "UPLOAD_UNVERIFIED",
    );
  }
  actualSize = asset.bytes;
  if (
    asset.format &&
    !["jpg", "jpeg"].includes(asset.format.toLowerCase()) &&
    asset.format.toLowerCase() !== meta.fileName.split(".").pop()?.toLowerCase()
  ) {
    throw new AppError("Uploaded file format does not match its name.", 400, "FORMAT_MISMATCH");
  }

  const check = validateFile({
    fileName: meta.fileName,
    fileSize: actualSize,
    mimeType: meta.mimeType,
  });
  if (!check.ok) throw new AppError(check.error, 400, "INVALID_FILE");

  const file: StoredFile = {
    url: meta.url,
    publicId: meta.publicId ?? null,
    fileName: meta.fileName,
    fileSize: actualSize,
    mimeType: meta.mimeType,
    thumbnailUrl: meta.thumbnailUrl ?? null,
  };

  return { input: rest, file, fileHash: null, changelog: changelog ?? null };
}
