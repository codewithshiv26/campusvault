import "server-only";

import { Prisma, type Role } from "@prisma/client";
import { prisma } from "./prisma";
import { isStaff } from "./auth";
import { PAGE_SIZE } from "./constants";
import type { ResourceQuery } from "./validation";

export const resourceCardInclude = {
  uploader: { select: { id: true, name: true, avatarUrl: true } },
  college: { select: { id: true, name: true, slug: true } },
  branch: { select: { id: true, name: true, code: true } },
  semester: { select: { id: true, number: true, label: true } },
  subject: { select: { id: true, name: true, code: true } },
  tags: { include: { tag: { select: { name: true, slug: true } } } },
  _count: {
    select: { comments: { where: { deletedAt: null } }, likes: true },
  },
} satisfies Prisma.ResourceInclude;

export const resourceDetailInclude = {
  uploader: {
    select: {
      id: true,
      name: true,
      avatarUrl: true,
      bio: true,
      createdAt: true,
    },
  },
  college: { select: { id: true, name: true, slug: true } },
  branch: { select: { id: true, name: true, code: true } },
  semester: { select: { id: true, number: true, label: true } },
  subject: { select: { id: true, name: true, code: true } },
  tags: { include: { tag: { select: { name: true, slug: true } } } },
  versions: {
    orderBy: { version: "desc" },
    include: { createdBy: { select: { id: true, name: true } } },
  },
  comments: {
    where: { deletedAt: null },
    orderBy: { createdAt: "asc" },
    take: 100,
    include: {
      user: {
        select: { id: true, name: true, avatarUrl: true, role: true },
      },
    },
  },
  _count: {
    select: {
      comments: { where: { deletedAt: null } },
      downloadsLog: true,
      bookmarks: true,
      likes: true,
    },
  },
} satisfies Prisma.ResourceInclude;

export type Viewer = { id: string; role: Role } | null;

export type ListOptions = ResourceQuery & {
  status?: "PENDING" | "APPROVED" | "REJECTED";
  includeAllStatuses?: boolean;
  perPage?: number;
};

export async function listResources(options: ListOptions, viewer: Viewer) {
  const page = Math.max(1, options.page ?? 1);
  const perPage = options.perPage ?? PAGE_SIZE;
  const where: Prisma.ResourceWhereInput = {};

  if (options.includeAllStatuses && viewer && isStaff(viewer.role)) {
    if (options.status) where.status = options.status;
  } else {
    where.status = "APPROVED";
  }

  if (options.college) where.collegeId = options.college;
  if (options.branch) where.branchId = options.branch;
  if (options.semester) where.semesterId = options.semester;
  if (options.subject) where.subjectId = options.subject;
  if (options.type) where.type = options.type;
  if (options.year) where.examYear = options.year;
  if (options.tag) where.tags = { some: { tag: { slug: options.tag } } };
  if (options.uploader) where.uploaderId = options.uploader;

  const q = options.q?.trim();
  if (q) {
    where.OR = [
      { title: { contains: q, mode: "insensitive" } },
      { description: { contains: q, mode: "insensitive" } },
      { subject: { name: { contains: q, mode: "insensitive" } } },
      { subject: { code: { contains: q, mode: "insensitive" } } },
      { tags: { some: { tag: { name: { contains: q, mode: "insensitive" } } } } },
      { uploader: { name: { contains: q, mode: "insensitive" } } },
    ];
  }

  let orderBy: Prisma.ResourceOrderByWithRelationInput[] = [
    { createdAt: "desc" },
  ];
  if (options.sort === "downloads") {
    orderBy = [{ downloads: "desc" }, { createdAt: "desc" }];
  } else if (options.sort === "rating") {
    orderBy = [
      { ratingAvg: "desc" },
      { ratingCount: "desc" },
      { createdAt: "desc" },
    ];
  } else if (options.sort === "title") {
    orderBy = [{ title: "asc" }];
  }

  const [total, items] = await prisma.$transaction([
    prisma.resource.count({ where }),
    prisma.resource.findMany({
      where,
      orderBy,
      skip: (page - 1) * perPage,
      take: perPage,
      include: resourceCardInclude,
    }),
  ]);

  return {
    items,
    total,
    page,
    perPage,
    pageCount: Math.max(1, Math.ceil(total / perPage)),
  };
}

export async function getResourceDetail(id: string, viewer: Viewer) {
  if (!id || id.length > 50) return null;
  const resource = await prisma.resource.findUnique({
    where: { id },
    include: resourceDetailInclude,
  });
  if (!resource) return null;

  const isOwner = viewer?.id === resource.uploaderId;
  const staff = viewer ? isStaff(viewer.role) : false;
  if (resource.status !== "APPROVED" && !isOwner && !staff) return null;

  return resource;
}

export function canManageResource(
  resource: { uploaderId: string },
  viewer: Viewer,
): boolean {
  if (!viewer) return false;
  return resource.uploaderId === viewer.id || isStaff(viewer.role);
}

export async function getTrendingTags(limit = 12) {
  const tags = await prisma.tag.findMany({
    take: limit,
    include: { _count: { select: { resources: true } } },
    orderBy: { resources: { _count: "desc" } },
  });
  return tags
    .filter((tag) => tag._count.resources > 0)
    .map((tag) => ({
      name: tag.name,
      slug: tag.slug,
      count: tag._count.resources,
    }));
}

export async function getPlatformStats() {
  const [resources, downloads, subjects, contributors, colleges] =
    await Promise.all([
      prisma.resource.count({ where: { status: "APPROVED" } }),
      prisma.resource.aggregate({ _sum: { downloads: true } }),
      prisma.subject.count(),
      prisma.user.count({ where: { uploadedResources: { some: {} } } }),
      prisma.college.count(),
    ]);
  return {
    resources,
    downloads: downloads._sum.downloads ?? 0,
    subjects,
    contributors,
    colleges,
  };
}
