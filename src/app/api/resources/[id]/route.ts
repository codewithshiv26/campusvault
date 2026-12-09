import { AppError } from "@/lib/errors";
import { apiUser, fail, handleError, ok } from "@/lib/api";
import { getSession } from "@/lib/session";
import {
  canManageResource,
  getResourceDetail,
} from "@/lib/resources";
import { parseResourcePayload } from "@/lib/resource-request";
import {
  deleteResourceRecord,
  updateResourceRecord,
} from "@/lib/resource-service";
import { deleteStoredFile } from "@/lib/storage";
import { prisma } from "@/lib/prisma";
import { rateLimit, rateLimitKey } from "@/lib/rate-limit";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context) {
  try {
    const { id } = await params;
    const session = await getSession();
    const resource = await getResourceDetail(id, session?.user ?? null);
    if (!resource) {
      return fail("Resource not found.", 404, "NOT_FOUND");
    }
    return ok({ resource });
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(request: Request, { params }: Context) {
  try {
    const session = await apiUser();
    const { id } = await params;

    const limit = rateLimit(
      rateLimitKey(request, "resource-update"),
      40,
      60 * 60 * 1000,
    );
    if (!limit.ok) {
      throw new AppError("Too many edits. Please try again later.", 429, "RATE_LIMITED");
    }

    const existing = await prisma.resource.findUnique({
      where: { id },
      select: { id: true, uploaderId: true, status: true },
    });
    if (!existing) {
      throw new AppError("Resource not found.", 404, "NOT_FOUND");
    }
    if (!canManageResource(existing, session.user)) {
      throw new AppError("You cannot edit this resource.", 403, "FORBIDDEN");
    }

    const payload = await parseResourcePayload(request);

    try {
      if (payload.file && payload.fileHash) {
        const duplicate = await prisma.resource.findFirst({
          where: { fileHash: payload.fileHash, NOT: { id } },
          select: { id: true, title: true },
        });
        if (duplicate) {
          throw new AppError(
            "That file already exists on another resource.",
            409,
            "DUPLICATE_FILE",
            { duplicateOf: duplicate },
          );
        }
      }

      const resource = await updateResourceRecord({
        resourceId: id,
        input: payload.input,
        role: session.user.role,
        userId: session.user.id,
        newFile: payload.file,
        newFileHash: payload.fileHash,
        changelog: payload.changelog,
      });

      return ok({
        resource: { id: resource.id, status: resource.status },
      });
    } catch (error) {
      // A replacement file that never made it into the database would stay in
      // storage forever, so clean it up again.
      if (payload.file) await deleteStoredFile(payload.file);
      return handleError(error);
    }
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(request: Request, { params }: Context) {
  try {
    const session = await apiUser();
    const { id } = await params;

    const existing = await prisma.resource.findUnique({
      where: { id },
      select: { id: true, uploaderId: true, status: true },
    });
    if (!existing) {
      throw new AppError("Resource not found.", 404, "NOT_FOUND");
    }
    if (!canManageResource(existing, session.user)) {
      throw new AppError("You cannot delete this resource.", 403, "FORBIDDEN");
    }

    await deleteResourceRecord(id);
    return ok({ success: true });
  } catch (error) {
    return handleError(error);
  }
}
