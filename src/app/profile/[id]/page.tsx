import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookOpen, CalendarDays, GraduationCap, Upload } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { resourceCardInclude } from "@/lib/resources";
import { getSession } from "@/lib/session";
import { ResourceCard } from "@/components/resource-card";
import { Badge, EmptyState, buttonVariants } from "@/components/ui";
import { formatDate, initials } from "@/lib/utils";

type Context = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Context): Promise<Metadata> {
  const { id } = await params;
  const user = await prisma.user
    .findUnique({ where: { id }, select: { name: true } })
    .catch(() => null);
  return { title: user ? user.name : "Profile" };
}

export default async function ProfilePage({ params }: Context) {
  const { id } = await params;
  const [user, session] = await Promise.all([
    prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        bio: true,
        role: true,
        avatarUrl: true,
        createdAt: true,
        college: { select: { name: true } },
        branch: { select: { name: true, code: true } },
        semester: { select: { number: true } },
      },
    }),
    getSession(),
  ]);
  if (!user) notFound();

  const [resources, aggregate, uploadCount] = await Promise.all([
    prisma.resource.findMany({
      where: { uploaderId: user.id, status: "APPROVED" },
      orderBy: { createdAt: "desc" },
      take: 12,
      include: resourceCardInclude,
    }),
    prisma.resource.aggregate({
      where: { uploaderId: user.id, status: "APPROVED" },
      _sum: { downloads: true },
      _avg: { ratingAvg: true },
    }),
    // Only approved uploads are public, so only those may be counted.
    prisma.resource.count({
      where: { uploaderId: user.id, status: "APPROVED" },
    }),
  ]);

  const isOwn = session?.user.id === user.id;

  return (
    <div className="container py-10">
      <div className="flex flex-col gap-6 rounded-[4px] border bg-card p-6 sm:flex-row sm:items-start">
        {user.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={user.avatarUrl}
            alt=""
            className="h-24 w-24 shrink-0 rounded-[3px] border object-cover"
          />
        ) : (
          <span className="grid h-24 w-24 shrink-0 place-items-center rounded-[3px] border bg-secondary font-serif text-3xl font-semibold">
            {initials(user.name)}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-serif text-3xl font-semibold tracking-[-0.015em]">
              {user.name}
            </h1>
            {user.role !== "STUDENT" ? (
              <Badge variant="secondary">
                {user.role === "ADMIN" ? "Admin" : "Moderator"}
              </Badge>
            ) : null}
            {isOwn ? (
              <Link
                href="/settings/profile"
                className="text-xs font-medium text-brand underline decoration-brand/40 underline-offset-4 hover:decoration-brand"
              >
                Manage profile
              </Link>
            ) : null}
          </div>
          {user.bio ? (
            <p className="mt-1 text-sm text-muted-foreground">{user.bio}</p>
          ) : (
            <p className="mt-1 text-sm text-muted-foreground">
              Student contributor on CampusVault.
            </p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-muted-foreground">
            {user.college ? (
              <span className="flex items-center gap-1">
                <GraduationCap className="h-3.5 w-3.5" /> {user.college.name}
              </span>
            ) : null}
            {user.branch ? (
              <span>
                {user.branch.code} — {user.branch.name}
              </span>
            ) : null}
            {user.semester ? <span>Semester {user.semester.number}</span> : null}
            <span className="flex items-center gap-1">
              <CalendarDays className="h-3.5 w-3.5" /> Joined{" "}
              {formatDate(user.createdAt)}
            </span>
            {isOwn ? <span>{user.email}</span> : null}
          </div>
        </div>
        <dl className="grid w-full grid-cols-3 gap-px overflow-hidden rounded-[4px] border bg-border sm:w-auto sm:min-w-[17rem]">
          {[
            ["Uploads", uploadCount.toString()],
            ["Downloads", String(aggregate._sum.downloads ?? 0)],
            [
              "Avg rating",
              aggregate._avg.ratingAvg
                ? aggregate._avg.ratingAvg.toFixed(1)
                : "—",
            ],
          ].map(([label, value]) => (
            <div key={label} className="bg-card p-3 text-center">
              <dt className="font-mono text-[10px] text-muted-foreground">
                {label}
              </dt>
              <dd className="mt-1 font-serif text-xl font-semibold tabular-nums">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </div>

      <section className="mt-10">
        <div className="flex items-end justify-between gap-3">
          <div className="flex-1">
            <h2 className="flex items-baseline gap-2 border-b pb-2 font-serif text-xl font-semibold">
              <BookOpen className="h-4 w-4 self-center text-brand" /> Public
              uploads
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Approved resources shared by {user.name.split(" ")[0]}.
            </p>
          </div>
          {isOwn ? (
            <Link href="/resources/new" className={buttonVariants({ size: "sm" })}>
              <Upload className="h-4 w-4" /> Upload
            </Link>
          ) : uploadCount > resources.length ? (
            <Link
              href={`/resources?uploader=${user.id}`}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              View all uploads
            </Link>
          ) : null}
        </div>

        {resources.length === 0 ? (
          <EmptyState
            className="mt-6"
            title="No public uploads yet"
            description={
              isOwn
                ? "Upload your first resource to see it here."
                : "This student hasn't shared any approved resources yet."
            }
          />
        ) : (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {resources.map((resource) => (
              <ResourceCard key={resource.id} resource={resource} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
