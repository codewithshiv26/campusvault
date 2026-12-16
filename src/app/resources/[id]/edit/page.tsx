import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { ResourceForm } from "@/components/resource-form";
import { requireUser } from "@/lib/auth";
import { canManageResource, getResourceDetail } from "@/lib/resources";
import { getTaxonomy } from "@/lib/taxonomy";
import { maxUploadMb } from "@/lib/constants";

type Context = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Edit resource" };

export default async function EditResourcePage({ params }: Context) {
  const { id } = await params;
  const session = await requireUser(`/resources/${id}/edit`);
  const resource = await getResourceDetail(id, session.user);

  if (!resource || !canManageResource(resource, session.user)) {
    notFound();
  }

  const taxonomy = await getTaxonomy();

  return (
    <div className="container max-w-6xl py-8">
      <Link
        href={`/resources/${resource.id}`}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" /> Back to resource
      </Link>
      <div className="mt-4 border-b pb-5">
        <div className="border-l-2 border-brand pl-4">
          <p className="font-mono text-[11px] text-muted-foreground">
            Archive / revise record
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold tracking-[-0.015em]">
            Edit resource
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
            Fix the metadata or replace the file. Replacing the file creates a
            new version and keeps the old one downloadable.
          </p>
        </div>
      </div>

      <div className="mt-8">
        <ResourceForm
          mode="edit"
          taxonomy={taxonomy}
          maxUploadMb={maxUploadMb()}
          initial={{
            id: resource.id,
            title: resource.title,
            description: resource.description,
            type: resource.type,
            collegeId: resource.collegeId,
            branchId: resource.branchId,
            semesterId: resource.semesterId,
            subjectId: resource.subjectId,
            examYear: resource.examYear,
            tags: resource.tags.map(({ tag }) => tag.name).join(", "),
            fileName: resource.fileName,
            mimeType: resource.mimeType,
          }}
        />
      </div>
    </div>
  );
}
