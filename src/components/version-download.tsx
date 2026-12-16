"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { ApiError, postJson } from "@/lib/client";

/**
 * Downloads a specific resource version through the API so the request is
 * authorized and the download counter stays accurate.
 */
export function VersionDownload({
  resourceId,
  versionId,
  versionNumber,
}: {
  resourceId: string;
  versionId: string;
  versionNumber: number;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function onClick() {
    setLoading(true);
    try {
      const data = await postJson<{ url: string; fileName: string }>(
        `/api/resources/${resourceId}/download`,
        { versionId },
      );
      const anchor = document.createElement("a");
      anchor.href = data.url;
      anchor.download = data.fileName;
      anchor.rel = "noopener";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        toast.error("Sign in to download this resource.");
        router.push(
          `/login?next=${encodeURIComponent(window.location.pathname)}`,
        );
        return;
      }
      toast.error(
        error instanceof Error ? error.message : "Could not download this file.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      aria-label={`Download version ${versionNumber}`}
      className="inline-flex items-center gap-1.5 rounded-[4px] border bg-card px-3 py-1.5 text-xs font-medium hover:bg-muted disabled:opacity-60"
    >
      <Download className="h-3.5 w-3.5" />
      {loading ? "Preparing…" : "Download"}
    </button>
  );
}
