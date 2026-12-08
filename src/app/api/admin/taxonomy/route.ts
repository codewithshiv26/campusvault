import { z } from "zod";
import { apiAdmin, apiStaff, handleError, ok, readJson } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { getTaxonomy } from "@/lib/taxonomy";
import { taxonomySchema } from "@/lib/validation";
import { slugify } from "@/lib/utils";

const deleteSchema = z.object({
  entity: z.enum(["college", "branch", "semester", "subject"]),
  id: z.string().min(1).max(50),
});

export async function GET() {
  try {
    await apiStaff();
    const taxonomy = await getTaxonomy();
    return ok(taxonomy);
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    await apiAdmin();
    const input = await readJson(request, taxonomySchema);

    if (input.entity === "college") {
      const base = slugify(input.name) || `college-${Date.now()}`;
      const exists = await prisma.college.findUnique({ where: { slug: base } });
      const slug = exists ? `${base}-${Date.now().toString(36)}` : base;
      const college = await prisma.college.create({
        data: {
          name: input.name,
          slug,
          city: input.city?.trim() || null,
        },
        select: { id: true, name: true, slug: true },
      });
      return ok({ college }, 201);
    }

    if (input.entity === "branch") {
      const college = await prisma.college.findUnique({
        where: { id: input.collegeId },
        select: { id: true },
      });
      if (!college) {
        throw new AppError("College not found.", 404, "NOT_FOUND");
      }
      const branch = await prisma.branch.create({
        data: {
          collegeId: input.collegeId,
          name: input.name,
          code: input.code,
        },
        select: { id: true, name: true, code: true },
      });
      return ok({ branch }, 201);
    }

    if (input.entity === "semester") {
      const semester = await prisma.semester.create({
        data: {
          number: input.number,
          label: input.label?.trim() || `Semester ${input.number}`,
        },
        select: { id: true, number: true, label: true },
      });
      return ok({ semester }, 201);
    }

    if (input.entity === "subject") {
      const branch = await prisma.branch.findUnique({
        where: { id: input.branchId },
        select: { id: true },
      });
      const semester = await prisma.semester.findUnique({
        where: { id: input.semesterId },
        select: { id: true },
      });
      if (!branch || !semester) {
        throw new AppError(
          "Select a valid branch and semester.",
          400,
          "INVALID_TAXONOMY",
        );
      }

      const subject = await prisma.subject.create({
        data: {
          branchId: input.branchId,
          semesterId: input.semesterId,
          name: input.name,
          code: input.code,
        },
        select: { id: true, name: true, code: true },
      });
      return ok({ subject }, 201);
    }

    throw new AppError("Unknown taxonomy entity.", 400, "INVALID_ENTITY");
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    await apiAdmin();
    const params = new URL(request.url).searchParams;
    const input = deleteSchema.parse({
      entity: params.get("entity") ?? undefined,
      id: params.get("id") ?? undefined,
    });

    if (input.entity === "college") {
      await prisma.college.delete({ where: { id: input.id } });
    } else if (input.entity === "branch") {
      await prisma.branch.delete({ where: { id: input.id } });
    } else if (input.entity === "semester") {
      await prisma.semester.delete({ where: { id: input.id } });
    } else {
      await prisma.subject.delete({ where: { id: input.id } });
    }

    return ok({ success: true });
  } catch (error) {
    return handleError(error);
  }
}
