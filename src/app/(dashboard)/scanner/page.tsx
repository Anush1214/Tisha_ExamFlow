import { QrScannerClient } from "@/components/verify/qr-scanner-client";

export const metadata = { title: "Gate Scanner" };

export default function ScannerPage() {
  return <QrScannerClient />;
}
