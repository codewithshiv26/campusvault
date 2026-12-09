import "server-only";

import { createHash } from "node:crypto";
import type { Prisma, ResourceStatus, Role } from "@prisma/client";
import { prisma } from "./prisma";
import { AppError } from "./errors";
import { slugify } from "./utils";
import { isStaff } from "./auth";
import type { StoredFile } from "./storage";
import { deleteStoredFile } from "./storage";
import type { ResourceInput } from "./validation";

export function approvalRequired(): boolean {
  return process.env.REQUIRE_UPLOAD_APPROVAL === "true";
}

export function hashBuffer(buffer: Buffer): string {
  return createHash("sha256").update(buffer).digest("hex");
}

export function normalizeTags(input: ResourceInput["tags"]): string[] {
  if (!input) return [];
  const raw = Array.isArray(input) ? input : input.split(",");
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const entry of raw) {
    const name = entry.trim().replace(/\s+/g, " ");
    if (name.length < 2 || name.length > 30) continue;
    const slug = slugify(name);
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    tags.push(name.slice(0, 30));
    if (tags.length >= 8) break;
  }
  return tags;
}

async function syncTags(
  tx: Prisma.TransactionClient,
  resourceId: string,
  tags: string[],
) {
  await tx.resourceTag.deleteMany({ where: { resourceId } });
  for (const name of tags) {
    const slug = slugify(name);
    if (!slug) continue;
    const tag = await tx.tag.upsert({
      where: { slug },
      update: {},
      create: { name, slug },
    });
    await tx.resourceTag.upsert({
      where: { resourceId_tagId: { resourceId, tagId: tag.id } },
      update: {},
      create: { resourceId, tagId: tag.id },
    });
  }
}

export async function assertSubjectTaxonomy(input: {
  collegeId: string;
  branchId: string;
  semesterId: string;
  subjectId: string;
}) {
  const subject = await prisma.subject.findUnique({
    where: { id: input.subjectId },
    include: { branch: { select: { collegeId: true } } },
  });
  if (
    !subject ||
    subject.branchId !== input.branchId ||
    subject.semesterId !== input.semesterId ||
    subject.branch.collegeId !== input.collegeId
  ) {
    throw new AppError(
      "The selected subject does not belong to that college, branch and semester.",
      400,
      "TAXONOMY_MISMATCH",
    );
  }
}

export async function createResourceRecord(options: {
  input: ResourceInput;
  file: StoredFile;
  userId: string;
  role: Role;
  fileHash?: string | null;
}) {
  const { input, file, userId, role, fileHash } = options;
  await assertSubjectTaxonomy(input);

  const status: ResourceStatus =
    approvalRequired() && !isStaff(role) ? "PENDING" : "APPROVED";
  const tags = normalizeTags(input.tags);

  return prisma.$transaction(async (tx) => {
    const resource = await tx.resource.create({
      data: {
        title: input.title,
        description: input.description,
        type: input.type,
        status,
        examYear: input.examYear ?? null,
        collegeId: input.collegeId,
        branchId: input.branchId,
        semesterId: input.semesterId,
        subjectId: input.subjectId,
        uploaderId: userId,
        fileUrl: file.url,
        filePublicId: file.publicId,
        fileName: file.fileName,
        fileSize: file.fileSize,
        mimeType: file.mimeType,
        fileHash: fileHash ?? null,
        thumbnailUrl: file.thumbnailUrl,
      },
    });

    await tx.resourceVersion.create({
      data: {
        resourceId: resource.id,
        version: 1,
        fileUrl: file.url,
        filePublicId: file.publicId,
        fileName: file.fileName,
        fileSize: file.fileSize,
        mimeType: file.mimeType,
        changelog: "Initial upload",
        createdById: userId,
      },
    });

    await syncTags(tx, resource.id, tags);
    return resource;
  });
}

export async function updateResourceRecord(options: {
  resourceId: string;
  input: ResourceInput;
  role: Role;
  userId: string;
  newFile?: StoredFile | null;
  newFileHash?: string | null;
  changelog?: string | null;
}) {
  const { resourceId, input, role, userId, newFile, newFileHash, changelog } =
    options;
  await assertSubjectTaxonomy(input);

  const existing = await prisma.resource.findUnique({
    where: { id: resourceId },
    select: { id: true, uploaderId: true, status: true },
  });
  if (!existing) {
    throw new AppError("Resource not found.", 404, "NOT_FOUND");
  }

  const tags = normalizeTags(input.tags);
  let nextStatus: ResourceStatus = existing.status;
  if (newFile && approvalRequired() && !isStaff(role)) {
    nextStatus = "PENDING";
  }

  return prisma.$transaction(async (tx) => {
    if (newFile) {
      const lastVersion = await tx.resourceVersion.findFirst({
        where: { resourceId },
        orderBy: { version: "desc" },
        select: { version: true },
      });
      const version = (lastVersion?.version ?? 0) + 1;
      await tx.resourceVersion.create({
        data: {
          resourceId,
          version,
          fileUrl: newFile.url,
          filePublicId: newFile.publicId,
          fileName: newFile.fileName,
          fileSize: newFile.fileSize,
          mimeType: newFile.mimeType,
          changelog: changelog?.trim() || `Version ${version}`,
          createdById: userId,
        },
      });
    }

    const resource = await tx.resource.update({
      where: { id: resourceId },
      data: {
        title: input.title,
        description: input.description,
        type: input.type,
        examYear: input.examYear ?? null,
        collegeId: input.collegeId,
        branchId: input.branchId,
        semesterId: input.semesterId,
        subjectId: input.subjectId,
        status: nextStatus,
        ...(newFile
          ? {
              fileUrl: newFile.url,
              filePublicId: newFile.publicId,
              fileName: newFile.fileName,
              fileSize: newFile.fileSize,
              mimeType: newFile.mimeType,
              fileHash: newFileHash ?? null,
              thumbnailUrl: newFile.thumbnailUrl,
            }
          : {}),
      },
    });

    await syncTags(tx, resource.id, tags);
    return resource;
  });
}

type ResourceFiles = {
  fileUrl: string;
  filePublicId: string | null;
  versions: { fileUrl: string; filePublicId: string | null }[];
};

/**
 * Remove the stored files of one or more resources.
 *
 * The current file is usually also the file of the latest version, so every
 * file is only deleted once.
 */
async function removeStoredFiles(resources: ResourceFiles[]) {
  const seen = new Set<string>();
  const files = resources
    .flatMap((resource) => [
      { url: resource.fileUrl, publicId: resource.filePublicId },
      ...resource.versions.map((version) => ({
        url: version.fileUrl,
        publicId: version.filePublicId,
      })),
    ])
    .filter((file) => {
      const key = file.publicId ?? file.url;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  await Promise.all(files.map((file) => deleteStoredFile(file)));
}

export async function deleteResourceRecord(resourceId: string) {
  const resource = await prisma.resource.findUnique({
    where: { id: resourceId },
    include: { versions: { select: { fileUrl: true, filePublicId: true } } },
  });
  if (!resource) {
    throw new AppError("Resource not found.", 404, "NOT_FOUND");
  }

  await prisma.resource.delete({ where: { id: resourceId } });

  await removeStoredFiles([resource]);
}

export type TaxonomyEntity = "college" | "branch" | "semester" | "subject";

/**
 * Delete a taxonomy entry.
 *
 * The resources that belong to it are removed by the database through a
 * cascade, so their files have to be collected before the delete and
 * removed afterwards. Otherwise the files would stay in the storage
 * forever, without a record that points to them.
 */
export async function deleteTaxonomyRecord(entity: TaxonomyEntity, id: string) {
  const where = {
    college: { collegeId: id },
    branch: { branchId: id },
    semester: { semesterId: id },
    subject: { subjectId: id },
  }[entity];

  const resources = await prisma.resource.findMany({
    where,
    select: {
      fileUrl: true,
      filePublicId: true,
      versions: { select: { fileUrl: true, filePublicId: true } },
    },
  });

  if (entity === "college") {
    await prisma.college.delete({ where: { id } });
  } else if (entity === "branch") {
    await prisma.branch.delete({ where: { id } });
  } else if (entity === "semester") {
    await prisma.semester.delete({ where: { id } });
  } else {
    await prisma.subject.delete({ where: { id } });
  }

  await removeStoredFiles(resources);
}
