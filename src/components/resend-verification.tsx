"use client";

import { useState, type FormEvent } from "react";
import { MailCheck } from "lucide-react";
import { Button, Input, Label, Spinner } from "@/components/ui";
import { postJson } from "@/lib/client";

/**
 * Small self-contained form used on the verification page and on the
 * dashboard banner. It always shows a neutral message so it cannot be used to
 * discover which email addresses have accounts.
 */
export function ResendVerification({ email = "" }: { email?: string }) {
  const [value, setValue] = useState(email);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await postJson("/api/auth/resend-verification", { email: value });
      setSent(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not send the verification email.",
      );
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <div
        role="status"
        className="mt-4 flex items-start gap-2 rounded-[4px] border border-emerald-600/30 bg-emerald-500/10 p-3 text-sm text-emerald-800 dark:text-emerald-300"
      >
        <MailCheck className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          If that account still needs verification, a new link is on its way.
          Check your inbox and spam folder.
        </span>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="mt-4 space-y-3" noValidate>
      {error ? (
        <p
          role="alert"
          className="rounded-[4px] border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {error}
        </p>
      ) : null}
      <div className="space-y-1.5">
        <Label htmlFor="resend-email">Email address</Label>
        <Input
          id="resend-email"
          type="email"
          autoComplete="email"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="you@college.edu"
          required
        />
      </div>
      <Button type="submit" variant="outline" size="sm" disabled={loading || !value}>
        {loading ? <Spinner /> : null}
        {loading ? "Sending…" : "Resend verification email"}
      </Button>
    </form>
  );
}
