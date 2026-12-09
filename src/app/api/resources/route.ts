import { AppError } from "@/lib/errors";
import { apiUser, handleError, ok } from "@/lib/api";
import { getSession } from "@/lib/session";
import { listResources } from "@/lib/resources";
import { resourceQuerySchema } from "@/lib/validation";
import { parseResourcePayload } from "@/lib/resource-request";
import { createResourceRecord } from "@/lib/resource-service";
import { deleteStoredFile } from "@/lib/storage";
import { prisma } from "@/lib/prisma";
import { rateLimit, rateLimitKey } from "@/lib/rate-limit";

export async function GET(request: Request) {
  try {
    const params = Object.fromEntries(new URL(request.url).searchParams.entries());
    const query = resourceQuerySchema.parse(params);
    const session = await getSession();
    const result = await listResources(query, session?.user ?? null);
    return ok(result);
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await apiUser();
    const limit = rateLimit(
      rateLimitKey(request, "resource-create"),
      20,
      60 * 60 * 1000,
    );
    if (!limit.ok) {
      throw new AppError(
        "You have reached the upload limit for this hour. Please try again later.",
        429,
        "RATE_LIMITED",
      );
    }

    const payload = await parseResourcePayload(request, { fileRequired: true });
    if (!payload.file) {
      throw new AppError("Please attach a file to upload.", 400, "FILE_REQUIRED");
    }

    try {
      if (payload.fileHash) {
        const duplicate = await prisma.resource.findFirst({
          where: { fileHash: payload.fileHash },
          select: { id: true, title: true },
        });
        if (duplicate) {
          throw new AppError(
            "This exact file has already been uploaded.",
            409,
            "DUPLICATE_FILE",
            { duplicateOf: duplicate },
          );
        }
      }

      const resource = await createResourceRecord({
        input: payload.input,
        file: payload.file,
        userId: session.user.id,
        role: session.user.role,
        fileHash: payload.fileHash,
      });

      return ok(
        { resource: { id: resource.id, status: resource.status } },
        201,
      );
    } catch (error) {
      // The upload is not referenced by any resource, so remove it again
      // instead of leaving an orphan behind in storage.
      await deleteStoredFile(payload.file);
      return handleError(error);
    }
  } catch (error) {
    return handleError(error);
  }
}
