"use client";

import { useSyncExternalStore } from "react";
import { ExternalLink } from "lucide-react";
import { SA_FOCUS, SA_MUTED } from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";

const subscribe = () => () => {};

/** Dựng URL storefront ở client để không lệch hydration do cổng chỉ có trên trình duyệt. */
export default function StorefrontLink({ domain }: { domain: string }) {
  const href = useSyncExternalStore(
    subscribe,
    () => {
      const port = window.location.port ? `:${window.location.port}` : "";
      return `${window.location.protocol}//${domain}${port}`;
    },
    () => "",
  );

  if (!href) return <span className={cn("font-mono text-xs", SA_MUTED)}>{domain}</span>;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn("inline-flex items-center gap-1.5 font-mono text-xs text-[var(--sa-accent)] hover:underline", SA_FOCUS)}
    >
      {domain}
      <ExternalLink className="h-3 w-3" aria-hidden="true" />
    </a>
  );
}
