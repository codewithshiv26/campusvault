export const RESOURCE_TYPE_VALUES = [
  "PYQ",
  "NOTES",
  "TEST_PAPER",
  "IMPORTANT_NOTES",
  "ASSIGNMENT",
  "LAB",
  "SYLLABUS",
  "OTHER",
] as const;

export type ResourceTypeValue = (typeof RESOURCE_TYPE_VALUES)[number];

export const RESOURCE_TYPES: {
  value: ResourceTypeValue;
  label: string;
  description: string;
}[] = [
  {
    value: "PYQ",
    label: "Previous Year Paper",
    description: "Past university / semester exam papers",
  },
  {
    value: "NOTES",
    label: "Notes",
    description: "Unit-wise or full-subject notes",
  },
  {
    value: "TEST_PAPER",
    label: "Test Paper",
    description: "Class tests, mid-terms and mock papers",
  },
  {
    value: "IMPORTANT_NOTES",
    label: "Important Notes",
    description: "Quick revision and important questions",
  },
  {
    value: "ASSIGNMENT",
    label: "Assignment",
    description: "Assignments and solutions",
  },
  {
    value: "LAB",
    label: "Lab File",
    description: "Lab manuals, records and practical files",
  },
  {
    value: "SYLLABUS",
    label: "Syllabus",
    description: "Official syllabi and exam schemes",
  },
  { value: "OTHER", label: "Other", description: "Anything else useful" },
];

export const RESOURCE_TYPE_LABELS: Record<string, string> = Object.fromEntries(
  RESOURCE_TYPES.map((type) => [type.value, type.label]),
);

export const SORT_OPTIONS = [
  { value: "newest", label: "Newest first" },
  { value: "downloads", label: "Most downloaded" },
  { value: "rating", label: "Top rated" },
  { value: "title", label: "Title A–Z" },
] as const;

export const SORT_VALUES = ["newest", "downloads", "rating", "title"] as const;
export type SortValue = (typeof SORT_VALUES)[number];

export const PAGE_SIZE = 12;

export const DEFAULT_MAX_UPLOAD_MB = 50;

/**
 * The upload limit in megabytes.
 *
 * The browser and the server must agree on this number, otherwise the form
 * either accepts a file the API rejects or rejects one the API would take.
 * Invalid values fall back to the default and the result is capped, so a
 * misconfigured environment can never disable the limit.
 */
export function maxUploadMb(): number {
  const configured = Number(process.env.MAX_UPLOAD_MB ?? DEFAULT_MAX_UPLOAD_MB);
  const safe =
    Number.isFinite(configured) && configured > 0
      ? configured
      : DEFAULT_MAX_UPLOAD_MB;
  // Hard ceiling: a bigger file would time out the request on a normal
  // host and is never a paper, note or lab file.
  return Math.min(safe, 200);
}

export const ALLOWED_EXTENSIONS = [
  "pdf",
  "doc",
  "docx",
  "ppt",
  "pptx",
  "png",
  "jpg",
  "jpeg",
] as const;

export const ACCEPT_ATTRIBUTE = ".pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg";

export const REPORT_REASON_VALUES = [
  "SPAM",
  "COPYRIGHT",
  "WRONG_CONTENT",
  "ABUSIVE",
  "LOW_QUALITY",
  "OTHER",
] as const;

export const REPORT_REASONS: {
  value: (typeof REPORT_REASON_VALUES)[number];
  label: string;
}[] = [
  { value: "SPAM", label: "Spam or advertising" },
  { value: "COPYRIGHT", label: "Copyright violation" },
  { value: "WRONG_CONTENT", label: "Wrong subject / semester" },
  { value: "ABUSIVE", label: "Abusive content" },
  { value: "LOW_QUALITY", label: "Unreadable or low quality" },
  { value: "OTHER", label: "Something else" },
];

export const MIME_BY_EXTENSION: Record<string, string[]> = {
  pdf: ["application/pdf"],
  doc: ["application/msword"],
  docx: [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ],
  ppt: ["application/vnd.ms-powerpoint"],
  pptx: [
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ],
  png: ["image/png"],
  jpg: ["image/jpeg"],
  jpeg: ["image/jpeg"],
};
