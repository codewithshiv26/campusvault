import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";

// Always render at request time so the build never depends on the database
// and newly approved resources appear immediately.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(
    /\/$/,
    "",
  );

  const staticPages: MetadataRoute.Sitemap = [
    { url: `${base}/`, changeFrequency: "daily", priority: 1 },
    { url: `${base}/resources`, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/login`, changeFrequency: "monthly", priority: 0.3 },
    { url: `${base}/register`, changeFrequency: "monthly", priority: 0.3 },
  ];

  try {
    const resources = await prisma.resource.findMany({
      where: { status: "APPROVED" },
      orderBy: { updatedAt: "desc" },
      take: 500,
      select: { id: true, updatedAt: true },
    });
    return [
      ...staticPages,
      ...resources.map((resource) => ({
        url: `${base}/resources/${resource.id}`,
        lastModified: resource.updatedAt,
        changeFrequency: "weekly" as const,
        priority: 0.7,
      })),
    ];
  } catch {
    // Never fail the build because the database is unreachable.
    return staticPages;
  }
}
