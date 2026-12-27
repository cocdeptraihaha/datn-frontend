"use client";

import { useEffect, useState } from "react";

type TimedInvoice = { status?: string | null; expires_at?: string | null };

function deadline(row: TimedInvoice) {
  return row.status === "pending" && row.expires_at
    ? Date.parse(row.expires_at)
    : Number.NaN;
}

/** The server owns expires_at. Wake once at the next deadline, not once per row/second. */
export function useInvoiceExpiry<T extends TimedInvoice>(rows: T[], onExpiry?: () => void) {
  const [now, setNow] = useState(Date.now);
  const next = rows.reduce((nearest, row) => {
    const at = deadline(row);
    return at > now ? Math.min(at, nearest) : nearest;
  }, Infinity);

  useEffect(() => {
    if (!Number.isFinite(next)) return;
    const timer = window.setTimeout(() => {
      const current = Date.now();
      setNow(current);
      if (current >= next) onExpiry?.();
    }, Math.min(Math.max(0, next - Date.now()), 2147483647));
    return () => window.clearTimeout(timer);
  }, [next, onExpiry]);

  return rows.map((row) => deadline(row) <= now ? { ...row, status: "expired" } : row);
}
