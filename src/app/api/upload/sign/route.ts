import { apiUser, handleError, ok } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { rateLimit, rateLimitKey } from "@/lib/rate-limit";
import {
  cloudinaryUploadSignature,
  storageDriver,
  supabaseUploadTarget,
} from "@/lib/storage";
import { ALLOWED_EXTENSIONS } from "@/lib/constants";
import { maxUploadBytes } from "@/lib/validation";

export async function GET(request: Request) {
  try {
    await apiUser();
    const limit = rateLimit(rateLimitKey(request, "upload-sign"), 60, 60 * 60 * 1000);
    if (!limit.ok) {
      return ok({ configured: false, message: "Too many requests. Slow down." }, 429);
    }

    const driver = storageDriver();

    // Cloudinary: the browser posts the file straight to Cloudinary with a
    // signed request.
    if (driver === "cloudinary") {
      const signature = cloudinaryUploadSignature();
      if (!signature) {
        return ok({
          configured: false,
          driver,
          maxUploadBytes: maxUploadBytes(),
        });
      }
      return ok({
        configured: true,
        driver,
        maxUploadBytes: maxUploadBytes(),
        ...signature,
      });
    }

    // Supabase: the browser uploads straight to a signed object URL, so the
    // file never passes through the request body limit of the app server.
    if (driver === "supabase") {
      const fileName = new URL(request.url).searchParams.get("fileName") ?? "";
      const extension = fileName.split(".").pop()?.toLowerCase() ?? "";
      if (!(ALLOWED_EXTENSIONS as readonly string[]).includes(extension)) {
        throw new AppError(
          "Unsupported file type. Allowed: PDF, DOC/DOCX, PPT/PPTX, PNG, JPG.",
          400,
          "INVALID_FILE",
        );
      }

      const target = await supabaseUploadTarget(fileName);
      if (!target) {
        return ok({
          configured: false,
          driver,
          maxUploadBytes: maxUploadBytes(),
        });
      }
      return ok({
        configured: true,
        driver,
        maxUploadBytes: maxUploadBytes(),
        ...target,
      });
    }

    // Local storage: the file is posted to the API as multipart form data.
    return ok({
      configured: false,
      driver,
      maxUploadBytes: maxUploadBytes(),
    });
  } catch (error) {
    return handleError(error);
  }
}
