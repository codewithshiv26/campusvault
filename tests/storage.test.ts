import { beforeEach, describe, expect, it, vi } from "vitest";

type ListEntry = { name: string; metadata?: { size?: number } | null };

const supabaseMock = vi.hoisted(() => ({
  upload: vi.fn(
    async (
      path: string,
      buffer: Buffer,
      options: { contentType: string; upsert: boolean },
    ) => {
      void path;
      void buffer;
      void options;
      return { data: null, error: null };
    },
  ),
  createSignedUploadUrl: vi.fn(async () => ({
    data: { token: "signed-token", signedUrl: "https://signed.example/upload" },
    error: null,
  })),
  list: vi.fn(
    async (
      folder: string,
      options: { search?: string; limit?: number },
    ): Promise<{ data: ListEntry[]; error: null }> => {
      void folder;
      void options;
      return { data: [], error: null };
    },
  ),
  remove: vi.fn(async (paths: string[]) => {
    void paths;
    return { data: null, error: null };
  }),
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: vi.fn(() => ({
    storage: {
      from: vi.fn(() => ({
        upload: supabaseMock.upload,
        createSignedUploadUrl: supabaseMock.createSignedUploadUrl,
        list: supabaseMock.list,
        remove: supabaseMock.remove,
      })),
    },
  })),
}));

const ENV = {
  SUPABASE_URL: "https://project.supabase.co",
  SUPABASE_SERVICE_ROLE_KEY: "service-role-key",
  SUPABASE_STORAGE_BUCKET: "campusvault",
  CLOUDINARY_UPLOAD_FOLDER: "campusvault",
};

async function loadStorage(env: Record<string, string | undefined> = {}) {
  vi.resetModules();
  for (const [key, value] of Object.entries({ ...ENV, ...env })) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  return await import("@/lib/storage");
}

beforeEach(() => {
  vi.clearAllMocks();
  delete process.env.STORAGE_DRIVER;
});

describe("storage driver selection", () => {
  it("uses supabase when it is configured", async () => {
    const storage = await loadStorage();
    expect(storage.isSupabaseConfigured()).toBe(true);
    expect(storage.storageDriver()).toBe("supabase");
  });

  it("honours an explicit driver", async () => {
    const storage = await loadStorage({ STORAGE_DRIVER: "local" });
    expect(storage.storageDriver()).toBe("local");
  });

  it("falls back to local without any configuration", async () => {
    const storage = await loadStorage({
      SUPABASE_URL: undefined,
      SUPABASE_SERVICE_ROLE_KEY: undefined,
      CLOUDINARY_CLOUD_NAME: undefined,
      CLOUDINARY_API_KEY: undefined,
      CLOUDINARY_API_SECRET: undefined,
    });
    expect(storage.storageDriver()).toBe("local");
  });
});

describe("supabase uploads", () => {
  it("stores the file in the upload folder and returns the public URL", async () => {
    const storage = await loadStorage({ STORAGE_DRIVER: "supabase" });

    const stored = await storage.uploadFile({
      buffer: Buffer.from("%PDF-1.4 body"),
      fileName: "DBMS notes.pdf",
      mimeType: "application/pdf",
    });

    expect(supabaseMock.upload).toHaveBeenCalledTimes(1);
    const [path, buffer, options] = supabaseMock.upload.mock.calls[0];
    expect(path).toMatch(/^campusvault\/\d+-[a-f0-9]{16}\.pdf$/);
    expect(buffer.byteLength).toBeGreaterThan(0);
    expect(options.contentType).toBe("application/pdf");
    expect(options.upsert).toBe(false);

    expect(stored.url).toBe(
      `https://project.supabase.co/storage/v1/object/public/campusvault/${path}`,
    );
    expect(stored.publicId).toBe(path);
    expect(stored.fileName).toBe("DBMS notes.pdf");
  });

  it("creates a signed upload target for direct browser uploads", async () => {
    const storage = await loadStorage({ STORAGE_DRIVER: "supabase" });

    const target = await storage.supabaseUploadTarget("notes.pdf");

    expect(target).not.toBeNull();
    expect(target?.token).toBe("signed-token");
    expect(target?.uploadUrl).toBe("https://signed.example/upload");
    expect(target?.path).toMatch(/^campusvault\/\d+-[a-f0-9]{16}\.pdf$/);
    expect(target?.publicUrl).toContain("/storage/v1/object/public/campusvault/");
  });

  it("removes the object when a resource is deleted", async () => {
    const storage = await loadStorage({ STORAGE_DRIVER: "supabase" });

    await storage.deleteStoredFile({
      url: "https://project.supabase.co/storage/v1/object/public/campusvault/campusvault/x.pdf",
      publicId: "campusvault/x.pdf",
    });

    expect(supabaseMock.remove).toHaveBeenCalledWith(["campusvault/x.pdf"]);
  });
});

describe("supabase url validation", () => {
  it("accepts public urls of this project inside the upload folder", async () => {
    const storage = await loadStorage({ STORAGE_DRIVER: "supabase" });

    expect(
      storage.isAllowedSupabaseUrl(
        "https://project.supabase.co/storage/v1/object/public/campusvault/campusvault/file.pdf",
      ),
    ).toBe(true);
  });

  it("rejects other hosts and other folders", async () => {
    const storage = await loadStorage({ STORAGE_DRIVER: "supabase" });

    expect(
      storage.isAllowedSupabaseUrl(
        "https://evil.example.com/storage/v1/object/public/campusvault/campusvault/file.pdf",
      ),
    ).toBe(false);
    expect(
      storage.isAllowedSupabaseUrl(
        "https://project.supabase.co/storage/v1/object/public/campusvault/private/file.pdf",
      ),
    ).toBe(false);
  });
});

describe("supabase asset verification", () => {
  it("returns the real size of an object", async () => {
    supabaseMock.list.mockResolvedValueOnce({
      data: [{ name: "file.pdf", metadata: { size: 2048 } }],
      error: null,
    });
    const storage = await loadStorage({ STORAGE_DRIVER: "supabase" });

    const asset = await storage.verifySupabaseAsset("campusvault/file.pdf");

    expect(asset).toEqual({ bytes: 2048, format: "pdf" });
  });

  it("returns null when the object does not exist", async () => {
    supabaseMock.list.mockResolvedValueOnce({ data: [], error: null });
    const storage = await loadStorage({ STORAGE_DRIVER: "supabase" });

    await expect(
      storage.verifySupabaseAsset("campusvault/missing.pdf"),
    ).resolves.toBeNull();
  });

  it("refuses paths outside the upload folder", async () => {
    const storage = await loadStorage({ STORAGE_DRIVER: "supabase" });

    await expect(
      storage.verifySupabaseAsset("someone-else/file.pdf"),
    ).resolves.toBeNull();
    expect(supabaseMock.list).not.toHaveBeenCalled();
  });
});

describe("download urls", () => {
  it("asks Supabase to serve the file as an attachment", async () => {
    const storage = await loadStorage({ STORAGE_DRIVER: "supabase" });

    const url = storage.downloadUrl(
      "https://project.supabase.co/storage/v1/object/public/campusvault/campusvault/file.pdf",
      "DBMS notes.pdf",
    );

    expect(url).toContain("download=DBMS+notes.pdf");
  });
});
