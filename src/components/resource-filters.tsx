"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronDown, Filter, RotateCcw, Search } from "lucide-react";
import {
  Button,
  Input,
  Label,
  Select,
} from "@/components/ui";
import { cn } from "@/lib/utils";
import {
  RESOURCE_TYPES,
  SORT_OPTIONS,
} from "@/lib/constants";
import type { Taxonomy } from "@/lib/taxonomy";

type Current = {
  q?: string;
  college?: string;
  branch?: string;
  semester?: string;
  subject?: string;
  type?: string;
  year?: string;
  tag?: string;
  sort?: string;
  uploader?: string;
};

export function ResourceFilters({
  taxonomy,
  current,
}: {
  taxonomy: Taxonomy;
  current: Current;
}) {
  const [collegeId, setCollegeId] = useState(current.college ?? "");
  const [branchId, setBranchId] = useState(current.branch ?? "");
  const [semesterId, setSemesterId] = useState(current.semester ?? "");
  const [subjectId, setSubjectId] = useState(current.subject ?? "");

  const branches = collegeId
    ? taxonomy.colleges.find((college) => college.id === collegeId)?.branches ?? []
    : taxonomy.colleges.flatMap((college) =>
        college.branches.map((branch) => ({
          ...branch,
          collegeName: college.name,
        })),
      );

  const subjects = taxonomy.subjects.filter(
    (subject) =>
      (!branchId || subject.branchId === branchId) &&
      (!semesterId || subject.semesterId === semesterId),
  );

  // The subject list is only usable once a branch and a semester are picked,
  // but a subject can be applied on its own (the resource breadcrumb links
  // to `/resources?subject=…`). Keep that filter alive when the form is
  // submitted again.
  const subjectLocked = !branchId || !semesterId;

  const hasFilters = Boolean(
    current.q ||
      current.college ||
      current.branch ||
      current.semester ||
      current.subject ||
      current.type ||
      current.year ||
      current.tag ||
      current.uploader,
  );

  // On a phone the filter panel is taller than the results it refines, so it
  // starts collapsed. When a filter is already applied it opens, because the
  // visitor has to be able to see what is narrowing the archive.
  const [open, setOpen] = useState(hasFilters);

  return (
    <form
      action="/resources"
      method="get"
      className="rounded-[4px] border bg-card p-4 lg:sticky lg:top-20"
    >
      <div className="mb-4 flex items-center justify-between gap-2 border-b pb-3">
        <h2 className="flex items-center gap-2 font-serif text-base font-semibold">
          <Filter className="h-4 w-4 text-brand" /> Refine the shelf
        </h2>
        <div className="flex items-center gap-3">
          {hasFilters ? (
            <Link
              href="/resources"
              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            >
              <RotateCcw className="h-3 w-3" /> Clear
            </Link>
          ) : null}
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-controls="filter-fields"
            className="inline-flex items-center gap-1 text-xs font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-brand lg:hidden"
          >
            {open ? "Hide" : "Show"}
            <ChevronDown
              className={cn(
                "h-3.5 w-3.5 transition-transform",
                open && "rotate-180",
              )}
            />
          </button>
        </div>
      </div>

      <div
        id="filter-fields"
        className={cn("space-y-4", open ? "block" : "hidden lg:block")}
      >
        <div className="space-y-1.5">
          <Label htmlFor="filter-q">Search</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              id="filter-q"
              name="q"
              defaultValue={current.q ?? ""}
              placeholder="Subject, topic, tag…"
              className="pl-8"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="filter-type">Resource type</Label>
          <Select id="filter-type" name="type" defaultValue={current.type ?? ""}>
            <option value="">All types</option>
            {RESOURCE_TYPES.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="filter-college">College</Label>
          <Select
            id="filter-college"
            name="college"
            value={collegeId}
            onChange={(event) => {
              setCollegeId(event.target.value);
              setBranchId("");
              setSubjectId("");
            }}
          >
            <option value="">All colleges</option>
            {taxonomy.colleges.map((college) => (
              <option key={college.id} value={college.id}>
                {college.name}
              </option>
            ))}
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="filter-branch">Branch</Label>
          <Select
            id="filter-branch"
            name="branch"
            value={branchId}
            onChange={(event) => {
              setBranchId(event.target.value);
              setSubjectId("");
            }}
          >
            <option value="">All branches</option>
            {branches.map((branch) => (
              <option key={branch.id} value={branch.id}>
                {"collegeName" in branch
                  ? `${branch.collegeName} — ${branch.code}`
                  : `${branch.code} — ${branch.name}`}
              </option>
            ))}
          </Select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="filter-semester">Semester</Label>
            <Select
              id="filter-semester"
              name="semester"
              value={semesterId}
              onChange={(event) => {
                setSemesterId(event.target.value);
                setSubjectId("");
              }}
            >
              <option value="">All</option>
              {taxonomy.semesters.map((semester) => (
                <option key={semester.id} value={semester.id}>
                  Sem {semester.number}
                </option>
              ))}
            </Select>
          </div>


          <div className="space-y-1.5">
            <Label htmlFor="filter-year">Exam year</Label>
            <Input
              id="filter-year"
              name="year"
              type="number"
              inputMode="numeric"
              min={1990}
              max={2100}
              defaultValue={current.year ?? ""}
              placeholder="Any"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="filter-subject">Subject</Label>
          <Select
            id="filter-subject"
            name="subject"
            value={subjectId}
            onChange={(event) => setSubjectId(event.target.value)}
            disabled={subjectLocked}
          >
            <option value="">
              {subjectLocked ? "Pick branch + semester" : "All subjects"}
            </option>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.code} / {subject.name}
              </option>
            ))}
          </Select>
          {subjectLocked ? (
            <input type="hidden" name="subject" value={subjectId} />
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="filter-sort">Sort by</Label>
          <Select id="filter-sort" name="sort" defaultValue={current.sort ?? "newest"}>
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </div>

        {current.tag ? (
          <input type="hidden" name="tag" value={current.tag} />
        ) : null}
        {current.uploader ? (
          <input type="hidden" name="uploader" value={current.uploader} />
        ) : null}

        <Button type="submit" className="w-full">
          Apply filters
        </Button>
      </div>

      <div className="mt-5 border-t pt-4">
        <p className="mb-2 font-mono text-[11px] text-muted-foreground">
          Quick picks
        </p>
        <div className="flex flex-wrap gap-x-3 gap-y-1">
          {RESOURCE_TYPES.slice(0, 4).map((type) => (
            <Link
              key={type.value}
              href={`/resources?type=${type.value}`}
              className="text-xs text-muted-foreground underline decoration-border underline-offset-4 transition-colors hover:text-foreground hover:decoration-brand"
            >
              {type.label}
            </Link>
          ))}
        </div>
      </div>
    </form>
  );
}
