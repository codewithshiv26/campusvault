import { apiUser, handleError, ok } from "@/lib/api";
import { rateLimit, rateLimitKey } from "@/lib/rate-limit";
import { cloudinaryUploadSignature, storageDriver } from "@/lib/storage";
import { maxUploadBytes } from "@/lib/validation";

export async function GET(request: Request) {
  try {
    await apiUser();
    const limit = rateLimit(rateLimitKey(request, "upload-sign"), 60, 60 * 60 * 1000);
    if (!limit.ok) {
      return ok({ configured: false, message: "Too many requests. Slow down." }, 429);
    }

    const signature = cloudinaryUploadSignature();
    const driver = storageDriver();

    if (!signature || driver !== "cloudinary") {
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
  } catch (error) {
    return handleError(error);
  }
}
