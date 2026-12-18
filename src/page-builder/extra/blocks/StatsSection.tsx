import { BarChart3 } from "lucide-react";
import { StatsArtwork } from "../artwork";
import { ContentIcon } from "../icons";
import { EmptyState, SectionHeader } from "../ui";
import type { StatItem, StatsSectionProps } from "../types";

const columnsClass: Record<string, string> = {
  "2": "grid-cols-2",
  "3": "grid-cols-2 lg:grid-cols-3",
  "4": "grid-cols-2 lg:grid-cols-4",
};

export default function StatsSection({
  id,
  eyebrow,
  title,
  description,
  items = [],
  variant = "cards",
  columns = "3",
  headingStyle = "sans",
}: StatsSectionProps) {
  const safeItems: StatItem[] = Array.isArray(items) ? items : [];
  const gridClass = columnsClass[columns] ?? columnsClass["3"];
  const inline = variant === "inline";
  const tinted = variant === "tinted";

  const list = (
    <dl className={`grid gap-4 ${gridClass}`}>
      {safeItems.map((item, index) => (
        <div
          key={`${item.label || "stat"}-${index}`}
          className={`flex min-w-0 flex-col-reverse gap-1.5 rounded-2xl border border-tenant-foreground/10 p-5 ${
            inline
              ? "border-0 bg-transparent p-2 shadow-none"
              : tinted
                ? "bg-tenant-surface"
                : "bg-tenant-surface shadow-sm shadow-tenant-foreground/[0.03]"
          }`}
        >
          <dt className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] sf-muted">
            {item.icon ? (
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-tenant-primary text-tenant-primary-foreground">
                <ContentIcon name={item.icon} className="h-3.5 w-3.5" />
              </span>
            ) : null}
            <span className="break-words">{item.label}</span>
          </dt>
          <dd className="break-words text-2xl font-black leading-tight tracking-tight text-tenant-foreground sm:text-3xl">
            {item.value}
            {item.note ? (
              <span className="sf-muted mt-1 block text-xs font-normal leading-5">
                {item.note}
              </span>
            ) : null}
          </dd>
        </div>
      ))}
    </dl>
  );

  return (
    <section id={id} className="space-y-6">
      <SectionHeader
        eyebrow={eyebrow}
        title={title}
        description={description}
        headingStyle={headingStyle}
      />

      {safeItems.length === 0 ? (
        <EmptyState>
          <BarChart3
            aria-hidden
            className="mx-auto mb-2 h-6 w-6 text-tenant-foreground"
          />
          Chưa có số liệu nào.
        </EmptyState>
      ) : tinted ? (
        <div className="sf-tint relative overflow-hidden rounded-[2rem] p-5 text-tenant-foreground sm:p-7">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-70"
          >
            <StatsArtwork />
          </div>
          <div className="relative">{list}</div>
        </div>
      ) : inline ? (
        <div className="rounded-3xl border border-tenant-foreground/10 bg-tenant-surface p-5 shadow-sm shadow-tenant-foreground/[0.03] sm:p-7">
          {list}
        </div>
      ) : (
        list
      )}
    </section>
  );
}
