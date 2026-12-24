"use client";

import * as React from "react";
import { Loader2, AlertCircle } from "lucide-react";
import {
  detectFieldsFromPdfText,
  extractPdfPageTextRuns,
} from "@/lib/template-auto-mapper";
import type { TemplateFieldConfig } from "@/lib/template-defaults";

export interface PdfPageDimensions {
  widthPt: number;
  heightPt: number;
}

/**
 * Renders page 1 of any PDF (`data:` URI or HTTPS URL) edge-to-edge onto an HTML5 canvas
 * using `pdfjs-dist` with ZERO browser PDF viewer toolbar or dark gray margins.
 * Also extracts embedded label coordinates so fields auto-snap into ANY PDF template!
 */
export function PdfCanvasBackdrop({
  assetUrl,
  onPageDimensions,
  onAutoDetectFields,
}: {
  assetUrl: string;
  onPageDimensions?: (dims: PdfPageDimensions) => void;
  onAutoDetectFields?: (fields: TemplateFieldConfig[]) => void;
}) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    let renderTask: { cancel?: () => void } | null = null;

    async function renderPdfPage() {
      setLoading(true);
      setError(null);
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

        let loadingTask;
        if (assetUrl.startsWith("data:")) {
          const base64 = assetUrl.split(",")[1] ?? "";
          const binary = atob(base64);
          const bytes = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
          }
          loadingTask = pdfjs.getDocument({ data: bytes });
        } else {
          loadingTask = pdfjs.getDocument({ url: assetUrl });
        }

        const pdf = await loadingTask.promise;
        if (cancelled) return;

        const page = await pdf.getPage(1);
        if (cancelled) return;

        // Exact PDF page points (1:1 coordinate system used by pdf-lib)
        const baseViewport = page.getViewport({ scale: 1 });
        onPageDimensions?.({
          widthPt: baseViewport.width,
          heightPt: baseViewport.height,
        });

        // Automatically detect blank label -> value boxes in ANY PDF template
        if (onAutoDetectFields) {
          try {
            const runs = await extractPdfPageTextRuns(page, baseViewport.height);
            const detected = detectFieldsFromPdfText(
              runs,
              baseViewport.width,
              baseViewport.height
            );
            if (detected.length > 0) {
              onAutoDetectFields(detected);
            }
          } catch {
            // Non-fatal: scanned PDFs without embedded text simply skip auto-detection
          }
        }

        // Render sharply at 2x resolution for crisp text & lines on retina displays
        const viewport = page.getViewport({ scale: 2 });
        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;

        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);

        const ctx = canvas.getContext("2d");
        if (!ctx) {
          throw new Error("Could not initialize 2D canvas context.");
        }

        renderTask = page.render({
          canvasContext: ctx,
          viewport,
          canvas,
        });
        await (renderTask as { promise: Promise<void> }).promise;
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Could not render PDF template preview."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void renderPdfPage();

    return () => {
      cancelled = true;
      try {
        renderTask?.cancel?.();
      } catch {
        // Ignore cancellation cleanup errors
      }
    };
  }, [assetUrl, onPageDimensions, onAutoDetectFields]);

  return (
    <div className="relative h-full w-full bg-white">
      <canvas
        ref={canvasRef}
        className="block h-full w-full"
        aria-label="PDF Hall Ticket Template"
      />
      {loading && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-white/90 text-xs text-slate-600">
          <Loader2 className="h-5 w-5 animate-spin text-gold-dark" />
          Rendering exact PDF page...
        </div>
      )}
      {error && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-red-50/95 p-4 text-center text-xs text-status-danger">
          <AlertCircle className="h-5 w-5" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
