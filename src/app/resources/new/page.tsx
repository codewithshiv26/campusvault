import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { ResourceForm } from "@/components/resource-form";
import { requireUser } from "@/lib/auth";
import { getTaxonomy } from "@/lib/taxonomy";
import { maxUploadMb } from "@/lib/constants";

export const metadata: Metadata = { title: "Upload a resource" };

export default async function NewResourcePage() {
  await requireUser("/resources/new");
  const taxonomy = await getTaxonomy();

  return (
    <div className="container max-w-6xl py-8">
      <Link
        href="/resources"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" /> Back to resources
      </Link>
      <div className="mt-4 border-b pb-5">
        <div className="border-l-2 border-brand pl-4">
          <p className="font-mono text-[11px] text-muted-foreground">
            Archive / new record
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold tracking-[-0.015em]">
            Upload a resource
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
            Share a previous year paper, notes, test paper or important
            questions. Pick the right college, branch and semester so your batch
            can actually find it.
          </p>
        </div>
      </div>

      <div className="mt-8">
        <ResourceForm
          mode="create"
          taxonomy={taxonomy}
          maxUploadMb={maxUploadMb()}
        />
      </div>
    </div>
  );
}
