/**
 * CampusVault seed script.
 *
 * Creates a realistic demo dataset: 4 colleges, 9 branches, 8 semesters,
 * ~144 subjects, 7 users, 30 resources (with versions, ratings, comments,
 * bookmarks, reports) and tiny generated PDF files.
 *
 * Run with: pnpm db:seed
 */
import "dotenv/config";

import { createHash } from "node:crypto";
import { mkdir, readdir, rm, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  PrismaClient,
  type ResourceStatus,
  type ResourceType,
} from "@prisma/client";
import bcrypt from "bcryptjs";
import { slugify } from "../src/lib/utils";

const prisma = new PrismaClient();
const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads");

/* -------------------------------------------------------------------------- */
/*                              Tiny PDF factory                              */
/* -------------------------------------------------------------------------- */

function escapePdf(value: string): string {
  return value
    .replace(/[^\x20-\x7E]/g, "-")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function makePdf(title: string, subtitle: string): Buffer {
  const safeTitle = escapePdf(title).slice(0, 80);
  const safeSubtitle = escapePdf(subtitle).slice(0, 90);
  const content = [
    "BT /F1 20 Tf 72 760 Td (" + safeTitle + ") Tj ET",
    "BT /F1 12 Tf 72 730 Td (" + safeSubtitle + ") Tj ET",
    "BT /F1 11 Tf 72 700 Td (This is a generated sample document for CampusVault.) Tj ET",
    "BT /F1 11 Tf 72 680 Td (Uploaded content is user generated. Verify before exams.) Tj ET",
  ].join("\n");

  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n",
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    `5 0 obj\n<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream\nendobj\n`,
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  for (const object of objects) {
    offsets.push(Buffer.byteLength(pdf));
    pdf += object;
  }
  const xrefStart = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) {
    pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

  return Buffer.from(pdf, "binary");
}

/* -------------------------------------------------------------------------- */
/*                                  Fixtures                                  */
/* -------------------------------------------------------------------------- */

const COLLEGES = [
  {
    name: "Abes Engineering College",
    slug: "abes",
    city: "Ghaziabad",
    branches: [
      { name: "Computer Science & Engineering", code: "CSE" },
      { name: "Electronics & Communication Engineering", code: "ECE" },
      { name: "Mechanical Engineering", code: "MECH" },
    ],
  },
  {
    name: "National Institute of Technology, Trichy",
    slug: "nit-trichy",
    city: "Tiruchirappalli",
    branches: [
      { name: "Computer Science & Engineering", code: "CSE" },
      { name: "Electronics & Communication Engineering", code: "ECE" },
    ],
  },
  {
    name: "Delhi Technological University",
    slug: "dtu",
    city: "New Delhi",
    branches: [
      { name: "Computer Science & Engineering", code: "CSE" },
      { name: "Information Technology", code: "IT" },
    ],
  },
  {
    name: "Vellore Institute of Technology",
    slug: "vit",
    city: "Vellore",
    branches: [
      { name: "Computer Science & Engineering", code: "CSE" },
      { name: "Mechanical Engineering", code: "MECH" },
    ],
  },
];

const SUBJECT_TEMPLATES: Record<string, string[]> = {
  CSE: [
    "Engineering Mathematics I",
    "Engineering Physics",
    "Engineering Mathematics II",
    "Basic Electrical Engineering",
    "Data Structures",
    "Discrete Mathematics",
    "Operating Systems",
    "Database Management Systems",
    "Computer Networks",
    "Design & Analysis of Algorithms",
    "Compiler Design",
    "Web Technologies",
    "Machine Learning",
    "Cloud Computing",
    "Big Data Analytics",
    "Blockchain Technology",
  ],
  IT: [
    "Engineering Mathematics I",
    "Programming Fundamentals",
    "Engineering Mathematics II",
    "Object Oriented Programming",
    "Data Structures",
    "Computer Organization",
    "Operating Systems",
    "Database Management Systems",
    "Computer Networks",
    "Software Engineering",
    "Information Security",
    "Web Technologies",
    "Machine Learning",
    "Cloud Computing",
    "Data Mining",
    "Internet of Things",
  ],
  ECE: [
    "Engineering Mathematics I",
    "Engineering Physics",
    "Engineering Mathematics II",
    "Basic Electrical Engineering",
    "Electronic Devices",
    "Network Theory",
    "Signals & Systems",
    "Analog Circuits",
    "Digital Electronics",
    "Communication Systems",
    "VLSI Design",
    "Embedded Systems",
    "Digital Signal Processing",
    "Wireless Communication",
    "Microcontrollers",
    "Antenna Theory",
  ],
  MECH: [
    "Engineering Mathematics I",
    "Engineering Mechanics",
    "Engineering Mathematics II",
    "Thermodynamics",
    "Fluid Mechanics",
    "Strength of Materials",
    "Manufacturing Processes",
    "Theory of Machines",
    "Heat Transfer",
    "Machine Design",
    "CAD/CAM",
    "Industrial Engineering",
    "Automobile Engineering",
    "Robotics",
    "Refrigeration & Air Conditioning",
    "Power Plant Engineering",
  ],
};

const RESOURCE_TYPES: {
  type: ResourceType;
  label: string;
}[] = [
  { type: "PYQ", label: "Previous Year Paper" },
  { type: "NOTES", label: "Complete Notes" },
  { type: "TEST_PAPER", label: "Mid-Term Test Paper" },
  { type: "IMPORTANT_NOTES", label: "Important Questions" },
  { type: "ASSIGNMENT", label: "Assignment Set" },
  { type: "LAB", label: "Lab Manual" },
  { type: "SYLLABUS", label: "Official Syllabus" },
];

const STUDENTS = [
  "Aarav Sharma",
  "Priya Nair",
  "Rohan Verma",
  "Ishita Patel",
  "Karan Mehta",
  "Ananya Iyer",
];

const STUDENT_PASSWORD = "Password@123";

/* -------------------------------------------------------------------------- */
/*                                    Seed                                    */
/* -------------------------------------------------------------------------- */

/**
 * `pnpm db:seed` replaces everything with the demo dataset.
 *
 * `pnpm db:seed:taxonomy` only creates the academic structure (semesters,
 * colleges, branches, subjects) and the admin account. It never deletes
 * anything, so it is safe to run against a live database - for example a
 * fresh Supabase project that is about to receive the first real upload.
 */
const TAXONOMY_ONLY = process.argv.includes("--taxonomy-only");

async function clean() {
  await prisma.resourceTag.deleteMany();
  await prisma.report.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.rating.deleteMany();
  await prisma.like.deleteMany();
  await prisma.bookmark.deleteMany();
  await prisma.download.deleteMany();
  await prisma.resourceVersion.deleteMany();
  await prisma.resource.deleteMany();
  await prisma.tag.deleteMany();
  await prisma.subject.deleteMany();
  await prisma.branch.deleteMany();
  await prisma.college.deleteMany();
  await prisma.semester.deleteMany();
  await prisma.verificationToken.deleteMany();
  await prisma.session.deleteMany();
  await prisma.account.deleteMany();
  await prisma.user.deleteMany();

  await mkdir(UPLOAD_DIR, { recursive: true });
  const files = await readdir(UPLOAD_DIR).catch(() => [] as string[]);
  await Promise.all(
    files
      .filter((file) => file.startsWith("seed-") && file.endsWith(".pdf"))
      .map((file) => unlink(path.join(UPLOAD_DIR, file)).catch(() => undefined)),
  );
}

/**
 * Creates (or updates) the academic structure without touching any other
 * record. Every step is an upsert, so running it twice changes nothing.
 */
async function seedTaxonomy() {
  const semesters = [];
  for (let number = 1; number <= 8; number += 1) {
    semesters.push(
      await prisma.semester.upsert({
        where: { number },
        update: { label: `Semester ${number}` },
        create: { number, label: `Semester ${number}` },
      }),
    );
  }

  const collegeRecords = [];
  for (const college of COLLEGES) {
    const record = await prisma.college.upsert({
      where: { slug: college.slug },
      update: { name: college.name, city: college.city },
      create: { name: college.name, slug: college.slug, city: college.city },
    });

    const branches = [];
    for (const branch of college.branches) {
      branches.push(
        await prisma.branch.upsert({
          where: {
            collegeId_code: { collegeId: record.id, code: branch.code },
          },
          update: { name: branch.name },
          create: {
            collegeId: record.id,
            name: branch.name,
            code: branch.code,
          },
        }),
      );
    }
    collegeRecords.push({ ...record, branches });
  }

  let subjectCount = 0;
  for (const college of collegeRecords) {
    for (const branch of college.branches) {
      const templates = SUBJECT_TEMPLATES[branch.code] ?? SUBJECT_TEMPLATES.CSE;
      for (const [index, name] of templates.entries()) {
        const semester = semesters[Math.floor(index / 2)];
        const code = `${branch.code}${Math.floor(index / 2) + 1}${(index % 2) + 1}`;
        await prisma.subject.upsert({
          where: {
            branchId_semesterId_code: {
              branchId: branch.id,
              semesterId: semester.id,
              code,
            },
          },
          update: { name },
          create: {
            branchId: branch.id,
            semesterId: semester.id,
            name,
            code,
            credits: 3 + (index % 2),
          },
        });
        subjectCount += 1;
      }
    }
  }

  return { collegeRecords, semesters, subjectCount };
}

/**
 * Makes sure the administrator account exists. The password is only set when
 * the account is created, so re-running the taxonomy seed never resets a
 * password somebody already changed.
 */
async function ensureAdmin(
  collegeRecords: { id: string; branches: { id: string }[] }[],
  semesters: { id: string }[],
) {
  const adminEmail =
    process.env.SEED_ADMIN_EMAIL?.toLowerCase() ?? "admin@campusvault.app";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "Admin@12345";

  const existing = await prisma.user.findUnique({
    where: { email: adminEmail },
    select: { id: true },
  });
  if (existing) {
    return { adminEmail, adminPassword, created: false };
  }

  const college = collegeRecords[0];
  const branch = college.branches[0];
  await prisma.user.create({
    data: {
      name: "CampusVault Admin",
      email: adminEmail,
      passwordHash: await bcrypt.hash(adminPassword, 10),
      role: "ADMIN",
      emailVerified: new Date(),
      collegeId: college.id,
      branchId: branch.id,
      semesterId: semesters[semesters.length - 1].id,
    },
  });
  return { adminEmail, adminPassword, created: true };
}

/**
 * Drops the cached responses of the Next.js data cache.
 *
 * The catalogue is cached between requests, so a taxonomy that was changed
 * by this script would only show up after the cache expired. Clearing the
 * cache makes the change visible immediately.
 */
async function clearNextDataCache() {
  for (const directory of [".next/cache/fetch-cache", ".next-dev/cache/fetch-cache"]) {
    await rm(path.join(process.cwd(), directory), {
      recursive: true,
      force: true,
    });
  }
}

async function main() {
  if (TAXONOMY_ONLY) {
    console.log("🌱 Seeding taxonomy only (no demo resources or users)...");
    const { collegeRecords, semesters, subjectCount } = await seedTaxonomy();
    const admin = await ensureAdmin(collegeRecords, semesters);
    await clearNextDataCache();

    console.log(`  • ${semesters.length} semesters`);
    console.log(`  • ${collegeRecords.length} colleges`);
    console.log(
      `  • ${collegeRecords.reduce((sum, college) => sum + college.branches.length, 0)} branches`,
    );
    console.log(`  • ${subjectCount} subjects`);
    console.log(
      `  • admin ${admin.adminEmail} ${admin.created ? "created" : "already existed"}`,
    );
    console.log("\n✅ Taxonomy seed complete. Nothing was deleted.\n");
    console.log(
      "The cached catalogue was cleared. Restart the dev server if the new taxonomy does not show up yet.\n",
    );
    return;
  }

  console.log("🌱 Seeding CampusVault...");
  await clean();

  const semesters = await Promise.all(
    Array.from({ length: 8 }, (_, index) =>
      prisma.semester.create({
        data: { number: index + 1, label: `Semester ${index + 1}` },
      }),
    ),
  );

  const collegeRecords = [];
  for (const college of COLLEGES) {
    collegeRecords.push(
      await prisma.college.create({
        data: {
          name: college.name,
          slug: college.slug,
          city: college.city,
          branches: {
            create: college.branches.map((branch) => ({
              name: branch.name,
              code: branch.code,
            })),
          },
        },
        include: { branches: true },
      }),
    );
  }

  const subjectData = collegeRecords.flatMap((college) =>
    college.branches.flatMap((branch) => {
      const templates = SUBJECT_TEMPLATES[branch.code] ?? SUBJECT_TEMPLATES.CSE;
      return templates.map((name, index) => ({
        branchId: branch.id,
        semesterId: semesters[Math.floor(index / 2)].id,
        name,
        code: `${branch.code}${Math.floor(index / 2) + 1}${(index % 2) + 1}`,
        credits: 3 + (index % 2),
      }));
    }),
  );

  await prisma.subject.createMany({ data: subjectData });
  console.log(`  • ${subjectData.length} subjects`);

  const adminEmail =
    process.env.SEED_ADMIN_EMAIL?.toLowerCase() ?? "admin@campusvault.app";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "Admin@12345";
  const passwordHash = await bcrypt.hash(adminPassword, 10);
  const studentHash = await bcrypt.hash(STUDENT_PASSWORD, 10);

  const firstBranch = collegeRecords[0].branches[0];

  const admin = await prisma.user.create({
    data: {
      name: "CampusVault Admin",
      email: adminEmail,
      passwordHash,
      role: "ADMIN",
      emailVerified: new Date(),
      collegeId: collegeRecords[0].id,
      branchId: firstBranch.id,
      semesterId: semesters[7].id,
    },
  });

  await prisma.user.create({
    data: {
      name: "Moderator Maya",
      email: "mod@campusvault.app",
      passwordHash,
      role: "MODERATOR",
      emailVerified: new Date(),
      collegeId: collegeRecords[1].id,
      branchId: collegeRecords[1].branches[0].id,
      semesterId: semesters[5].id,
    },
  });

  const students = [];
  for (let index = 0; index < STUDENTS.length; index += 1) {
    const name = STUDENTS[index];
    const college = collegeRecords[index % collegeRecords.length];
    const branch = college.branches[index % college.branches.length];
    students.push(
      await prisma.user.create({
        data: {
          name,
          email: `${name.toLowerCase().replace(/\s+/g, ".")}@student.campusvault.app`,
          passwordHash: studentHash,
          role: "STUDENT",
          emailVerified: new Date(),
          collegeId: college.id,
          branchId: branch.id,
          semesterId: semesters[(index % 8)].id,
          bio:
            index % 2 === 0
              ? "Always hunting for good PYQs. Happy to share my notes."
              : "Final-year student. I upload clean, unit-wise notes.",
        },
      }),
    );
  }

  const subjects = await prisma.subject.findMany({
    include: { branch: { select: { collegeId: true } } },
    orderBy: [{ branchId: "asc" }, { code: "asc" }],
  });

  const resources = [];
  for (let index = 0; index < 30; index += 1) {
    const subject = subjects[(index * 7) % subjects.length];
    const template = RESOURCE_TYPES[index % RESOURCE_TYPES.length];
    const year = 2019 + (index % 6);
    const title =
      template.type === "SYLLABUS"
        ? `${subject.name} — Official Syllabus`
        : `${subject.name} — ${template.label}${template.type === "PYQ" ? ` (${year})` : ""}`;
    const description = [
      `Curated ${template.label.toLowerCase()} for ${subject.name} (${subject.code}).`,
      "Covers the most repeated questions and important topics from the prescribed syllabus.",
      "Please report any mistakes so we can keep this resource accurate for everyone.",
    ].join(" ");

    const pdf = makePdf(title, `${subject.code} • ${template.label}`);
    const fileName = `seed-${String(index + 1).padStart(2, "0")}.pdf`;
    await writeFile(path.join(UPLOAD_DIR, fileName), pdf);
    const fileUrl = `/api/files/${fileName}`;
    const fileHash = createHash("sha256").update(pdf).digest("hex");

    const status: ResourceStatus =
      index === 7 ? "REJECTED" : index % 11 === 0 ? "PENDING" : "APPROVED";
    const uploader = index % 9 === 0 ? admin : students[index % students.length];
    const createdAt = new Date(Date.now() - index * 3.2 * 24 * 60 * 60 * 1000);

    const tagNames = Array.from(
      new Set([
        subject.code,
        template.label,
        `semester-${subject.semesterId.slice(-4)}`,
        index % 2 === 0 ? "exam-prep" : "revision",
      ]),
    );

    const resource = await prisma.resource.create({
      data: {
        title,
        description,
        type: template.type,
        status,
        examYear: template.type === "PYQ" ? year : null,
        collegeId: subject.branch.collegeId,
        branchId: subject.branchId,
        semesterId: subject.semesterId,
        subjectId: subject.id,
        uploaderId: uploader.id,
        fileUrl,
        fileName: `sample-${subject.code.toLowerCase()}.pdf`,
        fileSize: pdf.byteLength,
        mimeType: "application/pdf",
        fileHash,
        downloads: 12 + ((index * 37) % 480),
        createdAt,
        updatedAt: createdAt,
        tags: {
          create: tagNames.map((name) => ({
            tag: {
              connectOrCreate: {
                where: { slug: slugify(name) },
                create: { name, slug: slugify(name) },
              },
            },
          })),
        },
        versions: {
          create: {
            version: 1,
            fileUrl,
            fileName: `sample-${subject.code.toLowerCase()}.pdf`,
            fileSize: pdf.byteLength,
            mimeType: "application/pdf",
            changelog: "Initial upload",
            createdById: uploader.id,
            createdAt,
          },
        },
      },
    });

    // A few resources have a second version with a changelog.
    if (index % 6 === 0) {
      const v2 = makePdf(`${title} (revised)`, "Version 2 — corrected answers");
      const v2Name = `seed-${String(index + 1).padStart(2, "0")}-v2.pdf`;
      await writeFile(path.join(UPLOAD_DIR, v2Name), v2);
      const v2Url = `/api/files/${v2Name}`;
      await prisma.resourceVersion.create({
        data: {
          resourceId: resource.id,
          version: 2,
          fileUrl: v2Url,
          fileName: `sample-${subject.code.toLowerCase()}-v2.pdf`,
          fileSize: v2.byteLength,
          mimeType: "application/pdf",
          changelog: "Fixed answer keys and added diagrams.",
          createdById: uploader.id,
        },
      });
      await prisma.resource.update({
        where: { id: resource.id },
        data: {
          fileUrl: v2Url,
          fileSize: v2.byteLength,
          fileHash: createHash("sha256").update(v2).digest("hex"),
        },
      });
    }

    resources.push(resource);
  }
  console.log(`  • ${resources.length} resources`);

  // Ratings, comments, bookmarks, downloads.
  for (const [index, resource] of resources.entries()) {
    const raters = [
      students[index % students.length],
      students[(index + 2) % students.length],
      students[(index + 4) % students.length],
    ];
    const values = [5, 4, 5];
    for (let r = 0; r < raters.length; r += 1) {
      await prisma.rating.upsert({
        where: {
          resourceId_userId: { resourceId: resource.id, userId: raters[r].id },
        },
        update: { value: values[r] },
        create: {
          resourceId: resource.id,
          userId: raters[r].id,
          value: values[r],
        },
      });
    }
    const average = values.reduce((sum, value) => sum + value, 0) / values.length;
    await prisma.resource.update({
      where: { id: resource.id },
      data: { ratingAvg: average, ratingCount: values.length },
    });

    if (index % 3 === 0) {
      await prisma.comment.create({
        data: {
          resourceId: resource.id,
          userId: students[(index + 1) % students.length].id,
          body:
            index % 2 === 0
              ? "Super helpful — this exact paper came up in our internals. Thanks for uploading!"
              : "Notes are clean and unit-wise. Would love a solutions PDF too.",
        },
      });
      await prisma.comment.create({
        data: {
          resourceId: resource.id,
          userId: students[(index + 3) % students.length].id,
          body: "Bookmarked. Our whole batch is using this now.",
        },
      });
    }

    await prisma.like.createMany({
      data: [
        {
          resourceId: resource.id,
          userId: students[(index + 2) % students.length].id,
        },
        {
          resourceId: resource.id,
          userId: students[(index + 4) % students.length].id,
        },
      ],
      skipDuplicates: true,
    });

    await prisma.bookmark.upsert({
      where: {
        resourceId_userId: {
          resourceId: resource.id,
          userId: students[(index + 5) % students.length].id,
        },
      },
      update: {},
      create: {
        resourceId: resource.id,
        userId: students[(index + 5) % students.length].id,
      },
    });

    await prisma.download.createMany({
      data: [
        {
          resourceId: resource.id,
          userId: students[index % students.length].id,
        },
        {
          resourceId: resource.id,
          userId: students[(index + 1) % students.length].id,
        },
      ],
    });
  }

  await prisma.report.createMany({
    data: [
      {
        resourceId: resources[4].id,
        reporterId: students[0].id,
        reason: "WRONG_CONTENT",
        details: "This paper belongs to the previous syllabus.",
        status: "OPEN",
      },
      {
        resourceId: resources[9].id,
        reporterId: students[1].id,
        reason: "LOW_QUALITY",
        details: "Scanned pages are blurry and hard to read.",
        status: "OPEN",
      },
    ],
  });

  console.log("\n✅ Seed complete.\n");
  console.log("Demo accounts:");
  console.log(`  Admin     ${adminEmail} / ${adminPassword}`);
  console.log(`  Moderator mod@campusvault.app / ${adminPassword}`);
  console.log(`  Student   ${students[0].email} / ${STUDENT_PASSWORD}`);
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
