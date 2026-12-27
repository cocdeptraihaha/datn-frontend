"use client";

import { useEffect, useState } from "react";
import { getApiBaseUrl } from "@/lib/api";
import { supportContactAddress, supportMailto } from "@/lib/support-contact";

export default function SupportEmailLink({ className, label, fallback = "Email hỗ trợ chưa khả dụng." }: {
  className?: string;
  label?: string;
  fallback?: string;
}) {
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    let stopped = false;
    let controller: AbortController | null = null;
    const load = async () => {
      controller?.abort();
      const request = new AbortController();
      controller = request;
      const timeout = setTimeout(() => request.abort(), 8000);
      try {
        const res = await fetch(`${getApiBaseUrl()}/platform/support-contact`, {
          cache: "no-store",
          credentials: "omit",
          signal: request.signal,
        });
        const data: unknown = res.ok ? await res.json() : null;
        const address = data && typeof data === "object" && "support_email" in data
          ? supportContactAddress(data.support_email)
          : null;
        if (!stopped && controller === request && !request.signal.aborted) setEmail(address);
      } catch {
        if (!stopped && controller === request) setEmail(null);
      } finally {
        clearTimeout(timeout);
      }
    };

    void load();
    window.addEventListener("focus", load);
    window.addEventListener("online", load);
    return () => {
      stopped = true;
      controller?.abort();
      window.removeEventListener("focus", load);
      window.removeEventListener("online", load);
    };
  }, []);

  return email
    ? <a className={className} href={supportMailto(email)}>{label || email}</a>
    : <span>{fallback}</span>;
}
