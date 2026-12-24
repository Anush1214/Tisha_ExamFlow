"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Html5Qrcode } from "html5-qrcode";
import { Camera, CameraOff, QrCode, ArrowRight, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function QrScannerClient() {
  const router = useRouter();
  const [scanning, setScanning] = React.useState(false);
  const [manualUrl, setManualUrl] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const scannerRef = React.useRef<Html5Qrcode | null>(null);

  const stopScanner = React.useCallback(async () => {
    try {
      if (scannerRef.current?.isScanning) {
        await scannerRef.current.stop();
      }
      scannerRef.current?.clear();
    } catch {
      // Ignore stop cleanup errors
    } finally {
      setScanning(false);
    }
  }, []);

  React.useEffect(() => {
    return () => {
      void stopScanner();
    };
  }, [stopScanner]);

  const navigateFromDecoded = React.useCallback(
    async (decodedText: string) => {
      await stopScanner();
      try {
        const parsed = new URL(decodedText);
        if (parsed.pathname === "/verify") {
          router.push(`${parsed.pathname}${parsed.search}`);
          return;
        }
      } catch {
        // Fallback if plain query/path pasted
      }
      if (decodedText.startsWith("/verify?")) {
        router.push(decodedText);
      } else {
        setError("Scanned QR is not a valid Trisha ExamFlow Hall Ticket link.");
      }
    },
    [router, stopScanner]
  );

  const startScanner = async () => {
    setError(null);
    try {
      const html5Qr = new Html5Qrcode("trisha-qr-reader");
      scannerRef.current = html5Qr;
      await html5Qr.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 250, height: 250 } },
        (decodedText) => {
          void navigateFromDecoded(decodedText);
        },
        () => {
          // Ignore per-frame decode misses
        }
      );
      setScanning(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? `Camera error: ${err.message}`
          : "Could not access camera. Check browser permissions or use HTTPS."
      );
      setScanning(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <Card className="lg:col-span-7">
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-2">
              <QrCode className="h-5 w-5 text-gold-dark" />
              Live Camera QR Scanner
            </CardTitle>
            <CardDescription>
              Point the device camera at a candidate&apos;s printed or mobile Hall Ticket QR code.
            </CardDescription>
          </div>
          {scanning ? (
            <Button variant="destructive" size="sm" onClick={stopScanner}>
              <CameraOff className="h-4 w-4" /> Stop Camera
            </Button>
          ) : (
            <Button variant="gold" size="sm" onClick={startScanner}>
              <Camera className="h-4 w-4" /> Start Camera
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-status-danger-bg px-3.5 py-2.5 text-sm text-status-danger">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="overflow-hidden rounded-xl border-2 border-dashed border-[#CBD5E1] bg-navy-950/95 min-h-[320px] flex items-center justify-center relative">
            <div id="trisha-qr-reader" className="w-full" />
            {!scanning && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 text-slate-300 text-sm">
                <QrCode className="h-12 w-12 text-gold/80" />
                <span>Click &ldquo;Start Camera&rdquo; to begin scanning</span>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Card className="lg:col-span-5">
        <CardHeader>
          <CardTitle>Manual QR Link Verification</CardTitle>
          <CardDescription>
            Test or verify a Hall Ticket QR URL directly without a camera.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Input
            placeholder="https://.../verify?exam=...&reg=...&sig=..."
            value={manualUrl}
            onChange={(e) => setManualUrl(e.target.value)}
            className="font-code text-xs"
          />
          <Button
            variant="default"
            className="w-full"
            disabled={!manualUrl.trim()}
            onClick={() => void navigateFromDecoded(manualUrl.trim())}
          >
            Open Verification Card
            <ArrowRight className="h-4 w-4" />
          </Button>

          <div className="rounded-lg border border-gold-border bg-gold-soft p-3.5 text-xs text-slate-700 space-y-1">
            <div className="font-semibold text-gold-dark">Volunteer Security Rules</div>
            <ul className="list-disc pl-4 space-y-1">
              <li>Opening a QR link never marks attendance automatically.</li>
              <li>Your 4-digit Gate PIN is saved locally in this browser for fast consecutive scans.</li>
              <li>Tampered signatures are rejected instantly using constant-time HMAC-SHA256 verification.</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
