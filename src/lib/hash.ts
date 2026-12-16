import { createHash } from "node:crypto";

/**
 * SHA-256 hex digest of a file buffer.
 *
 * Uploaded files are hashed so the same document cannot be published twice.
 * Kept in its own module (no Prisma or Next imports) so the hashing can be
 * unit tested without booting the database client.
 */
export function hashBuffer(buffer: Buffer): string {
  return createHash("sha256").update(buffer).digest("hex");
}
