"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { MessageSquare, Send, Trash2 } from "lucide-react";
import { Button, EmptyState, Label, Textarea } from "@/components/ui";
import { apiFetch, postJson } from "@/lib/client";
import { formatDate, initials } from "@/lib/utils";

export type CommentData = {
  id: string;
  body: string;
  createdAt: Date | string;
  user: {
    id: string;
    name: string;
    avatarUrl: string | null;
    role: string;
  };
};

export function ResourceComments({
  resourceId,
  initialComments,
  currentUserId,
  canDeleteAny,
  isAuthenticated,
}: {
  resourceId: string;
  initialComments: CommentData[];
  currentUserId: string | null;
  canDeleteAny: boolean;
  isAuthenticated: boolean;
}) {
  const router = useRouter();
  const [comments, setComments] = useState<CommentData[]>(initialComments);
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!body.trim()) return;
    setLoading(true);
    try {
      const data = await postJson<{ comment: CommentData }>(
        `/api/resources/${resourceId}/comments`,
        { body },
      );
      setComments((current) => [...current, data.comment]);
      setBody("");
      toast.success("Comment posted.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not post comment.");
    } finally {
      setLoading(false);
    }
  }

  async function remove(commentId: string) {
    if (!window.confirm("Delete this comment?")) return;
    try {
      await apiFetch(`/api/resources/${resourceId}/comments`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ commentId }),
      });
      setComments((current) => current.filter((comment) => comment.id !== commentId));
      toast.success("Comment deleted.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete comment.");
    }
  }

  return (
    <section id="comments" className="space-y-4">
      <h2 className="flex items-baseline gap-2 border-b pb-2 font-serif text-xl font-semibold">
        <MessageSquare className="h-4 w-4 self-center" /> Discussion
        <span className="font-mono text-[11px] font-normal text-muted-foreground">
          {comments.length} {comments.length === 1 ? "note" : "notes"}
        </span>
      </h2>

      {isAuthenticated ? (
        <form onSubmit={submit} className="space-y-2">
          <Label htmlFor="comment-body" className="sr-only">
            Add a note to the discussion
          </Label>
          <Textarea
            id="comment-body"
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder="Ask a doubt, point out a mistake, or thank the uploader…"
            maxLength={1000}
            rows={3}
          />
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">
              {body.length}/1000
            </span>
            <Button type="submit" size="sm" disabled={loading || !body.trim()}>
              <Send className="h-3.5 w-3.5" />
              {loading ? "Posting…" : "Post comment"}
            </Button>
          </div>
        </form>
      ) : (
        <div className="rounded-[4px] border bg-card p-4 text-sm text-muted-foreground">
          <Link href="/login" className="font-medium text-foreground hover:underline">
            Sign in
          </Link>{" "}
          to join the discussion.
        </div>
      )}

      {comments.length === 0 ? (
        <EmptyState
          title="No comments yet"
          description="Be the first to ask a question or share feedback."
          className="py-10"
        />
      ) : (
        <ul className="space-y-4">
          {comments.map((comment) => {
            const canDelete =
              canDeleteAny || (currentUserId && comment.user.id === currentUserId);
            return (
              <li key={comment.id} className="flex gap-3">
                {comment.user.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={comment.user.avatarUrl}
                    alt=""
                    className="h-9 w-9 shrink-0 rounded-[2px] object-cover"
                  />
                ) : (
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[3px] border bg-secondary font-mono text-[11px] font-semibold">
                    {initials(comment.user.name)}
                  </span>
                )}
                <div className="min-w-0 flex-1 rounded-[4px] border bg-card p-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-medium text-foreground">
                      {comment.user.name}
                    </span>
                    {comment.user.role !== "STUDENT" ? (
                      <span className="rounded-[2px] border bg-secondary px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground">
                        {comment.user.role === "ADMIN" ? "Admin" : "Moderator"}
                      </span>
                    ) : null}
                    <span className="text-muted-foreground">
                      {formatDate(comment.createdAt)}
                    </span>
                    {canDelete ? (
                      <button
                        type="button"
                        onClick={() => remove(comment.id)}
                        className="ml-auto text-muted-foreground hover:text-destructive"
                        aria-label="Delete comment"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>
                  <p className="mt-1.5 whitespace-pre-line break-words text-sm">
                    {comment.body}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
