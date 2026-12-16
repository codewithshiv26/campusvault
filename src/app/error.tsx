"use client";

import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="container flex min-h-[60vh] items-center justify-center py-16">
      <div className="w-full max-w-lg rounded-[4px] border bg-card">
        <div className="border-t-2 border-brand px-8 py-10 text-center">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-[3px] border bg-secondary text-destructive">
            <AlertTriangle className="h-7 w-7" />
          </div>
          <p className="mt-5 font-mono text-[11px] text-muted-foreground">
            Reference desk / error
          </p>
          <h1 className="mt-1.5 font-serif text-3xl font-semibold tracking-[-0.015em]">
            Something went wrong
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
            An unexpected error occurred. Please try again — if it keeps
            happening, contact support.
          </p>
          {error.digest ? (
            <p className="mt-4 border-t pt-3 font-mono text-[11px] text-muted-foreground/70">
              Reference: {error.digest}
            </p>
          ) : null}
          <Button className="mt-6" onClick={reset}>
            Try again
          </Button>
        </div>
      </div>
    </div>
  );
}
