import { expect, test } from "@playwright/test";

const STUDENT_EMAIL =
  process.env.E2E_STUDENT_EMAIL ?? "aarav.sharma@student.campusvault.app";
const STUDENT_PASSWORD = process.env.E2E_STUDENT_PASSWORD ?? "Password@123";

function samplePdf(marker: string): Buffer {
  const text = marker.replace(/[^\x20-\x7e]/g, "-");
  const content = `BT /F1 16 Tf 72 720 Td (CampusVault smoke test ${text}) Tj ET`;
  const body = `%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [3 0 R] /Count 1 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>
endobj
4 0 obj
<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>
endobj
5 0 obj
<< /Length ${Buffer.byteLength(content)} >>
stream
${content}
endstream
endobj
trailer
<< /Size 6 /Root 1 0 R >>
%%EOF
`;
  return Buffer.from(body, "binary");
}

test.describe("CampusVault smoke", () => {
  test("home page renders and links to browse", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", {
        name: /Every PYQ\. Every note\.\s*One search away\./,
      }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Browse" }).first()).toBeVisible();

    await page.getByRole("link", { name: "Browse" }).first().click();
    await expect(page).toHaveURL(/\/resources/);
    await expect(
      page.getByRole("heading", { name: "Browse resources" }),
    ).toBeVisible();
  });

  test("student can sign in, upload a resource and download it", async ({
    page,
  }) => {
    const marker = `smoke-${Date.now()}`;
    const title = `Smoke Test Notes ${marker}`;

    // --- Sign in -----------------------------------------------------------
    await page.goto("/login");
    await expect(
      page.getByRole("heading", { name: "Welcome back" }),
    ).toBeVisible();
    await page.getByLabel("Email").fill(STUDENT_EMAIL);
    await page.getByLabel("Password").fill(STUDENT_PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page).toHaveURL(/\/dashboard/);
    await expect(
      page.getByRole("heading", { name: /Welcome back/ }),
    ).toBeVisible();

    // --- Upload ------------------------------------------------------------
    await page.goto("/resources/new");
    await expect(
      page.getByRole("heading", { name: "Upload a resource" }),
    ).toBeVisible();

    await page.getByLabel("Title *").fill(title);
    await page
      .getByLabel("Description *")
      .fill(
        "Automated smoke-test upload. Covers unit-wise notes and important questions for revision.",
      );
    await page.getByLabel("Type *").selectOption("NOTES");
    await page.getByLabel("College *").selectOption({ index: 1 });

    const branch = page.getByLabel("Branch *");
    await expect(branch).toBeEnabled();
    await branch.selectOption({ index: 1 });

    await page.getByLabel("Semester *").selectOption({ index: 1 });

    const subject = page.getByLabel("Subject *");
    await expect(subject).toBeEnabled();
    await expect
      .poll(async () => subject.locator("option").count())
      .toBeGreaterThan(1);
    await subject.selectOption({ index: 1 });

    await page.locator('input[type="file"]').setInputFiles({
      name: `${marker}.pdf`,
      mimeType: "application/pdf",
      buffer: samplePdf(marker),
    });

    await page.getByRole("button", { name: "Publish resource" }).click();

    // --- Detail page -------------------------------------------------------
    await expect(page).toHaveURL(/\/resources\/[a-z0-9]+$/i, {
      timeout: 30_000,
    });
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    await expect(page.getByText(marker).first()).toBeVisible();

    // --- Download ----------------------------------------------------------
    // Headless Chromium may also emit a download event for the inline PDF
    // preview iframe, so wait specifically for the resource's own download.
    const downloadPromise = page.waitForEvent("download", {
      timeout: 30_000,
      predicate: (download) => download.suggestedFilename().includes(marker),
    });
    await page.getByRole("button", { name: "Download", exact: true }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toContain(marker);

    // Clean up so repeated runs do not pile up test data.
    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "Delete resource" }).click();
    await expect(page).toHaveURL(/\/dashboard/);
  });
});
