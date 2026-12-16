/* -------------------------------------------------------------------------- */
/*                              Structured data                               */
/* -------------------------------------------------------------------------- */

/**
 * The fields a resource page needs to describe a learning resource with
 * schema.org markup. Kept as a plain type so the builder can be unit tested
 * without touching the database.
 */
export type LearningResourceInput = {
  id: string;
  title: string;
  description: string;
  type: string;
  subject: { name: string; code: string };
  semester: { number: number };
  ratingAvg: number;
  ratingCount: number;
  createdAt: Date;
  updatedAt: Date;
};

/**
 * Builds the `LearningResource` payload for a resource detail page.
 *
 * The aggregate rating is only included when somebody actually rated the
 * resource: emitting `ratingValue: 0` would tell search engines that the
 * average is zero rather than that there is no rating yet.
 */
export function buildLearningResourceJsonLd(resource: LearningResourceInput) {
  return {
    "@context": "https://schema.org",
    "@type": "LearningResource",
    name: resource.title,
    description: resource.description,
    url: `/resources/${resource.id}`,
    learningResourceType: resource.type,
    educationalLevel: `Semester ${resource.semester.number}`,
    about: {
      "@type": "Course",
      name: resource.subject.name,
      courseCode: resource.subject.code,
    },
    datePublished: resource.createdAt.toISOString(),
    dateModified: resource.updatedAt.toISOString(),
    inLanguage: "en",
    isAccessibleForFree: true,
    ...(resource.ratingCount > 0
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: Number(resource.ratingAvg.toFixed(1)),
            ratingCount: resource.ratingCount,
            bestRating: 5,
            worstRating: 1,
          },
        }
      : {}),
  };
}

/**
 * Serialises structured data for a `<script type="application/ld+json">` tag.
 *
 * `<` is escaped so a title that contains `</script>` cannot break out of the
 * tag and inject markup into the page.
 */
export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
