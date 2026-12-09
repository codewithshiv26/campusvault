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

/**
 * Query parameters arrive as empty strings whenever a plain HTML form submits
 * an untouched field. An empty value means "no filter", so it must not be
 * treated as an invalid value - otherwise a single empty field would make the
 * whole query fail and silently drop every other filter as well.
 */
const emptyToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

const optionalQueryText = (max: number) =>
  z.preprocess(emptyToUndefined, z.string().trim().max(max).optional());

const optionalQueryNumber = (schema: z.ZodNumber) =>
  z.preprocess(emptyToUndefined, schema.optional());

const optionalQueryEnum = <T extends readonly [string, ...string[]]>(
  values: T,
) => z.preprocess(emptyToUndefined, z.enum(values).optional());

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
/*                                  Avatars                                   */
/* -------------------------------------------------------------------------- */

/**
 * Hosts that must never be used for an avatar.
 *
 * Avatars are rendered from the browser as plain `<img>` sources, so the real
 * risks are (a) mixed content over `http://` and (b) pointing at infrastructure
 * that only the machine running the app can reach. Blocking loopback and
 * private ranges keeps an avatar from probing the network of whoever views it.
 */
const BLOCKED_AVATAR_HOSTS = new Set([
  "localhost",
  "localhost.localdomain",
  "[::1]",
  "::1",
]);

const BLOCKED_AVATAR_HOST_SUFFIXES = [
  ".localhost",
  ".local",
  ".internal",
  ".localdomain",
];

function isPrivateIpv4(hostname: string): boolean {
  const parts = hostname.split(".");
  if (parts.length !== 4) return false;
  const octets = parts.map((part) => Number(part));
  if (octets.some((octet) => !Number.isInteger(octet) || octet < 0 || octet > 255)) {
    return false;
  }
  const [a, b] = octets;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

function isPrivateIpv6(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (host === "::1" || host === "::") return true;
  // Unique local (fc00::/7) and link local (fe80::/10) ranges.
  if (/^f[cd][0-9a-f]{0,2}:/.test(host)) return true;
  if (/^fe[89ab][0-9a-f]?:/.test(host)) return true;
  // IPv4-mapped addresses such as ::ffff:127.0.0.1.
  const mapped = host.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return isPrivateIpv4(mapped[1]);
  return false;
}

export function isBlockedAvatarHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase();
  if (!host) return true;
  if (BLOCKED_AVATAR_HOSTS.has(host)) return true;
  if (BLOCKED_AVATAR_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix))) {
    return true;
  }
  if (isPrivateIpv4(host) || isPrivateIpv6(host)) return true;
  return false;
}

export const avatarUrlSchema = z
  .string()
  .trim()
  .max(500, "Avatar URL is too long")
  .superRefine((value, ctx) => {
    let parsed: URL;
    try {
      parsed = new URL(value);
    } catch {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Enter a valid image URL",
      });
      return;
    }
    if (parsed.protocol !== "https:") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Avatar URL must start with https://",
      });
      return;
    }
    if (parsed.username || parsed.password) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Avatar URL must not contain credentials",
      });
      return;
    }
    if (isBlockedAvatarHost(parsed.hostname)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Avatar URL must point to a public host",
      });
    }
  });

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
    avatarUrlSchema.optional(),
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
  q: optionalQueryText(120),
  college: optionalQueryText(50),
  branch: optionalQueryText(50),
  semester: optionalQueryText(50),
  subject: optionalQueryText(50),
  type: optionalQueryEnum(RESOURCE_TYPE_VALUES),
  year: optionalQueryNumber(z.coerce.number().int().min(1990).max(2100)),
  tag: optionalQueryText(60),
  uploader: optionalQueryText(50),
  sort: optionalQueryEnum(SORT_VALUES),
  page: optionalQueryNumber(z.coerce.number().int().min(1).max(10000)),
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
