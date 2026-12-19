"use client";

import { ORDER_TABS } from "./order-list-utils";

export default function OrderListTabs({
  activeTab,
  statusCounts,
  onTabChange,
}: {
  activeTab: string;
  statusCounts: Record<string, number>;
  onTabChange: (tabId: string) => void;
}) {
  return (
    <div className="flex border-b border-[var(--app-border)] gap-2 overflow-x-auto">
      {ORDER_TABS.map((tab) => (
        <button
          key={tab.id}
          onClick={() => onTabChange(tab.id)}
          className={`pb-3 px-3 text-sm font-semibold whitespace-nowrap border-b-2 transition-colors flex items-center gap-2 ${
            activeTab === tab.id
              ? "border-[var(--app-focus)] text-[var(--app-accent-foreground)]"
              : "border-transparent text-[var(--app-muted-foreground)] hover:text-[var(--app-card-foreground)]"
          }`}
        >
          <span>{tab.name}</span>
          <span
            className={`text-xs px-2 py-0.5 rounded-full font-bold ${
              activeTab === tab.id
                ? "bg-[var(--app-accent)] text-[var(--app-accent-foreground)]"
                : "bg-[var(--app-muted)] text-[var(--app-muted-foreground)]"
            }`}
          >
            {statusCounts[tab.id] ?? 0}
          </span>
        </button>
      ))}
    </div>
  );
}
