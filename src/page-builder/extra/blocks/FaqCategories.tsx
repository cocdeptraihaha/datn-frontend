"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { ChevronDown, HelpCircle } from "lucide-react";
import {
  EmptyState,
  SectionHeader,
  headingFontClass,
} from "../ui";
import type { FaqCategory, FaqEntry, FaqCategoriesProps } from "../types";

export default function FaqCategories({
  id,
  title,
  description,
  openFirst = true,
  categories = [],
  headingStyle = "sans",
}: FaqCategoriesProps) {
  const safeCategories: FaqCategory[] = Array.isArray(categories)
    ? categories
    : [];
  const [activeIndex, setActiveIndex] = useState(0);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const rawId = useId();
  const baseId = `${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}-faq`;
  const headingClass = headingFontClass(headingStyle);
  const count = safeCategories.length;
  const active = count === 0 ? 0 : Math.min(activeIndex, count - 1);
  const activeCategory = count > 0 ? safeCategories[active] : null;

  const selectTab = (index: number, focus = true) => {
    if (count === 0) {
      return;
    }

    const next = ((index % count) + count) % count;
    setActiveIndex(next);

    if (focus) {
      tabRefs.current[next]?.focus();
    }
  };

  const handleKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      selectTab(index + 1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      selectTab(index - 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      selectTab(0);
    } else if (event.key === "End") {
      event.preventDefault();
      selectTab(count - 1);
    }
  };

  const renderQuestions = (items: FaqEntry[]) => {
    const safeItems: FaqEntry[] = Array.isArray(items) ? items : [];

    if (safeItems.length === 0) {
      return (
        <EmptyState>
          <HelpCircle
            aria-hidden
            className="mx-auto mb-2 h-5 w-5 text-tenant-foreground"
          />
          Danh mục này chưa có câu hỏi.
        </EmptyState>
      );
    }

    return (
      <div className="space-y-2.5">
        {safeItems.map((item, index) => (
          <details
            key={`${item.question || "question"}-${index}`}
            open={openFirst && index === 0}
            className="group rounded-2xl border border-tenant-foreground/10 bg-tenant-surface shadow-sm shadow-tenant-foreground/[0.02]"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 text-sm font-semibold text-tenant-foreground marker:content-none focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 [&::-webkit-details-marker]:hidden">
              <span className="break-words">{item.question}</span>
              <ChevronDown
                aria-hidden
                className="h-4 w-4 shrink-0 sf-muted transition-transform duration-200 group-open:rotate-180"
              />
            </summary>
            <div className="sf-muted whitespace-pre-line break-words px-4 pb-4 text-sm leading-6">
              {item.answer}
            </div>
          </details>
        ))}
      </div>
    );
  };

  return (
    <section
      id={id}
      className="rounded-[2rem] border border-tenant-foreground/10 bg-tenant-surface p-5 shadow-sm shadow-tenant-foreground/[0.03] sm:p-8"
    >
      <SectionHeader
        title={title}
        description={description}
        headingStyle={headingStyle}
      />

      {count === 0 || !activeCategory ? (
        <EmptyState className="mt-5">
          <HelpCircle
            aria-hidden
            className="mx-auto mb-2 h-6 w-6 text-tenant-foreground"
          />
          Chưa có danh mục câu hỏi nào.
        </EmptyState>
      ) : (
        <div className="mt-6 space-y-5">
          {count > 1 ? (
            <div
              role="tablist"
              aria-label="Danh mục câu hỏi"
              className="no-scrollbar flex gap-2 overflow-x-auto pb-1"
            >
              {safeCategories.map((category, index) => {
                const selected = index === active;

                return (
                  <button
                    key={`${category.name || "category"}-${index}`}
                    ref={(element) => {
                      tabRefs.current[index] = element;
                    }}
                    id={`${baseId}-tab-${index}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls={`${baseId}-panel-${index}`}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => selectTab(index, false)}
                    onKeyDown={(event) => handleKeyDown(event, index)}
                    className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 ${
                      selected
                        ? "bg-tenant-primary text-tenant-primary-foreground shadow-sm"
                        : "border border-tenant-foreground/10 bg-tenant-surface text-tenant-foreground hover:border-tenant-foreground/20 hover:text-tenant-foreground"
                    }`}
                  >
                    {category.name || `Danh mục ${index + 1}`}
                  </button>
                );
              })}
            </div>
          ) : (
            <h3
              className={`break-words text-base font-bold text-tenant-foreground ${headingClass}`}
            >
              {activeCategory.name || "Câu hỏi"}
            </h3>
          )}

          <div
            id={`${baseId}-panel-${active}`}
            role="tabpanel"
            aria-labelledby={
              count > 1
                ? `${baseId}-tab-${active}`
                : undefined
            }
            tabIndex={0}
            className="rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2"
          >
            {renderQuestions(activeCategory.items)}
          </div>
        </div>
      )}
    </section>
  );
}
