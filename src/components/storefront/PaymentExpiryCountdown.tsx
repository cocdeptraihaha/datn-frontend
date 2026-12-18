"use client";

import { useEffect, useRef, useState } from "react";

export function formatRemainingTime(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function PaymentExpiryCountdown({
  expiresAt,
  onExpire,
}: {
  expiresAt: string;
  onExpire?: () => void;
}) {
  const expiresAtMs = Date.parse(expiresAt);
  const hasValidExpiry = Number.isFinite(expiresAtMs);
  const [now, setNow] = useState(() => Date.now());
  const notifiedRef = useRef(false);

  useEffect(() => {
    notifiedRef.current = false;
    if (!hasValidExpiry) return;

    const check = () => {
      const current = Date.now();
      setNow(current);
      if (current >= expiresAtMs && !notifiedRef.current) {
        notifiedRef.current = true;
        onExpire?.();
      }
    };

    check();
    if (Date.now() >= expiresAtMs) return;

    const timer = window.setInterval(check, 1_000);
    return () => window.clearInterval(timer);
  }, [expiresAt, expiresAtMs, hasValidExpiry, onExpire]);

  if (!hasValidExpiry) return null;

  const remainingMs = Math.max(0, expiresAtMs - now);
  const expired = remainingMs <= 0;

  return (
    <p
      role="timer"
      aria-live="off"
      className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-tenant-foreground/10 bg-tenant-background px-3 py-2 text-sm text-tenant-foreground max-sm:text-base"
    >
      <span className="sf-muted">
        {expired ? "Đã hết thời gian thanh toán" : "Thời gian còn lại:"}
      </span>
      {expired ? null : (
        <span className="font-semibold tabular-nums">
          {formatRemainingTime(remainingMs)}
        </span>
      )}
    </p>
  );
}
