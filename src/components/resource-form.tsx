"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { AlertCircle, FileUp, UploadCloud, X } from "lucide-react";
import {
  Button,
  Input,
  Label,
  Select,
  Spinner,
  Textarea,
} from "@/components/ui";
import { PdfPreview } from "@/components/pdf-preview";
import {
  ACCEPT_ATTRIBUTE,
  MIME_BY_EXTENSION,
  RESOURCE_TYPES,
} from "@/lib/constants";
import {
  apiFetch,
  uploadToCloudinary,
  uploadToSupabase,
  type CloudinarySignature,
  type SupabaseUploadTarget,
} from "@/lib/client";
import { cn, formatBytes } from "@/lib/utils";
import { defaultCollegeId } from "@/lib/defaults";
import type { TaxonomyData } from "@/lib/types";

type InitialResource = {
  id: string;
  title: string;
  description: string;
  type: string;
  collegeId: string;
  branchId: string;
  semesterId: string;
  subjectId: string;
  examYear: number | null;
  tags: string;
  fileName: string;
  mimeType: string;
};

type SignResponse = {
  configured: boolean;
  driver?: string;
  maxUploadBytes?: number;
  cloudName?: string;
  apiKey?: string;
  timestamp?: number;
  folder?: string;
  signature?: string;
  uploadUrl?: string;
  bucket?: string;
  path?: string;
  token?: string;
  publicUrl?: string;
};

function extensionOf(fileName: string) {
  return fileName.split(".").pop()?.toLowerCase() ?? "";
}

function mimeFor(file: File) {
  return (
    file.type ||
    MIME_BY_EXTENSION[extensionOf(file.name)]?.[0] ||
    "application/octet-stream"
  );
}

export function ResourceForm({
  mode,
  taxonomy,
  maxUploadMb,
  initial,
}: {
  mode: "create" | "edit";
  taxonomy: TaxonomyData;
  maxUploadMb: number;
  initial?: InitialResource;
}) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [collegeId, setCollegeId] = useState(
    initial?.collegeId ?? defaultCollegeId(taxonomy),
  );
  const [branchId, setBranchId] = useState(initial?.branchId ?? "");
  const [semesterId, setSemesterId] = useState(initial?.semesterId ?? "");
  const [subjectId, setSubjectId] = useState(initial?.subjectId ?? "");
  const [type, setType] = useState(initial?.type ?? "PYQ");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The object URL of the selected file has to be released again, otherwise
  // the browser keeps the file in memory until the page is closed.
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const branches = useMemo(
    () =>
      collegeId
        ? taxonomy.colleges.find((college) => college.id === collegeId)?.branches ??
          []
        : [],
    [collegeId, taxonomy.colleges],
  );

  const subjects = useMemo(
    () =>
      taxonomy.subjects.filter(
        (subject) =>
          (!branchId || subject.branchId === branchId) &&
          (!semesterId || subject.semesterId === semesterId),
      ),
    [branchId, semesterId, taxonomy.subjects],
  );

  function pickFile(selected: File | null) {
    setError(null);
    setPreviewUrl(null);
    if (!selected) {
      setFile(null);
      return;
    }
    if (selected.size > maxUploadMb * 1024 * 1024) {
      setError(`File is too large. Maximum size is ${maxUploadMb} MB.`);
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    setFile(selected);
    // Images and PDFs can be shown straight from the browser, so the uploader
    // can check the file before it is published.
    const type = mimeFor(selected);
    if (type.startsWith("image/") || type === "application/pdf") {
      setPreviewUrl(URL.createObjectURL(selected));
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (mode === "create" && !file) {
      setError("Please attach a PDF, DOC/DOCX, PPT/PPTX, PNG or JPG file.");
      return;
    }

    const form = new FormData(event.currentTarget);
    const fields = {
      title: String(form.get("title") ?? ""),
      description: String(form.get("description") ?? ""),
      type,
      collegeId,
      branchId,
      semesterId,
      subjectId,
      examYear: String(form.get("examYear") ?? ""),
      tags: String(form.get("tags") ?? ""),
    };
    const changelog = String(form.get("changelog") ?? "");

    setLoading(true);
    setProgress(0);
    try {
      const endpoint =
        mode === "create"
          ? "/api/resources"
          : `/api/resources/${initial?.id}`;
      const method = mode === "create" ? "POST" : "PATCH";

      let signature: SignResponse | null = null;
      if (file) {
        try {
          signature = await apiFetch<SignResponse>(
            `/api/upload/sign?fileName=${encodeURIComponent(file.name)}`,
          );
        } catch {
          signature = null;
        }
      }

      let payload: { resource: { id: string } };

      if (
        file &&
        signature?.configured &&
        signature.driver === "supabase" &&
        signature.uploadUrl &&
        signature.publicUrl &&
        signature.path
      ) {
        // Supabase: the file goes straight to the bucket over a signed URL.
        const uploaded = await uploadToSupabase(
          file,
          {
            bucket: signature.bucket ?? "campusvault",
            path: signature.path,
            token: signature.token ?? "",
            uploadUrl: signature.uploadUrl,
            publicUrl: signature.publicUrl,
          } satisfies SupabaseUploadTarget,
          setProgress,
        );

        payload = await apiFetch<{ resource: { id: string } }>(endpoint, {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...fields,
            ...(changelog ? { changelog } : {}),
            file: {
              url: uploaded.url,
              publicId: uploaded.path,
              fileName: file.name,
              fileSize: uploaded.bytes,
              mimeType: mimeFor(file),
              thumbnailUrl: null,
            },
          }),
        });
      } else if (
        file &&
        signature?.configured &&
        signature.uploadUrl &&
        signature.apiKey
      ) {
        const uploaded = await uploadToCloudinary(
          file,
          signature as CloudinarySignature,
          setProgress,
        );
        const mimeType = mimeFor(file);
        const ext = extensionOf(file.name);
        let thumbnailUrl: string | null = null;
        if (signature.cloudName && uploaded.publicId) {
          if (mimeType.startsWith("image/")) {
            thumbnailUrl = `https://res.cloudinary.com/${signature.cloudName}/image/upload/c_fill,w_600,h_400/${uploaded.publicId}`;
          } else if (mimeType === "application/pdf") {
            thumbnailUrl = `https://res.cloudinary.com/${signature.cloudName}/image/upload/pg_1,w_600,h_400/${uploaded.publicId}.jpg`;
          }
        }

        payload = await apiFetch<{ resource: { id: string } }>(endpoint, {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...fields,
            ...(changelog ? { changelog } : {}),
            file: {
              url: uploaded.url,
              publicId: uploaded.publicId,
              fileName: file.name,
              fileSize: uploaded.bytes,
              mimeType,
              thumbnailUrl,
              format: uploaded.format || ext,
            },
          }),
        });
      } else {
        const body = new FormData();
        for (const [key, value] of Object.entries(fields)) {
          body.append(key, value);
        }
        if (file) body.append("file", file);
        if (changelog) body.append("changelog", changelog);
        payload = await apiFetch<{ resource: { id: string } }>(endpoint, {
          method,
          body,
        });
      }

      toast.success(
        mode === "create" ? "Resource uploaded." : "Resource updated.",
      );
      router.push(`/resources/${payload.resource.id}`);
      router.refresh();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not save the resource.";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      {error ? (
        <div
        role="alert"
        className="flex items-start gap-2 rounded-[4px] border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
      >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <section className="space-y-4 rounded-[4px] border bg-card p-5">
            <h2 className="border-b pb-2 font-serif text-base font-semibold">
              Resource details
            </h2>
            <div className="space-y-1.5">
              <Label htmlFor="title">Title *</Label>
              <Input
                id="title"
                name="title"
                defaultValue={initial?.title ?? ""}
                placeholder="e.g. DBMS — Previous Year Paper (2023)"
                minLength={3}
                maxLength={140}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="description">Description *</Label>
              <Textarea
                id="description"
                name="description"
                defaultValue={initial?.description ?? ""}
                placeholder="What does this cover? Units, exam type, any notes about accuracy…"
                minLength={10}
                maxLength={5000}
                rows={5}
                required
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="type">Type *</Label>
                <Select
                  id="type"
                  name="type"
                  value={type}
                  onChange={(event) => setType(event.target.value)}
                >
                  {RESOURCE_TYPES.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="examYear">Exam year</Label>
                <Input
                  id="examYear"
                  name="examYear"
                  type="number"
                  min={1990}
                  max={2100}
                  defaultValue={initial?.examYear ?? ""}
                  placeholder="e.g. 2023"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tags">Tags</Label>
              <Input
                id="tags"
                name="tags"
                defaultValue={initial?.tags ?? ""}
                placeholder="dbms, normalization, sql (comma separated, max 8)"
                maxLength={400}
              />
              <p className="text-xs text-muted-foreground">
                Tags make resources easier to find. Keep them short.
              </p>
            </div>
          </section>

          <section className="space-y-4 rounded-[4px] border bg-card p-5">
            <h2 className="border-b pb-2 font-serif text-base font-semibold">
              Where does it belong?
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="collegeId">College *</Label>
                <Select
                  id="collegeId"
                  name="collegeId"
                  value={collegeId}
                  onChange={(event) => {
                    setCollegeId(event.target.value);
                    setBranchId("");
                    setSubjectId("");
                  }}
                  required
                >
                  <option value="">Select college</option>
                  {taxonomy.colleges.map((college) => (
                    <option key={college.id} value={college.id}>
                      {college.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="branchId">Branch *</Label>
                <Select
                  id="branchId"
                  name="branchId"
                  value={branchId}
                  onChange={(event) => {
                    setBranchId(event.target.value);
                    setSubjectId("");
                  }}
                  disabled={!collegeId}
                  required
                >
                  <option value="">{collegeId ? "Select branch" : "Pick a college first"}</option>
                  {branches.map((branch) => (
                    <option key={branch.id} value={branch.id}>
                      {branch.code} — {branch.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="semesterId">Semester *</Label>
                <Select
                  id="semesterId"
                  name="semesterId"
                  value={semesterId}
                  onChange={(event) => {
                    setSemesterId(event.target.value);
                    setSubjectId("");
                  }}
                  required
                >
                  <option value="">Select semester</option>
                  {taxonomy.semesters.map((semester) => (
                    <option key={semester.id} value={semester.id}>
                      {semester.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="subjectId">Subject *</Label>
                <Select
                  id="subjectId"
                  name="subjectId"
                  value={subjectId}
                  onChange={(event) => setSubjectId(event.target.value)}
                  disabled={!branchId || !semesterId}
                  required
                >
                  <option value="">
                    {!branchId || !semesterId
                      ? "Pick branch + semester first"
                      : subjects.length
                        ? "Select subject"
                        : "No subjects for this combination"}
                  </option>
                  {subjects.map((subject) => (
                    <option key={subject.id} value={subject.id}>
                      {subject.code} — {subject.name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          </section>
        </div>

        <div className="space-y-6">
          <section className="rounded-[4px] border bg-card p-5">
            <h2 className="border-b pb-2 font-serif text-base font-semibold">
              {mode === "edit" ? "Replace file (optional)" : "Upload file *"}
            </h2>
            <div className="mt-3">
              <input
                ref={fileInputRef}
                id="file"
                type="file"
                accept={ACCEPT_ATTRIBUTE}
                className="hidden"
                onChange={(event) => pickFile(event.target.files?.[0] ?? null)}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={cn(
                  "flex w-full flex-col items-center justify-center gap-2 rounded-[4px] border-2 border-dashed p-6 text-center transition-colors hover:border-brand/50 hover:bg-brand/5",
                  file ? "border-brand/60 bg-brand/5" : "border-border",
                )}
              >
                <UploadCloud className="h-6 w-6 text-muted-foreground" />
                <span className="text-sm font-medium">
                  {file ? "Choose a different file" : "Click to choose a file"}
                </span>
                <span className="text-xs text-muted-foreground">
                  PDF, DOC/DOCX, PPT/PPTX, PNG, JPG · up to {maxUploadMb} MB
                </span>
              </button>

              {file ? (
                <div className="mt-3 flex items-start gap-2 rounded-[4px] border bg-secondary/30 p-3 text-sm">
                  <FileUp className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{file.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatBytes(file.size)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => pickFile(null)}
                    className="text-muted-foreground hover:text-foreground"
                    aria-label="Remove file"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : initial ? (
                <p className="mt-3 text-xs text-muted-foreground">
                  Current file:{" "}
                  <span className="font-medium text-foreground">
                    {initial.fileName}
                  </span>
                </p>
              ) : null}

              {previewUrl && file ? (
                <figure className="mt-3 overflow-hidden rounded-[4px] border bg-secondary/30">
                  <figcaption className="border-b px-3 py-2 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                    Preview — {file.name}
                  </figcaption>
                  {mimeFor(file) === "application/pdf" ? (
                    <PdfPreview url={previewUrl} fileName={file.name} />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={previewUrl}
                      alt={`Preview of ${file.name}`}
                      className="max-h-[420px] w-full bg-background object-contain"
                    />
                  )}
                </figure>
              ) : null}

              {progress > 0 && progress < 100 ? (
                <div className="mt-3">
                  <div className="h-1.5 w-full overflow-hidden rounded-[2px] bg-muted">
                    <div
                      className="h-full rounded-[2px] bg-brand transition-all"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Uploading… {progress}%
                  </p>
                </div>
              ) : null}
            </div>

            {mode === "edit" ? (
              <div className="mt-4 space-y-1.5">
                <Label htmlFor="changelog">Changelog</Label>
                <Input
                  id="changelog"
                  name="changelog"
                  placeholder="e.g. Added missing page 4"
                  maxLength={200}
                />
                <p className="text-xs text-muted-foreground">
                  Shown in version history when you replace the file.
                </p>
              </div>
            ) : null}
          </section>

          <section className="rounded-[4px] border bg-card p-5 text-sm">
            <h2 className="border-b pb-2 font-serif text-base font-semibold">
              Before you publish
            </h2>
            <ul className="mt-2 space-y-1.5 text-xs text-muted-foreground">
              <li>• Make sure the paper matches the selected semester.</li>
              <li>• Crop out personal information and phone numbers.</li>
              <li>• Don&apos;t upload copyrighted textbooks.</li>
              <li>• You can replace the file later — old versions stay available.</li>
            </ul>
          </section>

          <Button type="submit" className="w-full" size="lg" disabled={loading}>
            {loading ? <Spinner /> : null}
            {loading
              ? "Saving…"
              : mode === "create"
                ? "Publish resource"
                : "Save changes"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="w-full"
            onClick={() => router.back()}
            disabled={loading}
          >
            Cancel
          </Button>
        </div>
      </div>
    </form>
  );
}
