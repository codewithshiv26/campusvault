export type TaxonomyBranchData = {
  id: string;
  name: string;
  code: string;
  collegeId: string;
};

export type TaxonomyCollegeData = {
  id: string;
  name: string;
  slug: string;
  city: string | null;
  branches: TaxonomyBranchData[];
};

export type TaxonomySemesterData = {
  id: string;
  number: number;
  label: string;
};

export type TaxonomySubjectData = {
  id: string;
  name: string;
  code: string;
  branchId: string;
  semesterId: string;
};

export type TaxonomyData = {
  colleges: TaxonomyCollegeData[];
  semesters: TaxonomySemesterData[];
  subjects: TaxonomySubjectData[];
};
