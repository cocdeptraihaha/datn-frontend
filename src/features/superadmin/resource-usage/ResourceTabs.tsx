"use client";

import Link from "next/link";
import { Gauge, Globe2 } from "lucide-react";
import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import { SA_FOCUS } from "@/components/superadmin/ui";
import { PERMISSIONS } from "@/lib/superadmin/contract";
import { cn } from "@/lib/utils";

type ResourceTabKey = "usage" | "domains";

type ResourceTabsProps = {
  active: ResourceTabKey;
};

export default function ResourceTabs({ active }: ResourceTabsProps) {
  const { can } = useSuperAdminAccess();

  const tabs = [
    {
      key: "usage" as const,
      label: "Hạn mức",
      href: "/superadmin/resource-usage",
      icon: Gauge,
      permitted: can(PERMISSIONS.resourceUsageView),
    },
    {
      key: "domains" as const,
      label: "Tên miền",
      href: "/superadmin/resource-usage/domains",
      icon: Globe2,
      permitted: can(PERMISSIONS.domainsView),
    },
  ].filter((tab) => tab.permitted);

  if (tabs.length === 0) {
    return null;
  }

  return (
    <nav
      aria-label="Tài nguyên & hạn mức"
      className="inline-flex flex-wrap items-center gap-1 rounded-full border border-[var(--sa-border)] bg-[var(--sa-panel)] p-1"
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = tab.key === active;

        return (
          <Link
            key={tab.key}
            href={tab.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors",
              SA_FOCUS,
              isActive
                ? "bg-[var(--sa-accent)] text-[var(--sa-on-accent)]"
                : "text-[var(--sa-text)] hover:bg-[var(--sa-panel-raised)]",
            )}
          >
            <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
