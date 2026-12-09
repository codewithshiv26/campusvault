import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isStaff } from "@/lib/auth";
import { getSession } from "@/lib/session";
import { readLocalUpload, storageDriver } from "@/lib/storage";
import { MIME_BY_EXTENSION } from "@/lib/constants";

/**
 * Serves locally-stored uploads.
 *
 * Access mirrors the resource visibility rules: files attached to an approved
 * resource are public, while files belonging to pending/rejected resources are
 * limited to the uploader and staff. A file that no resource references (for
 * example an abandoned upload) is not served at all.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  if (storageDriver() !== "local") {
    return new NextResponse("Not found", { status: 404 });
  }

  const { path: segments } = await params;
  const fileName = segments.join("/");
  if (segments.length !== 1) {
    return new NextResponse("Not found", { status: 404 });
  }

  const storedPath = `/api/files/${fileName}`;
  const resource = await prisma.resource.findFirst({
    where: {
      OR: [
        { fileUrl: storedPath },
        { versions: { some: { fileUrl: storedPath } } },
      ],
    },
    select: { status: true, uploaderId: true },
  });

  // Never reveal whether an unreferenced file exists.
  if (!resource) {
    return new NextResponse("Not found", { status: 404 });
  }

  const isApproved = resource.status === "APPROVED";
  if (!isApproved) {
    const session = await getSession();
    const allowed =
      session !== null &&
      (session.user.id === resource.uploaderId ||
        isStaff(session.user.role));
    if (!allowed) {
      return new NextResponse("Not found", { status: 404 });
    }
  }

  const buffer = await readLocalUpload(fileName);
  if (!buffer) {
    return new NextResponse("Not found", { status: 404 });
  }

  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  const mimeType = MIME_BY_EXTENSION[ext]?.[0] ?? "application/octet-stream";
  const searchParams = new URL(request.url).searchParams;
  const download = searchParams.has("download");

  const requested = searchParams.get("name") ?? fileName;
  const safeName =
    requested
      .replace(/[^a-zA-Z0-9._ -]/g, "_")
      .replace(/^\.+/, "")
      .slice(0, 120)
      .trim() || "download";

  const headers = new Headers({
    "Content-Type": mimeType,
    "Content-Length": String(buffer.byteLength),
    // Pending/rejected files must not land in shared caches.
    "Cache-Control": isApproved
      ? "public, max-age=3600"
      : "private, no-store",
    "X-Content-Type-Options": "nosniff",
    // Always be explicit: previews stay inline, downloads are attachments.
    "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${safeName}"`,
  });

  return new NextResponse(new Uint8Array(buffer), { headers });
}
