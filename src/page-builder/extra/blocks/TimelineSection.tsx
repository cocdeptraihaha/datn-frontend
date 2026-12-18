import Image from "next/image";
import { History } from "lucide-react";
import {
  EmptyState,
  SectionHeader,
  headingFontClass,
} from "../ui";
import type { TimelineItem, TimelineSectionProps } from "../types";

export default function TimelineSection({
  id,
  eyebrow,
  title,
  description,
  items = [],
  layout = "vertical",
  headingStyle = "sans",
}: TimelineSectionProps) {
  const safeItems: TimelineItem[] = Array.isArray(items) ? items : [];
  const alternating = layout === "alternating";
  const headingClass = headingFontClass(headingStyle);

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
          <History
            aria-hidden
            className="mx-auto mb-2 h-6 w-6 text-tenant-foreground"
          />
          Chưa có mốc thời gian nào.
        </EmptyState>
      ) : (
        <ol
          className={
            alternating
              ? "relative mx-auto max-w-5xl"
              : "relative space-y-5"
          }
        >
          <span
            aria-hidden
            className={`absolute top-0 w-px bg-tenant-primary/20 ${
              alternating
                ? "left-3.5 h-full lg:left-1/2 lg:-translate-x-1/2"
                : "left-3.5 h-full"
            }`}
          />

          {safeItems.map((item, index) => {
            const isLeft = index % 2 === 0;
            const imageUrl = item.image?.media?.url;

            return (
              <li
                key={`${item.title || "milestone"}-${index}`}
                className={
                  alternating
                    ? "relative pb-6 pl-12 last:pb-0 lg:grid lg:grid-cols-2 lg:gap-12 lg:pl-0"
                    : "relative pl-12"
                }
              >
                <span
                  aria-hidden
                  className={`absolute top-1.5 z-10 flex h-7 w-7 items-center justify-center rounded-full border-4 border-tenant-background bg-tenant-primary text-[10px] font-bold text-tenant-primary-foreground shadow-sm ${
                    alternating
                      ? "left-0 lg:left-1/2 lg:-translate-x-1/2"
                      : "left-0"
                  }`}
                >
                  {index + 1}
                </span>

                <div
                  className={
                    alternating
                      ? isLeft
                        ? "lg:col-start-1"
                        : "lg:col-start-2"
                      : ""
                  }
                >
                  <div className="rounded-2xl border border-tenant-foreground/10 bg-tenant-surface p-5 shadow-sm shadow-tenant-foreground/[0.03]">
                    {item.period ? (
                      <p className="inline-flex items-center rounded-full bg-tenant-primary px-2.5 py-0.5 text-xs font-bold text-tenant-primary-foreground">
                        {item.period}
                      </p>
                    ) : null}
                    {item.title ? (
                      <h3
                        className={`mt-2 break-words text-lg font-bold tracking-tight text-tenant-foreground ${headingClass}`}
                      >
                        {item.title}
                      </h3>
                    ) : null}
                    {item.description ? (
                      <p className="sf-muted mt-1.5 whitespace-pre-line break-words text-sm leading-6">
                        {item.description}
                      </p>
                    ) : null}
                    {imageUrl ? (
                      <div className="relative mt-4 aspect-video overflow-hidden rounded-xl border border-tenant-foreground/10 bg-tenant-background">
                        <Image
                          src={imageUrl}
                          alt={
                            item.image?.alt ||
                            item.image?.media?.alt_text ||
                            item.title ||
                            ""
                          }
                          fill
                          unoptimized
                          sizes="(min-width: 768px) 40vw, 90vw"
                          className="object-cover"
                        />
                      </div>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
