import { describe, expect, it } from "vitest";
import {
  avatarUrlSchema,
  changePasswordSchema,
  commentSchema,
  emailSchema,
  isBlockedAvatarHost,
  loginSchema,
  passwordSchema,
  profileUpdateSchema,
  ratingSchema,
  registerSchema,
  reportSchema,
  resourceInputSchema,
  resourceQuerySchema,
  sanitizeText,
  validateFile,
} from "@/lib/validation";

const pdf = Buffer.from("%PDF-1.7\n1 0 obj\n<<>>\nendobj\n");
const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
const doc = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
const docx = Buffer.from([
  0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x06, 0x00,
]);

const validResource = {
  title: "DBMS Previous Year Paper 2023",
  description: "Complete question paper with all five units and answer hints.",
  type: "PYQ",
  collegeId: "college-1",
  branchId: "branch-1",
  semesterId: "semester-1",
  subjectId: "subject-1",
  examYear: "2023",
  tags: "dbms, sql, normalization",
};

describe("emailSchema", () => {
  it("normalizes case and whitespace", () => {
    expect(emailSchema.parse("  Student@College.EDU ")).toBe(
      "student@college.edu",
    );
  });

  it("rejects malformed emails", () => {
    expect(emailSchema.safeParse("not-an-email").success).toBe(false);
    expect(emailSchema.safeParse("a@b").success).toBe(false);
  });
});

describe("passwordSchema", () => {
  it("accepts strong-enough passwords", () => {
    expect(passwordSchema.safeParse("Password@123").success).toBe(true);
  });

  it("requires length, a letter and a number", () => {
    expect(passwordSchema.safeParse("short1").success).toBe(false);
    expect(passwordSchema.safeParse("onlyletters").success).toBe(false);
    expect(passwordSchema.safeParse("12345678").success).toBe(false);
  });
});

describe("changePasswordSchema", () => {
  it("requires both fields and a valid new password", () => {
    expect(
      changePasswordSchema.parse({
        currentPassword: "old-password",
        newPassword: "NewPassword@123",
      }).newPassword,
    ).toBe("NewPassword@123");
    expect(
      changePasswordSchema.safeParse({
        currentPassword: "old-password",
        newPassword: "short",
      }).success,
    ).toBe(false);
    expect(
      changePasswordSchema.safeParse({ currentPassword: "old-password" }).success,
    ).toBe(false);
  });
});

describe("registerSchema", () => {
  it("accepts a minimal registration", () => {
    const parsed = registerSchema.parse({
      name: "Aarav Sharma",
      email: "AARAV@college.edu",
      password: "Password@123",
    });
    expect(parsed.email).toBe("aarav@college.edu");
    expect(parsed.collegeId).toBeUndefined();
  });

  it("treats blank taxonomy ids as undefined", () => {
    const parsed = registerSchema.parse({
      name: "Priya",
      email: "priya@college.edu",
      password: "Password@123",
      collegeId: "",
      branchId: "  ",
    });
    expect(parsed.collegeId).toBeUndefined();
    expect(parsed.branchId).toBeUndefined();
  });
});

describe("loginSchema", () => {
  it("requires a password", () => {
    expect(
      loginSchema.safeParse({ email: "a@b.co", password: "" }).success,
    ).toBe(false);
  });
});

describe("resourceInputSchema", () => {
  it("accepts valid input and coerces the exam year", () => {
    const parsed = resourceInputSchema.parse(validResource);
    expect(parsed.type).toBe("PYQ");
    expect(parsed.examYear).toBe(2023);
  });

  it("rejects unknown resource types", () => {
    const result = resourceInputSchema.safeParse({
      ...validResource,
      type: "CHEAT_SHEET",
    });
    expect(result.success).toBe(false);
  });

  it("rejects short titles and descriptions", () => {
    expect(
      resourceInputSchema.safeParse({
        ...validResource,
        title: "ab",
        description: "too short",
      }).success,
    ).toBe(false);
  });

  it("rejects out-of-range years", () => {
    expect(
      resourceInputSchema.safeParse({ ...validResource, examYear: 1200 })
        .success,
    ).toBe(false);
  });
});

describe("resourceQuerySchema", () => {
  it("coerces page and year from query strings", () => {
    const parsed = resourceQuerySchema.parse({
      page: "3",
      year: "2022",
      sort: "downloads",
    });
    expect(parsed.page).toBe(3);
    expect(parsed.year).toBe(2022);
    expect(parsed.sort).toBe("downloads");
  });

  it("rejects invalid sort values", () => {
    expect(resourceQuerySchema.safeParse({ sort: "random" }).success).toBe(
      false,
    );
  });

  it("rejects page zero", () => {
    expect(resourceQuerySchema.safeParse({ page: "0" }).success).toBe(false);
  });

  it("accepts an uploader id filter", () => {
    expect(resourceQuerySchema.parse({ uploader: "user_123" }).uploader).toBe(
      "user_123",
    );
    expect(
      resourceQuerySchema.safeParse({ uploader: "x".repeat(51) }).success,
    ).toBe(false);
  });

  it("treats the empty strings of an untouched filter form as no filter", () => {
    const parsed = resourceQuerySchema.parse({
      q: "",
      type: "",
      college: "",
      branch: "",
      semester: "",
      subject: "",
      year: "",
      tag: "",
      uploader: "",
      sort: "",
      page: "",
    });
    expect(parsed.q).toBeUndefined();
    expect(parsed.type).toBeUndefined();
    expect(parsed.college).toBeUndefined();
    expect(parsed.branch).toBeUndefined();
    expect(parsed.semester).toBeUndefined();
    expect(parsed.subject).toBeUndefined();
    expect(parsed.year).toBeUndefined();
    expect(parsed.tag).toBeUndefined();
    expect(parsed.uploader).toBeUndefined();
    expect(parsed.sort).toBeUndefined();
    expect(parsed.page).toBeUndefined();
  });

  it("keeps the other filters when one field is empty", () => {
    const parsed = resourceQuerySchema.parse({
      type: "",
      year: "",
      subject: "subject-1",
      sort: "downloads",
    });
    expect(parsed.subject).toBe("subject-1");
    expect(parsed.sort).toBe("downloads");
    expect(parsed.type).toBeUndefined();
    expect(parsed.year).toBeUndefined();
  });

  it("still rejects values that are not valid filters", () => {
    expect(resourceQuerySchema.safeParse({ year: "not-a-year" }).success).toBe(
      false,
    );
    expect(resourceQuerySchema.safeParse({ type: "NOPE" }).success).toBe(false);
    expect(resourceQuerySchema.safeParse({ sort: "random" }).success).toBe(
      false,
    );
  });
});

describe("commentSchema and ratingSchema", () => {
  it("limits comments to 1000 characters", () => {
    expect(commentSchema.safeParse({ body: "Nice notes" }).success).toBe(true);
    expect(
      commentSchema.safeParse({ body: "x".repeat(1001) }).success,
    ).toBe(false);
  });

  it("only allows ratings between 1 and 5", () => {
    expect(ratingSchema.parse({ value: "4" }).value).toBe(4);
    expect(ratingSchema.safeParse({ value: 0 }).success).toBe(false);
    expect(ratingSchema.safeParse({ value: 6 }).success).toBe(false);
  });
});

describe("reportSchema", () => {
  it("accepts known reasons", () => {
    expect(
      reportSchema.safeParse({ reason: "SPAM", details: "Ad" }).success,
    ).toBe(true);
  });

  it("rejects unknown reasons", () => {
    expect(reportSchema.safeParse({ reason: "BORING" }).success).toBe(false);
  });
});

describe("validateFile", () => {
  it("accepts genuine PDFs", () => {
    const result = validateFile({
      fileName: "paper.pdf",
      fileSize: pdf.byteLength,
      mimeType: "application/pdf",
      buffer: pdf,
    });
    expect(result.ok).toBe(true);
  });

  it("accepts genuine PNG, JPG, DOC and DOCX files", () => {
    for (const [fileName, mimeType, buffer] of [
      ["scan.png", "image/png", png],
      ["scan.jpg", "image/jpeg", jpg],
      ["notes.doc", "application/msword", doc],
      [
        "notes.docx",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        docx,
      ],
    ] as const) {
      expect(
        validateFile({
          fileName,
          fileSize: buffer.byteLength,
          mimeType,
          buffer,
        }).ok,
      ).toBe(true);
    }
  });

  it("rejects unsupported extensions", () => {
    const result = validateFile({
      fileName: "malware.exe",
      fileSize: 100,
      mimeType: "application/octet-stream",
      buffer: pdf,
    });
    expect(result).toMatchObject({ ok: false });
  });

  it("rejects files whose signature does not match the extension", () => {
    const result = validateFile({
      fileName: "fake.pdf",
      fileSize: png.byteLength,
      mimeType: "application/pdf",
      buffer: png,
    });
    expect(result).toMatchObject({ ok: false });
  });

  it("rejects mismatched MIME types", () => {
    const result = validateFile({
      fileName: "paper.pdf",
      fileSize: pdf.byteLength,
      mimeType: "image/png",
      buffer: pdf,
    });
    expect(result).toMatchObject({ ok: false });
  });

  it("rejects empty and oversized files", () => {
    expect(
      validateFile({ fileName: "empty.pdf", fileSize: 0 }).ok,
    ).toBe(false);
    expect(
      validateFile({
        fileName: "huge.pdf",
        fileSize: 500 * 1024 * 1024,
      }).ok,
    ).toBe(false);
  });

  it("rejects path traversal attempts in file names", () => {
    expect(
      validateFile({
        fileName: "../../etc/passwd.pdf",
        fileSize: pdf.byteLength,
        mimeType: "application/pdf",
        buffer: pdf,
      }).ok,
    ).toBe(false);
    expect(
      validateFile({ fileName: "bad\0name.pdf", fileSize: 10 }).ok,
    ).toBe(false);
  });
});

describe("avatarUrlSchema", () => {
  it("accepts a public https image URL", () => {
    expect(
      avatarUrlSchema.safeParse("https://res.cloudinary.com/demo/avatar.jpg").success,
    ).toBe(true);
  });

  it("rejects non-https schemes", () => {
    for (const url of [
      "http://res.cloudinary.com/demo/avatar.jpg",
      "ftp://res.cloudinary.com/demo/avatar.jpg",
      "data:image/png;base64,AAAA",
      "javascript:alert(1)",
      "/uploads/avatar.png",
    ]) {
      expect(avatarUrlSchema.safeParse(url).success).toBe(false);
    }
  });

  it("rejects malformed URLs", () => {
    expect(avatarUrlSchema.safeParse("not a url").success).toBe(false);
    expect(avatarUrlSchema.safeParse("https://").success).toBe(false);
  });

  it("rejects URLs carrying credentials", () => {
    expect(
      avatarUrlSchema.safeParse("https://user:pass@example.com/a.png").success,
    ).toBe(false);
  });

  it("rejects loopback, private and internal hosts", () => {
    for (const url of [
      "https://localhost/a.png",
      "https://app.localhost/a.png",
      "https://127.0.0.1/a.png",
      "https://10.0.0.5/a.png",
      "https://192.168.1.10/a.png",
      "https://172.16.4.4/a.png",
      "https://169.254.169.254/latest/meta-data",
      "https://[::1]/a.png",
      "https://printer.local/a.png",
      "https://db.internal/a.png",
    ]) {
      expect(avatarUrlSchema.safeParse(url).success).toBe(false);
    }
  });

  it("allows public hosts that merely look similar to blocked ones", () => {
    expect(avatarUrlSchema.safeParse("https://localhost.example.com/a.png").success).toBe(true);
    expect(avatarUrlSchema.safeParse("https://11.0.0.1/a.png").success).toBe(true);
    expect(avatarUrlSchema.safeParse("https://100.63.0.1/a.png").success).toBe(true);
  });

  it("blocks carrier-grade NAT addresses", () => {
    expect(avatarUrlSchema.safeParse("https://100.64.0.1/a.png").success).toBe(false);
    expect(avatarUrlSchema.safeParse("https://100.127.255.254/a.png").success).toBe(false);
  });

  it("rejects oversized URLs", () => {
    expect(
      avatarUrlSchema.safeParse(`https://example.com/${"a".repeat(600)}`).success,
    ).toBe(false);
  });
});

describe("isBlockedAvatarHost", () => {
  it("flags private and internal hostnames", () => {
    expect(isBlockedAvatarHost("127.0.0.1")).toBe(true);
    expect(isBlockedAvatarHost("192.168.0.1")).toBe(true);
    expect(isBlockedAvatarHost("169.254.169.254")).toBe(true);
    expect(isBlockedAvatarHost("example.com")).toBe(false);
  });
});

describe("profileUpdateSchema", () => {
  it("treats a blank avatar URL as absent", () => {
    const parsed = profileUpdateSchema.parse({ name: "Aarav Sharma", avatarUrl: "" });
    expect(parsed.avatarUrl).toBeUndefined();
  });

  it("rejects an insecure avatar URL", () => {
    expect(
      profileUpdateSchema.safeParse({
        name: "Aarav Sharma",
        avatarUrl: "http://example.com/a.png",
      }).success,
    ).toBe(false);
  });
});

describe("sanitizeText", () => {
  it("strips control characters and trims", () => {
    expect(sanitizeText("  hello\u0000 world \u001f ")).toBe("hello world");
  });

  it("enforces the maximum length", () => {
    expect(sanitizeText("abcdef", 3)).toBe("abc");
  });
});
