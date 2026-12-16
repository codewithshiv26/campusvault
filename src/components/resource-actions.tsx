"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Bookmark,
  BookmarkCheck,
  Check,
  Download,
  Flag,
  Heart,
  Link2,
  Pencil,
  Share2,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui";
import { REPORT_REASONS } from "@/lib/constants";
import { apiFetch, patchJson, postJson } from "@/lib/client";
import { cn } from "@/lib/utils";

type Props = {
  resourceId: string;
  fileUrl: string;
  fileName: string;
  status: string;
  canManage: boolean;
  canModerate: boolean;
  isAuthenticated: boolean;
  initialDownloads: number;
  initialRating: number;
  initialRatingCount: number;
  initialUserRating: number | null;
  initialBookmarked: boolean;
  initialLiked: boolean;
  initialLikes: number;
};

export function ResourceActions({
  resourceId,
  fileUrl,
  fileName,
  status,
  canManage,
  canModerate,
  isAuthenticated,
  initialDownloads,
  initialRating,
  initialRatingCount,
  initialUserRating,
  initialBookmarked,
  initialLiked,
  initialLikes,
}: Props) {
  const router = useRouter();
  const [downloads, setDownloads] = useState(initialDownloads);
  const [rating, setRating] = useState(initialRating);
  const [ratingCount, setRatingCount] = useState(initialRatingCount);
  const [userRating, setUserRating] = useState<number | null>(initialUserRating);
  const [bookmarked, setBookmarked] = useState(initialBookmarked);
  const [liked, setLiked] = useState(initialLiked);
  const [likes, setLikes] = useState(initialLikes);
  const [downloading, setDownloading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const reportTriggerRef = useRef<HTMLButtonElement>(null);
  const reportDialogRef = useRef<HTMLDivElement>(null);

  const loginHref = `/login?next=${encodeURIComponent(`/resources/${resourceId}`)}`;

  // Treat the report form as a real modal: trap focus, close on Escape, keep the
  // page behind it from scrolling and return focus to the trigger afterwards.
  useEffect(() => {
    if (!reportOpen) return;
    const dialog = reportDialogRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusable = () =>
      Array.from(
        dialog?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), select, textarea, input, [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      );
    focusable()[0]?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeReport();
        return;
      }
      if (event.key !== "Tab" || !dialog) return;
      const items = focusable();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [reportOpen]);

  function closeReport() {
    setReportOpen(false);
    reportTriggerRef.current?.focus();
  }

  async function download() {
    if (!isAuthenticated) {
      toast.error("Sign in to download resources.");
      router.push(loginHref);
      return;
    }
    setDownloading(true);
    try {
      const data = await postJson<{ url: string; fileName: string }>(
        `/api/resources/${resourceId}/download`,
        {},
      );
      const anchor = document.createElement("a");
      anchor.href = data.url;
      anchor.download = data.fileName;
      anchor.rel = "noopener";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setDownloads((value) => value + 1);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Download failed.");
    } finally {
      setDownloading(false);
    }
  }

  async function rate(value: number) {
    if (!isAuthenticated) {
      toast.error("Sign in to rate resources.");
      router.push(loginHref);
      return;
    }
    setBusy("rate");
    try {
      const data = await postJson<{
        ratingAvg: number;
        ratingCount: number;
        userValue: number;
      }>(`/api/resources/${resourceId}/rate`, { value });
      setRating(data.ratingAvg);
      setRatingCount(data.ratingCount);
      setUserRating(data.userValue);
      toast.success("Rating saved.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not rate.");
    } finally {
      setBusy(null);
    }
  }

  async function toggleBookmark() {
    if (!isAuthenticated) {
      toast.error("Sign in to save resources.");
      router.push(loginHref);
      return;
    }
    setBusy("bookmark");
    try {
      const data = await postJson<{ bookmarked: boolean }>(
        `/api/resources/${resourceId}/bookmark`,
        {},
      );
      setBookmarked(data.bookmarked);
      toast.success(data.bookmarked ? "Saved to bookmarks." : "Removed from bookmarks.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update bookmark.");
    } finally {
      setBusy(null);
    }
  }

  async function toggleLike() {
    if (!isAuthenticated) {
      toast.error("Sign in to like resources.");
      router.push(loginHref);
      return;
    }
    setBusy("like");
    try {
      const data = await postJson<{ liked: boolean; count: number }>(
        `/api/resources/${resourceId}/like`,
        {},
      );
      setLiked(data.liked);
      setLikes(data.count);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update like.");
    } finally {
      setBusy(null);
    }
  }

  async function share() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      toast.success("Link copied to clipboard.");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy the link. Copy it from the address bar.");
    }
  }

  async function remove() {
    if (!window.confirm("Delete this resource and all of its versions?")) return;
    setBusy("delete");
    try {
      await apiFetch(`/api/resources/${resourceId}`, { method: "DELETE" });
      toast.success("Resource deleted.");
      router.push("/dashboard");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Delete failed.");
    } finally {
      setBusy(null);
    }
  }

  async function moderate(nextStatus: "APPROVED" | "REJECTED") {
    setBusy("moderate");
    try {
      await patchJson("/api/admin/resources", {
        id: resourceId,
        status: nextStatus,
      });
      toast.success(
        nextStatus === "APPROVED" ? "Resource approved." : "Resource rejected.",
      );
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Action failed.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4">
      <Button className="w-full" size="lg" onClick={download} disabled={downloading}>
        <Download className="h-4 w-4" />
        {downloading ? "Preparing…" : "Download"}
      </Button>
      <p className="-mt-2 text-center font-mono text-[11px] text-muted-foreground">
        {downloads} download{downloads === 1 ? "" : "s"} ·{" "}
        {isAuthenticated ? "free with your account" : "sign in required"}
      </p>

      <div className="rounded-[4px] border p-3">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[11px] text-muted-foreground">
            Rate this record
          </span>
          <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
            {ratingCount > 0 ? `${rating.toFixed(1)} · ${ratingCount}` : "No ratings"}
          </span>
        </div>
        <div
          role="group"
          aria-label="Rate this record"
          className="mt-2 flex items-center gap-1"
        >
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => rate(value)}
              disabled={busy === "rate"}
              className="rounded-[2px] p-0.5 transition-colors hover:bg-muted disabled:opacity-50"
              aria-label={`Rate ${value} out of 5`}
              aria-pressed={userRating === value}
            >
              <Star
                className={cn(
                  "h-6 w-6",
                  value <= (userRating ?? Math.round(rating))
                    ? "fill-amber-400 text-amber-400"
                    : "text-muted-foreground/30",
                )}
              />
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Button
          variant="outline"
          onClick={toggleBookmark}
          disabled={busy === "bookmark"}
          aria-pressed={bookmarked}
        >
          {bookmarked ? (
            <BookmarkCheck className="h-4 w-4 text-brand" />
          ) : (
            <Bookmark className="h-4 w-4" />
          )}
          {bookmarked ? "Saved" : "Save"}
        </Button>
        <Button
          variant="outline"
          onClick={toggleLike}
          disabled={busy === "like"}
          aria-pressed={liked}
          title={`${likes} like${likes === 1 ? "" : "s"}`}
        >
          <Heart
            className={cn("h-4 w-4", liked && "fill-brand text-brand")}
          />
          {likes}
        </Button>
        <Button variant="outline" onClick={share}>
          {copied ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
          Share
        </Button>
      </div>

      <Button
        ref={reportTriggerRef}
        variant="ghost"
        className="w-full justify-start text-muted-foreground"
        onClick={() => {
          if (!isAuthenticated) {
            router.push(loginHref);
            return;
          }
          setReportOpen(true);
        }}
      >
        <Flag className="h-4 w-4" /> Report this resource
      </Button>

      {canManage ? (
        <div className="space-y-2 border-t pt-4">
          <Link
            href={`/resources/${resourceId}/edit`}
            className="flex h-9 w-full items-center justify-center gap-2 rounded-[4px] border bg-card text-sm font-medium hover:bg-muted"
          >
            <Pencil className="h-4 w-4" /> Edit resource
          </Link>
          <Button
            variant="ghost"
            className="w-full justify-center text-destructive hover:text-destructive"
            onClick={remove}
            disabled={busy === "delete"}
          >
            <Trash2 className="h-4 w-4" /> Delete resource
          </Button>
        </div>
      ) : null}

      {canModerate && status !== "APPROVED" ? (
        <div className="space-y-2 rounded-[4px] border border-amber-600/30 bg-amber-500/5 p-3">
          <p className="font-mono text-[11px] text-amber-800 dark:text-amber-300">
            Moderation
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button
              size="sm"
              onClick={() => moderate("APPROVED")}
              disabled={busy === "moderate"}
            >
              <Check className="h-4 w-4" /> Approve
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => moderate("REJECTED")}
              disabled={busy === "moderate"}
            >
              <X className="h-4 w-4" /> Reject
            </Button>
          </div>
        </div>
      ) : null}

      {reportOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-resource-title"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeReport();
          }}
        >
          <div
            ref={reportDialogRef}
            className="w-full max-w-md rounded-[6px] border bg-background p-5 shadow-2xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <h2 id="report-resource-title" className="font-serif text-lg font-semibold">
                  Report this resource
                </h2>
                <p className="text-sm text-muted-foreground">
                  Tell us what&apos;s wrong. Moderators will review it.
                </p>
              </div>
              <button
                type="button"
                onClick={closeReport}
                className="text-muted-foreground hover:text-foreground"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              className="mt-4 space-y-3"
              onSubmit={async (event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                setBusy("report");
                try {
                  await postJson(`/api/reports?resourceId=${resourceId}`, {
                    reason: form.get("reason"),
                    details: form.get("details") || undefined,
                  });
                  toast.success("Thanks — our moderators will take a look.");
                  closeReport();
                } catch (error) {
                  toast.error(
                    error instanceof Error ? error.message : "Report failed.",
                  );
                } finally {
                  setBusy(null);
                }
              }}
            >
              <select
                name="reason"
                required
                defaultValue="WRONG_CONTENT"
                className="h-10 w-full rounded-[4px] border border-input bg-card px-3 text-sm"
              >
                {REPORT_REASONS.map((reason) => (
                  <option key={reason.value} value={reason.value}>
                    {reason.label}
                  </option>
                ))}
              </select>
              <textarea
                name="details"
                rows={3}
                maxLength={1000}
                placeholder="Optional details (max 1000 characters)"
                className="w-full rounded-[4px] border border-input bg-card px-3 py-2 text-sm"
              />
              <div className="flex justify-end gap-2">
                <Button
                  variant="ghost"
                  onClick={closeReport}
                  disabled={busy === "report"}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={busy === "report"}>
                  Submit report
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      <p className="flex items-center justify-center gap-1 text-[11px] text-muted-foreground">
        <Link2 className="h-3 w-3" />
        <span className="truncate">{fileName}</span>
      </p>
      <span className="sr-only">{fileUrl}</span>
    </div>
  );
}
