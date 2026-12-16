import { beforeEach, describe, expect, it, vi } from "vitest";

const storageState = vi.hoisted(() => ({
  driver: "local" as "local" | "cloudinary",
  folder: "campusvault",
  allowedUrls: [] as string[],
  asset: undefined as { bytes: number; format: string } | undefined,
  uploaded: [] as { fileName: string; mimeType: string }[],
}));

vi.mock("@/lib/storage", () => ({
  storageDriver: () => storageState.driver,
  uploadFolder: () => storageState.folder,
  isAllowedCloudinaryUrl: (url: string) => storageState.allowedUrls.includes(url),
  verifyCloudinaryAsset: async () => storageState.asset,
  uploadFile: async ({
    fileName,
    mimeType,
  }: {
    fileName: string;
    mimeType: string;
    buffer: Buffer;
    folder: string;
  }) => {
    storageState.uploaded.push({ fileName, mimeType });
    return {
      url: `/api/files/${fileName}`,
      publicId: null,
      fileName,
      fileSize: 10,
      mimeType,
      thumbnailUrl: null,
    };
  },
}));

import { AppError } from "@/lib/errors";
import { parseResourcePayload } from "@/lib/resource-request";

const PDF_BYTES = Buffer.from(
  "%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n%%EOF\n",
);

function multipart(fields: Record<string, string>, file?: File) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.append(key, value);
  if (file) form.append("file", file);
  return new Request("http://localhost/api/resources", {
    method: "POST",
    body: form,
  });
}

const validFields = {
  title: "DBMS notes",
  description: "Complete unit-wise notes for DBMS.",
  type: "NOTES",
  collegeId: "college-1",
  branchId: "branch-1",
  semesterId: "semester-1",
  subjectId: "subject-1",
};

beforeEach(() => {
  storageState.driver = "local";
  storageState.folder = "campusvault";
  storageState.allowedUrls = [];
  storageState.asset = undefined;
  storageState.uploaded = [];
});

describe("parseResourcePayload (multipart)", () => {
  it("accepts a valid upload and hashes the file", async () => {
    const file = new File([PDF_BYTES], "dbms.pdf", {
      type: "application/pdf",
    });

    const result = await parseResourcePayload(multipart(validFields, file));

    expect(result.input.title).toBe("DBMS notes");
    expect(result.input.type).toBe("NOTES");
    expect(result.file?.fileName).toBe("dbms.pdf");
    expect(result.fileHash).toMatch(/^[a-f0-9]{64}$/);
    expect(storageState.uploaded).toHaveLength(1);
  });

  it("keeps the changelog for a revised version", async () => {
    const file = new File([PDF_BYTES], "dbms.pdf", {
      type: "application/pdf",
    });

    const result = await parseResourcePayload(
      multipart({ ...validFields, changelog: "Fixed typo in chapter 3" }, file),
    );

    expect(result.changelog).toBe("Fixed typo in chapter 3");
  });

  it("requires a file when one is mandatory", async () => {
    const error = (await parseResourcePayload(multipart(validFields), {
      fileRequired: true,
    }).catch((e) => e)) as AppError;

    expect(error).toBeInstanceOf(AppError);
    expect(error.code).toBe("FILE_REQUIRED");
  });

  it("rejects a file whose bytes do not match its extension", async () => {
    const file = new File([Buffer.from("not a pdf at all")], "notes.pdf", {
      type: "application/pdf",
    });

    const error = (await parseResourcePayload(
      multipart(validFields, file),
    ).catch((e) => e)) as AppError;

    expect(error).toBeInstanceOf(AppError);
    expect(error.code).toBe("INVALID_FILE");
    expect(storageState.uploaded).toHaveLength(0);
  });

  it("rejects unsupported file types", async () => {
    const file = new File([PDF_BYTES], "payload.exe", {
      type: "application/octet-stream",
    });

    const error = (await parseResourcePayload(
      multipart(validFields, file),
    ).catch((e) => e)) as AppError;

    expect(error.code).toBe("INVALID_FILE");
  });

  it("rejects metadata that fails validation", async () => {
    const file = new File([PDF_BYTES], "dbms.pdf", {
      type: "application/pdf",
    });

    const error = (await parseResourcePayload(
      multipart({ ...validFields, title: "x" }, file),
    ).catch((e) => e)) as AppError;

    expect(error).toBeInstanceOf(Error);
    expect(error.code).toBeUndefined();
  });
});

describe("parseResourcePayload (direct upload)", () => {
  it("refuses direct uploads when Cloudinary is not configured", async () => {
    const request = new Request("http://localhost/api/resources", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...validFields,
        file: {
          url: "https://res.cloudinary.com/demo/image/upload/sample.pdf",
          publicId: "campusvault/sample",
          fileName: "sample.pdf",
          fileSize: 1024,
          mimeType: "application/pdf",
        },
      }),
    });

    const error = (await parseResourcePayload(request).catch((e) => e)) as AppError;

    expect(error).toBeInstanceOf(AppError);
    expect(error.code).toBe("STORAGE_MODE");
  });

  it("rejects a URL that is not served by this app's storage", async () => {
    storageState.driver = "cloudinary";

    const request = new Request("http://localhost/api/resources", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...validFields,
        file: {
          url: "https://evil.example.com/sample.pdf",
          publicId: "campusvault/sample",
          fileName: "sample.pdf",
          fileSize: 1024,
          mimeType: "application/pdf",
        },
      }),
    });

    const error = (await parseResourcePayload(request).catch((e) => e)) as AppError;

    expect(error).toBeInstanceOf(AppError);
    expect(error.code).toBe("INVALID_FILE_URL");
  });

  it("rejects a file stored outside the upload folder", async () => {
    storageState.driver = "cloudinary";
    storageState.allowedUrls = [
      "https://res.cloudinary.com/demo/image/upload/campusvault/sample.pdf",
    ];

    const request = new Request("http://localhost/api/resources", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...validFields,
        file: {
          url: "https://res.cloudinary.com/demo/image/upload/campusvault/sample.pdf",
          publicId: "someone-else/sample",
          fileName: "sample.pdf",
          fileSize: 1024,
          mimeType: "application/pdf",
        },
      }),
    });

    const error = (await parseResourcePayload(request).catch((e) => e)) as AppError;

    expect(error.code).toBe("INVALID_FILE_PATH");
  });

  it("accepts a verified direct upload", async () => {
    storageState.driver = "cloudinary";
    storageState.allowedUrls = [
      "https://res.cloudinary.com/demo/image/upload/campusvault/sample.pdf",
    ];
    storageState.asset = { bytes: 2048, format: "pdf" };

    const request = new Request("http://localhost/api/resources", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...validFields,
        file: {
          url: "https://res.cloudinary.com/demo/image/upload/campusvault/sample.pdf",
          publicId: "campusvault/sample",
          fileName: "sample.pdf",
          fileSize: 1024,
          mimeType: "application/pdf",
        },
      }),
    });

    const result = await parseResourcePayload(request);

    expect(result.file?.fileName).toBe("sample.pdf");
    expect(result.file?.fileSize).toBe(2048);
  });
});
