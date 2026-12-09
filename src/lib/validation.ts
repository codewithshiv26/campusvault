import { z } from "zod";
import {
  DEFAULT_MAX_UPLOAD_MB,
  MIME_BY_EXTENSION,
  REPORT_REASON_VALUES,
  RESOURCE_TYPE_VALUES,
  SORT_VALUES,
} from "./constants";

/* -------------------------------------------------------------------------- */
/*                                   Helpers                                  */
/* -------------------------------------------------------------------------- */

const optionalId = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim() === "" ? undefined : value,
  z.string().trim().min(1).max(50).optional(),
);

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3)
  .max(254)
  .email("Enter a valid email address");

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password is too long")
  .regex(/[A-Za-z]/, "Password must contain a letter")
  .regex(/\d/, "Password must contain a number");

/* -------------------------------------------------------------------------- */
/*                                    Auth                                    */
/* -------------------------------------------------------------------------- */

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name is too short").max(80),
  email: emailSchema,
  password: passwordSchema,
  collegeId: optionalId,
  branchId: optionalId,
  semesterId: optionalId,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required").max(128),
});

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z.object({
  token: z.string().min(32).max(200),
  password: passwordSchema,
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: passwordSchema,
});

export const profileUpdateSchema = z.object({
  name: z.string().trim().min(2, "Name is too short").max(80),
  bio: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.string().trim().max(280, "Bio must be 280 characters or fewer").optional(),
  ),
  avatarUrl: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z
      .string()
      .trim()
      .url("Enter a valid image URL")
      .max(500)
      .refine((value) => /^https?:\/\//i.test(value), {
        message: "Avatar URL must start with http:// or https://",
      })
      .optional(),
  ),
  collegeId: optionalId,
  branchId: optionalId,
  semesterId: optionalId,
});

export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;

/* -------------------------------------------------------------------------- */
/*                                  Resources                                 */
/* -------------------------------------------------------------------------- */

export const resourceInputSchema = z.object({
  title: z.string().trim().min(3, "Title is too short").max(140),
  description: z
    .string()
    .trim()
    .min(10, "Add a short description (at least 10 characters)")
    .max(5000),
  type: z.enum(RESOURCE_TYPE_VALUES),
  collegeId: z.string().trim().min(1).max(50),
  branchId: z.string().trim().min(1).max(50),
  semesterId: z.string().trim().min(1).max(50),
  subjectId: z.string().trim().min(1).max(50),
  examYear: z.preprocess(
    (value) =>
      value === "" || value === null || value === undefined
        ? undefined
        : Number(value),
    z
      .number()
      .int()
      .min(1990, "Year looks too old")
      .max(2100, "Year looks too far in the future")
      .optional(),
  ),
  tags: z.union([z.string().max(400), z.array(z.string().max(40))]).optional(),
});

export type ResourceInput = z.infer<typeof resourceInputSchema>;

export const resourceQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  college: z.string().trim().max(50).optional(),
  branch: z.string().trim().max(50).optional(),
  semester: z.string().trim().max(50).optional(),
  subject: z.string().trim().max(50).optional(),
  type: z.enum(RESOURCE_TYPE_VALUES).optional(),
  year: z.coerce.number().int().min(1990).max(2100).optional(),
  tag: z.string().trim().max(60).optional(),
  uploader: z.string().trim().max(50).optional(),
  sort: z.enum(SORT_VALUES).optional(),
  page: z.coerce.number().int().min(1).max(10000).optional(),
});

export type ResourceQuery = z.infer<typeof resourceQuerySchema>;

export const commentSchema = z.object({
  body: z.string().trim().min(1, "Comment cannot be empty").max(1000),
});

export const ratingSchema = z.object({
  value: z.coerce.number().int().min(1).max(5),
});

export const reportSchema = z.object({
  reason: z.enum(REPORT_REASON_VALUES),
  details: z.string().trim().max(1000).optional(),
});

export const taxonomySchema = z.discriminatedUnion("entity", [
  z.object({
    entity: z.literal("college"),
    name: z.string().trim().min(2).max(120),
    city: z.string().trim().max(80).optional(),
  }),
  z.object({
    entity: z.literal("branch"),
    collegeId: z.string().trim().min(1).max(50),
    name: z.string().trim().min(2).max(120),
    code: z
      .string()
      .trim()
      .min(1)
      .max(12)
      .transform((value) => value.toUpperCase()),
  }),
  z.object({
    entity: z.literal("semester"),
    number: z.coerce
      .number()
      .int("Semester numbers must be whole numbers")
      .min(1)
      .max(12),
    label: z.string().trim().min(2).max(40).optional(),
  }),
  z.object({
    entity: z.literal("subject"),
    branchId: z.string().trim().min(1).max(50),
    semesterId: z.string().trim().min(1).max(50),
    name: z.string().trim().min(2).max(120),
    code: z
      .string()
      .trim()
      .min(1)
      .max(16)
      .transform((value) => value.toUpperCase()),
  }),
]);

/* -------------------------------------------------------------------------- */
/*                               File validation                              */
/* -------------------------------------------------------------------------- */

export const ALLOWED_FILE_EXTENSIONS = [
  "pdf",
  "doc",
  "docx",
  "ppt",
  "pptx",
  "png",
  "jpg",
  "jpeg",
] as const;

export type AllowedExtension = (typeof ALLOWED_FILE_EXTENSIONS)[number];

export function maxUploadBytes(): number {
  const mb = Number(process.env.MAX_UPLOAD_MB ?? DEFAULT_MAX_UPLOAD_MB);
  const safe = Number.isFinite(mb) && mb > 0 ? mb : DEFAULT_MAX_UPLOAD_MB;
  return Math.min(safe, 100) * 1024 * 1024;
}

export function extensionOf(fileName: string): string {
  return fileName.split(".").pop()?.toLowerCase() ?? "";
}

function magicMatches(buffer: Buffer, ext: string): boolean {
  const hex = buffer.subarray(0, 8).toString("hex").toLowerCase();
  switch (ext) {
    case "pdf":
      return buffer.subarray(0, 5).toString() === "%PDF-";
    case "png":
      return hex.startsWith("89504e47");
    case "jpg":
    case "jpeg":
      return hex.startsWith("ffd8ff");
    case "doc":
    case "ppt":
      return hex.startsWith("d0cf11e0");
    case "docx":
    case "pptx":
      return (
        hex.startsWith("504b0304") ||
        hex.startsWith("504b0506") ||
        hex.startsWith("504b0708")
      );
    default:
      return false;
  }
}

export type FileCheckResult =
  | { ok: true; ext: AllowedExtension; size: number }
  | { ok: false; error: string };

export function validateFile(input: {
  fileName: string;
  fileSize: number;
  mimeType?: string | null;
  buffer?: Buffer | null;
}): FileCheckResult {
  const { fileName, fileSize, mimeType, buffer } = input;

  if (
    !fileName ||
    fileName.length > 200 ||
    fileName.includes("\0") ||
    /[\\/]/.test(fileName)
  ) {
    return { ok: false, error: "Invalid file name." };
  }
  if (!Number.isFinite(fileSize) || fileSize <= 0) {
    return { ok: false, error: "The uploaded file is empty." };
  }
  const limit = maxUploadBytes();
  if (fileSize > limit) {
    return {
      ok: false,
      error: `File is too large. Maximum size is ${Math.round(limit / (1024 * 1024))} MB.`,
    };
  }

  const ext = extensionOf(fileName);
  if (!(ALLOWED_FILE_EXTENSIONS as readonly string[]).includes(ext)) {
    return {
      ok: false,
      error: "Unsupported file type. Allowed: PDF, DOC/DOCX, PPT/PPTX, PNG, JPG.",
    };
  }

  if (mimeType && mimeType.trim()) {
    const allowed = MIME_BY_EXTENSION[ext] ?? [];
    const tolerant = [
      "application/octet-stream",
      "binary/octet-stream",
      "application/zip",
      "application/x-zip-compressed",
    ];
    if (!allowed.includes(mimeType) && !tolerant.includes(mimeType)) {
      return {
        ok: false,
        error: `File content type (${mimeType}) does not match .${ext}.`,
      };
    }
  }

  if (buffer && buffer.byteLength > 0) {
    if (buffer.byteLength < 8) {
      return { ok: false, error: "The uploaded file is not valid." };
    }
    if (!magicMatches(buffer, ext)) {
      return {
        ok: false,
        error: "File signature does not match its extension. Please upload a genuine file.",
      };
    }
  }

  return { ok: true, ext: ext as AllowedExtension, size: fileSize };
}

/** Removes control characters and trims. Rendering is escaped by React. */
export function sanitizeText(value: string, max = 5000): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, max);
}
