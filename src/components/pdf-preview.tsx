"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  FileWarning,
  Loader2,
  Minus,
  Plus,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui";
import { cn } from "@/lib/utils";

/**
 * A PDF preview that does not depend on the browser's own PDF viewer.
 *
 * Chrome, Firefox and especially mobile Safari either show a blank frame for
 * an embedded PDF or refuse to render it at all, which is why the preview is
 * drawn with PDF.js on a canvas instead. The document is only fetched when the
 * preview is actually shown, and the library itself is loaded on demand.
 */

type PdfStatus = "loading" | "ready" | "error";

type PdfViewport = {
  width: number;
  height: number;
  transform: number[];
};

type PdfPageLike = {
  getViewport: (options: { scale: number }) => PdfViewport;
  render: (options: {
    canvasContext: CanvasRenderingContext2D;
    viewport: PdfViewport;
    transform?: number[];
  }) => { cancel: () => void; promise: Promise<void> };
};

type PdfDocumentLike = {
  numPages: number;
  getPage: (n: number) => Promise<PdfPageLike>;
};

const MIN_SCALE = 0.5;
const MAX_SCALE = 3;

export function PdfPreview({
  url,
  fileName,
  className,
}: {
  url: string;
  fileName?: string;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const documentRef = useRef<PdfDocumentLike | null>(null);
  const renderTaskRef = useRef<{ cancel: () => void } | null>(null);

  const [status, setStatus] = useState<PdfStatus>("loading");
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(0);
  const [scale, setScale] = useState(1);

  // Load the document once.
  useEffect(() => {
    let cancelled = false;
    let loadingTask: { promise: Promise<unknown>; destroy: () => void } | null = null;

    async function load() {
      try {
        const pdfjs = await import("pdfjs-dist");
        if (cancelled) return;

        pdfjs.GlobalWorkerOptions.workerSrc = new URL(
          "pdfjs-dist/build/pdf.worker.min.mjs",
          import.meta.url,
        ).toString();

        loadingTask = pdfjs.getDocument({ url });
        const doc = (await loadingTask.promise) as PdfDocumentLike;
        if (cancelled) return;

        documentRef.current = doc;
        setPageCount(doc.numPages);
        setPage(1);
        setStatus("ready");
      } catch (cause) {
        if (cancelled) return;
        setError(
          cause instanceof Error
            ? cause.message
            : "The document could not be opened.",
        );
        setStatus("error");
      }
    }

    void load();

    return () => {
      cancelled = true;
      renderTaskRef.current?.cancel();
      renderTaskRef.current = null;
      loadingTask?.destroy();
      documentRef.current = null;
    };
  }, [url]);

  // Keep the page inside the document when the file is changed.
  useEffect(() => {
    setPage(1);
  }, [url]);

  // Draw the current page.
  useEffect(() => {
    if (status !== "ready") return;

    let cancelled = false;

    async function draw() {
      const doc = documentRef.current;
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!doc || !canvas || !container) return;

      try {
        const pdfPage = await doc.getPage(page);
        if (cancelled) return;

        const available = container.clientWidth - 2;
        const base = pdfPage.getViewport({ scale: 1 });
        const nextFit = Math.min(1.5, Math.max(0.4, available / base.width));

        const viewport = pdfPage.getViewport({ scale: nextFit * scale });
        const ratio = Math.min(window.devicePixelRatio || 1, 2);

        canvas.width = Math.floor(viewport.width * ratio);
        canvas.height = Math.floor(viewport.height * ratio);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const context = canvas.getContext("2d");
        if (!context) return;

        const task = pdfPage.render({
          canvasContext: context,
          viewport,
          transform: ratio === 1 ? undefined : [ratio, 0, 0, ratio, 0, 0],
        });
        renderTaskRef.current = task;
        await task.promise;
      } catch (cause) {
        if (cancelled) return;
        const message =
          cause instanceof Error ? cause.message : "The page could not be drawn.";
        if (!/cancel/i.test(message)) {
          setError(message);
          setStatus("error");
        }
      }
    }

    void draw();

    return () => {
      cancelled = true;
      renderTaskRef.current?.cancel();
      renderTaskRef.current = null;
    };
  }, [status, page, scale]);

  const goTo = useCallback(
    (next: number) => {
      setPage(Math.min(Math.max(next, 1), Math.max(pageCount, 1)));
    },
    [pageCount],
  );

  if (status === "error") {
    return (
      <div
        className={cn(
          "paper-lines flex flex-col items-center justify-center gap-3 px-6 py-14 text-center",
          className,
        )}
      >
        <FileWarning className="h-9 w-9 text-muted-foreground/70" />
        <div>
          <p className="font-serif text-base font-semibold">
            The preview could not be drawn
          </p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            {error
              ? `The reader reported: ${error}`
              : "The document could not be read in this browser."}{" "}
            Open the file in a new tab or download it instead.
          </p>
        </div>
        <div className="mt-1 flex flex-wrap justify-center gap-2">
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ size: "sm" })}
          >
            Open in new tab
          </a>
          <a
            href={`${url}${url.includes("?") ? "&" : "?"}download=1`}
            className={buttonVariants({ size: "sm", variant: "outline" })}
          >
            Download
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className={cn("bg-muted/40", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={() => goTo(page - 1)}
            disabled={page <= 1}
            aria-label="Previous page"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="min-w-[84px] text-center font-mono text-[11px] text-muted-foreground">
            Page {page} of {pageCount || "…"}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={() => goTo(page + 1)}
            disabled={page >= pageCount}
            aria-label="Next page"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={() => setScale((value) => Math.max(MIN_SCALE, value - 0.25))}
            disabled={scale <= MIN_SCALE}
            aria-label="Zoom out"
          >
            <Minus className="h-4 w-4" />
          </Button>
          <span className="min-w-[48px] text-center font-mono text-[11px] text-muted-foreground">
            {Math.round(scale * 100)}%
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={() => setScale((value) => Math.min(MAX_SCALE, value + 0.25))}
            disabled={scale >= MAX_SCALE}
            aria-label="Zoom in"
          >
            <Plus className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2 font-mono text-[11px]"
            onClick={() => setScale(1)}
          >
            Fit width
          </Button>
        </div>
      </div>

      <div
        ref={containerRef}
        className="flex min-h-[420px] justify-center overflow-auto p-4"
      >
        {status === "loading" ? (
          <div className="flex items-center gap-2 py-16 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Preparing the preview…
          </div>
        ) : (
          <canvas
            ref={canvasRef}
            className="h-auto w-auto bg-white shadow-sm ring-1 ring-black/10"
            aria-label={fileName ? `Preview of ${fileName}` : "Document preview"}
          />
        )}
      </div>
    </div>
  );
}
