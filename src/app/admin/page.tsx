import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getTaxonomy } from "@/lib/taxonomy";
import { AdminConsole } from "@/components/admin-client";
import { Badge } from "@/components/ui";

export const metadata: Metadata = { title: "Admin console" };

export default async function AdminPage() {
  const session = await requireStaff("/admin");
  const isAdmin = session.user.role === "ADMIN";

  const [pending, reports] = await Promise.all([
    prisma.resource.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "asc" },
      take: 50,
      include: {
        uploader: { select: { name: true, email: true } },
        subject: { select: { name: true, code: true } },
        branch: { select: { code: true } },
        semester: { select: { number: true } },
        college: { select: { name: true } },
      },
    }),
    prisma.report.findMany({
      where: { status: "OPEN" },
      orderBy: { createdAt: "asc" },
      take: 50,
      include: {
        reporter: { select: { name: true, email: true } },
        resource: {
          select: {
            id: true,
            title: true,
            status: true,
            subject: { select: { name: true, code: true } },
          },
        },
      },
    }),
  ]);

  // Only admins can manage users and taxonomy; don't ship those records to
  // moderator sessions at all.
  const [users, taxonomy] = isAdmin
    ? await Promise.all([
        prisma.user.findMany({
          orderBy: { createdAt: "desc" },
          take: 100,
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            emailVerified: true,
            createdAt: true,
            _count: { select: { uploadedResources: true } },
          },
        }),
        getTaxonomy(),
      ])
    : [[], { colleges: [], semesters: [], subjects: [] }];

  return (
    <div className="container py-10">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b pb-5">
        <div className="border-l-2 border-brand pl-4">
          <p className="flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5" /> Staff / moderation desk
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold tracking-[-0.015em]">
            Admin console
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Moderate uploads and reports, manage users, and keep the academic
            taxonomy tidy.
          </p>
        </div>
        <div className="flex gap-2">
          <Badge variant="warning">{pending.length} pending</Badge>
          <Badge variant="destructive">{reports.length} reports</Badge>
        </div>
      </div>

      <div className="mt-8">
        <AdminConsole
          pending={pending}
          reports={reports}
          users={users}
          taxonomy={taxonomy}
          currentUserId={session.user.id}
          isAdmin={isAdmin}
        />
      </div>
    </div>
  );
}
