import "server-only";

import { cache } from "react";
import { unstable_cache } from "next/cache";
import { prisma } from "./prisma";

export type TaxonomyBranch = {
  id: string;
  name: string;
  code: string;
  collegeId: string;
};

export type TaxonomyCollege = {
  id: string;
  name: string;
  slug: string;
  city: string | null;
  branches: TaxonomyBranch[];
};

export type TaxonomySemester = { id: string; number: number; label: string };

export type TaxonomySubject = {
  id: string;
  name: string;
  code: string;
  branchId: string;
  semesterId: string;
};

export type Taxonomy = {
  colleges: TaxonomyCollege[];
  semesters: TaxonomySemester[];
  subjects: TaxonomySubject[];
};

/**
 * Loads the colleges, branches, semesters and subjects.
 *
 * The taxonomy changes rarely and is read on nearly every page, so it is
 * cached across requests and tagged. Admin mutations call `revalidateTag`
 * so the catalogue refreshes immediately after a change.
 */
const loadTaxonomy = async (): Promise<Taxonomy> => {
  const [colleges, semesters, subjects] = await Promise.all([
    prisma.college.findMany({
      orderBy: { name: "asc" },
      include: { branches: { orderBy: { name: "asc" } } },
    }),
    prisma.semester.findMany({ orderBy: { number: "asc" } }),
    prisma.subject.findMany({
      orderBy: [{ semesterId: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        code: true,
        branchId: true,
        semesterId: true,
      },
    }),
  ]);

  return {
    colleges: colleges.map((college) => ({
      id: college.id,
      name: college.name,
      slug: college.slug,
      city: college.city,
      branches: college.branches.map((branch) => ({
        id: branch.id,
        name: branch.name,
        code: branch.code,
        collegeId: branch.collegeId,
      })),
    })),
    semesters: semesters.map((semester) => ({
      id: semester.id,
      number: semester.number,
      label: semester.label,
    })),
    subjects,
  };
};

const cachedTaxonomy = unstable_cache(loadTaxonomy, ["taxonomy"], {
  tags: ["taxonomy"],
  // Short enough that a change made outside the admin console (for example
  // by the taxonomy seed) shows up quickly, long enough to keep the catalogue
  // query off the hot path.
  revalidate: 120,
});

/**
 * The taxonomy for the current request.
 *
 * `cache` deduplicates repeated calls inside one render, while the cached
 * wrapper above keeps the result between requests.
 */
export const getTaxonomy = cache(async (): Promise<Taxonomy> =>
  cachedTaxonomy(),
);

/** Tag used to drop the cached taxonomy after an admin change. */
export const TAXONOMY_TAG = "taxonomy";
