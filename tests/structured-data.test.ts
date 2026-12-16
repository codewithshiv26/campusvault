import { describe, expect, it } from "vitest";
import {
  buildLearningResourceJsonLd,
  serializeJsonLd,
  type LearningResourceInput,
} from "@/lib/structured-data";

const baseResource: LearningResourceInput = {
  id: "resource-1",
  title: "Database Management Systems — Complete Notes",
  description: "Unit-wise notes covering the prescribed syllabus.",
  type: "NOTES",
  subject: { name: "Database Management Systems", code: "CSE42" },
  semester: { number: 4 },
  ratingAvg: 4.6666,
  ratingCount: 3,
  createdAt: new Date("2026-01-02T03:04:05.000Z"),
  updatedAt: new Date("2026-02-03T04:05:06.000Z"),
};

describe("buildLearningResourceJsonLd", () => {
  it("describes the resource as a learning resource", () => {
    const data = buildLearningResourceJsonLd(baseResource);

    expect(data["@context"]).toBe("https://schema.org");
    expect(data["@type"]).toBe("LearningResource");
    expect(data.name).toBe(baseResource.title);
    expect(data.url).toBe("/resources/resource-1");
    expect(data.learningResourceType).toBe("NOTES");
    expect(data.educationalLevel).toBe("Semester 4");
    expect(data.isAccessibleForFree).toBe(true);
  });

  it("links the course and its code", () => {
    const data = buildLearningResourceJsonLd(baseResource);

    expect(data.about).toEqual({
      "@type": "Course",
      name: "Database Management Systems",
      courseCode: "CSE42",
    });
  });

  it("publishes and modifies dates in ISO form", () => {
    const data = buildLearningResourceJsonLd(baseResource);

    expect(data.datePublished).toBe("2026-01-02T03:04:05.000Z");
    expect(data.dateModified).toBe("2026-02-03T04:05:06.000Z");
  });

  it("rounds the average and keeps the count", () => {
    const data = buildLearningResourceJsonLd(baseResource);

    expect(data.aggregateRating).toEqual({
      "@type": "AggregateRating",
      ratingValue: 4.7,
      ratingCount: 3,
      bestRating: 5,
      worstRating: 1,
    });
  });

  it("omits the aggregate rating when nobody rated the resource", () => {
    const data = buildLearningResourceJsonLd({
      ...baseResource,
      ratingAvg: 0,
      ratingCount: 0,
    });

    expect(data.aggregateRating).toBeUndefined();
    expect(data).not.toHaveProperty("aggregateRating");
  });
});

describe("serializeJsonLd", () => {
  it("produces valid JSON", () => {
    const json = serializeJsonLd(buildLearningResourceJsonLd(baseResource));

    expect(() => JSON.parse(json)).not.toThrow();
    expect(JSON.parse(json).name).toBe(baseResource.title);
  });

  it("escapes angle brackets so script tags cannot be injected", () => {
    const json = serializeJsonLd({
      name: "</script><img src=x onerror=alert(1)>",
    });

    expect(json).not.toContain("</script>");
    expect(json).toContain("\\u003c");
    expect(JSON.parse(json).name).toBe("</script><img src=x onerror=alert(1)>");
  });
});
