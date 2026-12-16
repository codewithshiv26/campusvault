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
        name: "The papers your seniors wished they had.",
      }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Browse" }).first()).toBeVisible();

    await page.getByRole("link", { name: "Browse" }).first().click();
    await expect(page).toHaveURL(/\/resources/);
    await expect(
      page.getByRole("heading", { name: "Browse the archive" }),
    ).toBeVisible();
  });

  test("browse filters keep a subject that was applied on its own", async ({
    page,
    request,
  }) => {
    const resources = await (await request.get("/api/resources")).json();
    const first = resources.items[0] as { subjectId: string; title: string };
    expect(first?.subjectId).toBeTruthy();

    const taxonomy = await (await request.get("/api/taxonomy")).json();
    const subject = taxonomy.subjects.find(
      (entry: { id: string }) => entry.id === first.subjectId,
    ) as { id: string; code: string; name: string };
    expect(subject?.id).toBeTruthy();

    // The resource breadcrumb links to a single subject, without a branch or
    // a semester. That filter must survive a resubmission of the form.
    await page.goto(`/resources?subject=${subject.id}`);
    await expect(
      page.getByRole("button", { name: "Apply filters" }),
    ).toBeVisible();

    // The filter has to be applied, not silently ignored.
    await expect(page.getByText(first.title).first()).toBeVisible();
    await expect(page.getByText("Some filters looked invalid")).toHaveCount(0);

    await page.getByRole("button", { name: "Apply filters" }).click();
    await page.waitForURL(/subject=/);

    const applied = new URL(page.url()).searchParams.getAll("subject");
    expect(applied).toEqual([subject.id]);
    await expect(
      page
      .getByRole("group", { name: "Active filters" })
      .getByText(`${subject.code} / ${subject.name}`, { exact: true }),
    ).toBeVisible();
    await expect(page.getByText(first.title).first()).toBeVisible();
  });

  test("a missing resource shows the catalogue notice", async ({ page }) => {
    await page.goto("/resources/this-resource-does-not-exist");

    await expect(
      page.getByRole("heading", { name: /couldn.t find that page/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Browse resources" }),
    ).toBeVisible();
  });

  test("the mobile menu opens, closes with Escape and returns focus", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    const trigger = page.getByRole("button", { name: "Open menu" });
    await expect(trigger).toBeVisible();
    await trigger.click();

    const menu = page.getByRole("navigation", { name: "Mobile navigation" });
    await expect(menu).toBeVisible();
    await expect(menu.getByRole("link", { name: "Browse" })).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();

    // Focus returns to the trigger so keyboard users keep their place.
    await expect(
      page.getByRole("button", { name: "Open menu" }),
    ).toBeFocused();
  });

  test("the filter panel collapses on a phone screen", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/resources");

    const fields = page.locator("#filter-fields");
    await expect(fields).toBeHidden();

    await page.getByRole("button", { name: "Show" }).click();
    await expect(fields).toBeVisible();
    await expect(page.getByRole("button", { name: "Apply filters" })).toBeVisible();

    await page.getByRole("button", { name: "Hide" }).click();
    await expect(fields).toBeHidden();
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
