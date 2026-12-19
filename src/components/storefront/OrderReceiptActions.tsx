"use client";

import { useRef, useState } from "react";
import { Download, Loader2 } from "lucide-react";

import customerApi from "@/lib/customerApi";
import type { CustomerHistoryOrder } from "@/features/customer-orders/queries";

type ReceiptFormat = "A4" | "K80";

const RECEIPT_FORMATS: ReceiptFormat[] = ["A4", "K80"];

function describeRequestError(error: unknown): string {
  if (typeof error === "object" && error !== null && "response" in error) {
    const response = (
      error as {
        response?: { status?: unknown; data?: { code?: unknown } };
      }
    ).response;
    const status =
      typeof response?.status === "number" ? `status ${response.status}` : null;
    const code =
      typeof response?.data?.code === "string" ? response.data.code : null;
    return [status, code].filter(Boolean).join(" ") || "request failed";
  }
  return error instanceof Error ? error.message : "unknown error";
}

export function OrderReceiptActions({ order }: { order: CustomerHistoryOrder }) {
  const [downloading, setDownloading] = useState<ReceiptFormat | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inFlightRef = useRef(false);

  if (order.financial_status !== "paid") return null;

  const handleDownload = async (format: ReceiptFormat) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setDownloading(format);
    setError(null);

    try {
      const response = await customerApi.get(
        `/customer/orders/${encodeURIComponent(String(order.id))}/receipt`,
        {
          params: { format },
          responseType: "blob",
        },
      );

      const url = URL.createObjectURL(response.data as Blob);
      try {
        const link = document.createElement("a");
        link.href = url;
        link.download = `bien-nhan-${order.order_number}-${format}.pdf`;
        link.rel = "noopener";
        document.body.appendChild(link);
        link.click();
        link.remove();
      } finally {
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      console.error("customer receipt download failed", describeRequestError(err));
      setError("Không thể tải biên nhận. Vui lòng thử lại.");
    } finally {
      inFlightRef.current = false;
      setDownloading(null);
    }
  };

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      {RECEIPT_FORMATS.map((format) => (
        <button
          key={format}
          type="button"
          onClick={() => void handleDownload(format)}
          disabled={downloading !== null}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-tenant-foreground/10 bg-tenant-surface px-3 py-1.5 text-sm font-medium text-tenant-foreground transition hover:bg-tenant-background focus:outline-none focus:ring-2 focus:ring-tenant-primary disabled:cursor-not-allowed disabled:opacity-60"
        >
          {downloading === format ? (
            <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
          ) : (
            <Download aria-hidden="true" className="h-4 w-4" />
          )}
          {downloading === format ? "Đang tải..." : `Tải biên nhận ${format}`}
        </button>
      ))}
      {error ? (
        <p role="alert" className="w-full text-sm font-medium text-rose-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
