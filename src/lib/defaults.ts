import type { TaxonomyData } from "./types";

/**
 * The college that is preselected in the academic forms.
 *
 * Abes Engineering College is the default: it is the college most of the
 * uploads come from, so the branch and semester lists are already usable
 * instead of asking everybody to pick a college first.
 */
export const DEFAULT_COLLEGE_SLUG = "abes";

export const DEFAULT_COLLEGE_NAME = "Abes Engineering College";

/**
 * Finds the id of the default college in a taxonomy.
 *
 * Returns an empty string when the college is not part of the catalogue, so
 * the form simply asks for a college instead of failing.
 */
export function defaultCollegeId(taxonomy: TaxonomyData): string {
  const bySlug = taxonomy.colleges.find(
    (college) => college.slug === DEFAULT_COLLEGE_SLUG,
  );
  if (bySlug) return bySlug.id;

  const byName = taxonomy.colleges.find(
    (college) => college.name === DEFAULT_COLLEGE_NAME,
  );
  return byName?.id ?? "";
}
