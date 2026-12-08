import "server-only";

import { cache } from "react";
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

export const getTaxonomy = cache(async (): Promise<Taxonomy> => {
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
});
