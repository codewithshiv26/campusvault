"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  Check,
  Database,
  FileText,
  Plus,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Label,
  Select,
  Spinner,
} from "@/components/ui";
import { REPORT_REASONS, RESOURCE_TYPE_LABELS } from "@/lib/constants";
import { apiFetch, patchJson, postJson } from "@/lib/client";
import { formatBytes, formatDate } from "@/lib/utils";
import type { TaxonomyData } from "@/lib/types";

export type PendingResourceData = {
  id: string;
  title: string;
  type: string;
  createdAt: string | Date;
  fileName: string;
  fileSize: number;
  uploader: { name: string; email: string };
  subject: { name: string; code: string };
  branch: { code: string };
  semester: { number: number };
  college: { name: string };
};

export type OpenReportData = {
  id: string;
  reason: string;
  details: string | null;
  createdAt: string | Date;
  reporter: { name: string; email: string };
  resource: {
    id: string;
    title: string;
    status: string;
    subject: { name: string; code: string };
  };
};

export type AdminUserData = {
  id: string;
  name: string;
  email: string;
  role: string;
  emailVerified: string | Date | null;
  createdAt: string | Date;
  _count: { uploadedResources: number };
};

type Tab = "moderation" | "users" | "taxonomy";

const TABS: { id: Tab; label: string; icon: typeof ShieldCheck }[] = [
  { id: "moderation", label: "Moderation", icon: ShieldCheck },
  { id: "users", label: "Users", icon: Users },
  { id: "taxonomy", label: "Taxonomy", icon: Database },
];

function reasonLabel(reason: string) {
  return REPORT_REASONS.find((item) => item.value === reason)?.label ?? reason;
}

export function AdminConsole({
  pending,
  reports,
  users,
  taxonomy,
  currentUserId,
  isAdmin,
}: {
  pending: PendingResourceData[];
  reports: OpenReportData[];
  users: AdminUserData[];
  taxonomy: TaxonomyData;
  currentUserId: string;
  isAdmin: boolean;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("moderation");
  const [busy, setBusy] = useState<string | null>(null);
  const tabs = isAdmin
    ? TABS
    : TABS.filter((item) => item.id === "moderation");

  async function moderate(id: string, status: "APPROVED" | "REJECTED") {
    setBusy(id);
    try {
      await patchJson("/api/admin/resources", { id, status });
      toast.success(status === "APPROVED" ? "Approved." : "Rejected.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Action failed.");
    } finally {
      setBusy(null);
    }
  }

  async function removeResource(id: string) {
    if (!window.confirm("Delete this resource permanently? This cannot be undone.")) {
      return;
    }
    setBusy(id);
    try {
      await apiFetch(`/api/admin/resources?id=${id}`, { method: "DELETE" });
      toast.success("Resource deleted.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Delete failed.");
    } finally {
      setBusy(null);
    }
  }

  async function resolveReport(id: string, status: "RESOLVED" | "DISMISSED") {
    setBusy(id);
    try {
      await patchJson("/api/admin/reports", { id, status });
      toast.success(status === "RESOLVED" ? "Report resolved." : "Report dismissed.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Action failed.");
    } finally {
      setBusy(null);
    }
  }

  async function updateRole(id: string, role: string) {
    setBusy(id);
    try {
      await patchJson("/api/admin/users", { id, role });
      toast.success("Role updated.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Update failed.");
    } finally {
      setBusy(null);
    }
  }

  async function deleteTaxonomy(
    entity: "college" | "branch" | "semester" | "subject",
    id: string,
  ) {
    if (
      !window.confirm(
        `Delete this ${entity}? Everything nested under it will also be removed.`,
      )
    ) {
      return;
    }
    setBusy(id);
    try {
      await apiFetch(`/api/admin/taxonomy?entity=${entity}&id=${id}`, {
        method: "DELETE",
      });
      toast.success(`${entity} deleted.`);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Delete failed.");
    } finally {
      setBusy(null);
    }
  }

  async function createTaxonomy(
    event: FormEvent<HTMLFormElement>,
    entity: "college" | "branch" | "semester" | "subject",
  ) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setBusy(`create-${entity}`);
    try {
      await postJson("/api/admin/taxonomy", {
        entity,
        name: form.get("name"),
        city: form.get("city") || undefined,
        collegeId: form.get("collegeId") || undefined,
        branchId: form.get("branchId") || undefined,
        semesterId: form.get("semesterId") || undefined,
        code: form.get("code") || undefined,
        number: form.get("number") || undefined,
        label: form.get("label") || undefined,
      });
      toast.success(`${entity} created.`);
      formElement.reset();
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Create failed.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2 border-b pb-4">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`inline-flex items-center gap-2 rounded-[3px] border px-3 py-1.5 font-mono text-[11px] font-medium transition-colors ${
              tab === item.id
                ? "border-brand bg-brand text-brand-foreground"
                : "bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            <item.icon className="h-4 w-4" />
            {item.label}
            {item.id === "moderation" && pending.length + reports.length > 0 ? (
              <span className="rounded-[2px] border border-amber-600/30 bg-amber-500/20 px-1.5 text-[10px] font-semibold tabular-nums text-amber-800 dark:text-amber-300">
                {pending.length + reports.length}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      {tab === "moderation" ? (
        <div className="grid gap-6 xl:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between font-serif text-lg">
                Pending uploads
                <Badge variant="warning">{pending.length}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {pending.length === 0 ? (
                <EmptyState
                  title="No pending uploads"
                  description="New resources awaiting approval will appear here."
                  icon={<Check className="h-5 w-5" />}
                  className="py-10"
                />
              ) : (
                pending.map((resource) => (
                  <div key={resource.id} className="rounded-[4px] border bg-secondary/20 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          href={`/resources/${resource.id}`}
                          className="line-clamp-2 font-serif text-base font-semibold decoration-brand/40 underline-offset-4 hover:underline"
                        >
                          {resource.title}
                        </Link>
                        <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                          {RESOURCE_TYPE_LABELS[resource.type] ?? resource.type} /{" "}
                          {resource.branch.code} / Sem {resource.semester.number} /{" "}
                          {resource.subject.code}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                          {resource.uploader.name} /{" "}
                          {formatDate(resource.createdAt)} /{" "}
                          {formatBytes(resource.fileSize)}
                        </p>
                      </div>
                      <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        onClick={() => moderate(resource.id, "APPROVED")}
                        disabled={busy === resource.id}
                      >
                        <Check className="h-3.5 w-3.5" /> Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => moderate(resource.id, "REJECTED")}
                        disabled={busy === resource.id}
                      >
                        <X className="h-3.5 w-3.5" /> Reject
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive"
                        onClick={() => removeResource(resource.id)}
                        disabled={busy === resource.id}
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between font-serif text-lg">
                Open reports
                <Badge variant="destructive">{reports.length}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {reports.length === 0 ? (
                <EmptyState
                  title="No open reports"
                  description="Community reports will show up here for review."
                  icon={<ShieldCheck className="h-5 w-5" />}
                  className="py-10"
                />
              ) : (
                reports.map((report) => (
                  <div key={report.id} className="rounded-[4px] border bg-secondary/20 p-3">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium">
                          {reasonLabel(report.reason)}
                        </p>
                        <Link
                          href={`/resources/${report.resource.id}`}
                          className="line-clamp-1 text-sm decoration-brand/40 underline-offset-4 hover:underline"
                        >
                          {report.resource.title}
                        </Link>
                        {report.details ? (
                          <p className="mt-1 text-xs text-muted-foreground">
                            “{report.details}”
                          </p>
                        ) : null}
                        <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                          Reported by {report.reporter.name} /{" "}
                          {formatDate(report.createdAt)}
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => resolveReport(report.id, "DISMISSED")}
                        disabled={busy === report.id}
                      >
                        Dismiss
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => moderate(report.resource.id, "APPROVED")}
                        disabled={busy === report.resource.id}
                      >
                        Keep & resolve
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive"
                        onClick={() => removeResource(report.resource.id)}
                        disabled={busy === report.resource.id}
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete resource
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {tab === "users" ? (
        <Card>
          <CardHeader>
            <CardTitle className="font-serif text-lg">Users</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">
                  Students, their upload counts and their current roles
                </caption>
                <thead className="border-b font-mono text-[10px] text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-2 py-2">Student</th>
                    <th scope="col" className="px-2 py-2">Uploads</th>
                    <th scope="col" className="px-2 py-2">Joined</th>
                    <th scope="col" className="px-2 py-2">Role</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr key={user.id} className="border-b transition-colors last:border-0 hover:bg-secondary/30">
                      <td className="px-2 py-3">
                        <p className="font-medium">{user.name}</p>
                        <p className="text-xs text-muted-foreground">{user.email}</p>
                      </td>
                      <td className="px-2 py-3 tabular-nums">
                        {user._count.uploadedResources}
                      </td>
                      <td className="px-2 py-3 text-xs text-muted-foreground">
                        {formatDate(user.createdAt)}
                      </td>
                      <td className="px-2 py-3">
                        <div className="flex items-center gap-2">
                          <select
                            value={user.role}
                            onChange={(event) => updateRole(user.id, event.target.value)}
                            disabled={busy === user.id || user.id === currentUserId}
                            aria-label={`Role for ${user.name}`}
                            className="h-8 rounded-[3px] border border-input bg-card px-2 text-xs"
                          >
                            <option value="STUDENT">Student</option>
                            <option value="MODERATOR">Moderator</option>
                            <option value="ADMIN">Admin</option>
                          </select>
                          {busy === user.id ? <Spinner /> : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {tab === "taxonomy" ? (
        <div className="grid gap-6 xl:grid-cols-2">
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="font-serif text-lg">Add college</CardTitle>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={(event) => createTaxonomy(event, "college")}
                  className="space-y-3"
                >
                  <div className="space-y-1.5">
                    <Label htmlFor="college-name">Name</Label>
                    <Input id="college-name" name="name" required minLength={2} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="college-city">City</Label>
                    <Input id="college-city" name="city" />
                  </div>
                  <Button type="submit" size="sm" disabled={busy === "create-college"}>
                    <Plus className="h-4 w-4" /> Add college
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="font-serif text-lg">Add semester</CardTitle>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={(event) => createTaxonomy(event, "semester")}
                  className="space-y-3"
                >
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="semester-number">Number</Label>
                      <Input
                        id="semester-number"
                        name="number"
                        type="number"
                        min={1}
                        max={12}
                        required
                        placeholder="8"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="semester-label">
                        Label <span className="text-muted-foreground">(optional)</span>
                      </Label>
                      <Input
                        id="semester-label"
                        name="label"
                        maxLength={40}
                        placeholder="Semester 8"
                      />
                    </div>
                  </div>
                  <Button type="submit" size="sm" disabled={busy === "create-semester"}>
                    <Plus className="h-4 w-4" /> Add semester
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="font-serif text-lg">Add branch</CardTitle>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={(event) => createTaxonomy(event, "branch")}
                  className="space-y-3"
                >
                  <div className="space-y-1.5">
                    <Label htmlFor="branch-college">College</Label>
                    <Select id="branch-college" name="collegeId" required defaultValue="">
                      <option value="" disabled>
                        Select college
                      </option>
                      {taxonomy.colleges.map((college) => (
                        <option key={college.id} value={college.id}>
                          {college.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="branch-name">Name</Label>
                      <Input id="branch-name" name="name" required minLength={2} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="branch-code">Code</Label>
                      <Input id="branch-code" name="code" required maxLength={12} />
                    </div>
                  </div>
                  <Button type="submit" size="sm" disabled={busy === "create-branch"}>
                    <Plus className="h-4 w-4" /> Add branch
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="font-serif text-lg">Add subject</CardTitle>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={(event) => createTaxonomy(event, "subject")}
                  className="space-y-3"
                >
                  <div className="space-y-1.5">
                    <Label htmlFor="subject-branch">Branch</Label>
                    <Select id="subject-branch" name="branchId" required defaultValue="">
                      <option value="" disabled>
                        Select branch
                      </option>
                      {taxonomy.colleges.map((college) => (
                        <optgroup key={college.id} label={college.name}>
                          {college.branches.map((branch) => (
                            <option key={branch.id} value={branch.id}>
                              {branch.code} — {branch.name}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="subject-semester">Semester</Label>
                    <Select id="subject-semester" name="semesterId" required defaultValue="">
                      <option value="" disabled>
                        Select semester
                      </option>
                      {taxonomy.semesters.map((semester) => (
                        <option key={semester.id} value={semester.id}>
                          {semester.label}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="subject-name">Name</Label>
                      <Input id="subject-name" name="name" required minLength={2} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="subject-code">Code</Label>
                      <Input id="subject-code" name="code" required maxLength={16} />
                    </div>
                  </div>
                  <Button type="submit" size="sm" disabled={busy === "create-subject"}>
                    <Plus className="h-4 w-4" /> Add subject
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="font-serif text-lg">Current structure</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {taxonomy.colleges.map((college) => (
                <div key={college.id} className="rounded-[4px] border bg-secondary/20 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium">{college.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {college.city ?? "—"} · /{college.slug}
                      </p>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="text-destructive"
                      onClick={() => deleteTaxonomy("college", college.id)}
                      disabled={busy === college.id}
                      aria-label="Delete college"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  <ul className="mt-2 space-y-1.5">
                    {college.branches.map((branch) => (
                      <li
                        key={branch.id}
                        className="flex items-center justify-between gap-2 rounded-[3px] bg-secondary/60 px-2 py-1.5 font-mono text-[11px]"
                      >
                        <span>
                          <span className="font-medium">{branch.code}</span> —{" "}
                          {branch.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => deleteTaxonomy("branch", branch.id)}
                          disabled={busy === branch.id}
                          className="text-muted-foreground hover:text-destructive"
                          aria-label="Delete branch"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}

              <div className="rounded-[4px] border bg-secondary/20 p-3">
                <p className="text-sm font-medium">Semesters</p>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {taxonomy.semesters.map((semester) => (
                    <li key={semester.id}>
                      <button
                        type="button"
                        onClick={() => deleteTaxonomy("semester", semester.id)}
                        disabled={busy === semester.id}
                        className="inline-flex items-center gap-1.5 rounded-[3px] border bg-card px-2 py-1 font-mono text-[11px] hover:border-destructive hover:text-destructive"
                        aria-label={`Delete ${semester.label}`}
                        title="Delete semester"
                      >
                        {semester.label}
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-xs text-muted-foreground">
                  Deleting a semester also removes its subjects and resources.
                </p>
              </div>

              <div className="rounded-[4px] border bg-secondary/20 p-3">
                <p className="text-sm font-medium">Delete a subject</p>
                <div className="mt-2 flex gap-2">
                  <Select
                    id="delete-subject"
                    defaultValue=""
                    onChange={(event) => {
                      const value = event.target.value;
                      if (value) {
                        deleteTaxonomy("subject", value);
                        event.target.value = "";
                      }
                    }}
                  >
                    <option value="">Select subject…</option>
                    {taxonomy.subjects.map((subject) => (
                      <option key={subject.id} value={subject.id}>
                        {subject.code} — {subject.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  {taxonomy.subjects.length} subjects total.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
