import { NextResponse } from "next/server";
import { readLocalUpload, storageDriver } from "@/lib/storage";
import { MIME_BY_EXTENSION } from "@/lib/constants";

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
    "Cache-Control": "public, max-age=3600",
    "X-Content-Type-Options": "nosniff",
    // Always be explicit: previews stay inline, downloads are attachments.
    "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${safeName}"`,
  });

  return new NextResponse(new Uint8Array(buffer), { headers });
}
