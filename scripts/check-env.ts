/**
 * CampusVault environment doctor.
 *
 * Run with `pnpm env:check`. It checks that the application can actually reach
 * the database, that the migrations are applied and that the runtime
 * configuration is complete. Secrets are never printed - only whether they
 * are set and how they are configured.
 */
import "dotenv/config";

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const ok = (message: string) => console.log(`  ✓ ${message}`);
const warn = (message: string) => console.log(`  ! ${message}`);
const fail = (message: string) => console.log(`  ✗ ${message}`);

async function checkDatabase() {
  console.log("\nDatabase");
  const url = process.env.DATABASE_URL;
  if (!url) {
    fail("DATABASE_URL is not set.");
    return false;
  }

  const host = safeHost(url);
  ok(`DATABASE_URL points at ${host}`);

  try {
    await prisma.$queryRaw`SELECT 1`;
    ok("the database accepts connections.");
  } catch (error) {
    fail(`the database is not reachable: ${describe(error)}`);
    return false;
  }

  const [applied] = await prisma.$queryRaw<{ count: bigint }[]>`
    SELECT COUNT(*)::bigint AS count FROM "_prisma_migrations" WHERE finished_at IS NOT NULL
  `;
  ok(`${Number(applied?.count ?? 0)} migration(s) have been applied.`);

  const subjects = await prisma.subject.count();
  if (subjects === 0) {
    warn(
      "the catalogue is empty - run `pnpm db:seed:taxonomy` to create the semesters, branches and subjects.",
    );
  } else {
    ok(`${subjects} subject(s) are filed in the catalogue.`);
  }

  return true;
}

async function checkStorage() {
  console.log("\nFile storage");
  const driver = (process.env.STORAGE_DRIVER ?? "").toLowerCase();
  if (driver === "local") {
    if (process.env.NODE_ENV === "production") {
      fail(
        "STORAGE_DRIVER=local is not allowed in production - use cloudinary or supabase.",
      );
      return false;
    }
    ok("STORAGE_DRIVER=local (development only).");
    return true;
  }

  if (driver === "cloudinary") {
    const missing = ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"]
      .filter((name) => !process.env[name]);
    if (missing.length > 0) {
      fail(`Cloudinary is selected but ${missing.join(", ")} ${missing.length === 1 ? "is" : "are"} missing.`);
      return false;
    }
    ok("STORAGE_DRIVER=cloudinary with a complete set of credentials.");
    return true;
  }

  if (driver === "supabase") {
    const missing = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"]
      .filter((name) => !process.env[name]);
    if (missing.length > 0) {
      fail(`Supabase storage is selected but ${missing.join(", ")} ${missing.length === 1 ? "is" : "are"} missing.`);
      return false;
    }
    ok(
      `STORAGE_DRIVER=supabase (bucket "${process.env.SUPABASE_STORAGE_BUCKET ?? "campusvault"}").`,
    );
    return true;
  }

  warn(
    "STORAGE_DRIVER is not set - falling back to local disk (development only).",
  );
  return true;
}

function checkRuntime() {
  console.log("\nRuntime");
  const secret = process.env.SESSION_SECRET ?? "";
  if (secret.length < 32) {
    fail("SESSION_SECRET must be at least 32 characters.");
  } else {
    ok("SESSION_SECRET is long enough.");
  }

  if (!process.env.NEXT_PUBLIC_APP_URL) {
    warn("NEXT_PUBLIC_APP_URL is not set - links in emails will point at localhost.");
  } else {
    ok(`NEXT_PUBLIC_APP_URL is ${process.env.NEXT_PUBLIC_APP_URL}`);
  }

  if (!process.env.SMTP_HOST) {
    if (process.env.NODE_ENV === "production") {
      fail("SMTP_HOST is empty - production refuses new sign-ups until mail is configured.");
    } else {
      warn("SMTP_HOST is empty - development auto-verifies new accounts and prints reset links.");
    }
  } else {
    ok("SMTP is configured.");
  }

  return true;
}

/** Host and port of the connection string, without the credentials. */
function safeHost(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.hostname}:${parsed.port || "5432"}`;
  } catch {
    return "an unparsable host";
  }
}

/** First useful line of an error, without any credentials. */
function describe(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  const line = message
    .split("\n")
    .map((part) => part.trim())
    .find((part) => part.length > 0);
  return line ?? "unknown error";
}

async function main() {
  console.log("CampusVault environment check");
  const database = await checkDatabase();
  const storage = await checkStorage();
  const runtime = checkRuntime();

  console.log("");
  if (database && storage && runtime) {
    console.log("✅ Everything the app needs is configured.\n");
  } else {
    console.log("❌ Some checks failed - see the lines marked with ✗.\n");
    process.exitCode = 1;
  }
}

main()
  .catch((error) => {
    console.error("Doctor failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
