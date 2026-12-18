import { BookOpen, FileText, ListTree } from "lucide-react";
import {
  EmptyState,
  SectionHeader,
  SmartLink,
  actionButtonClass,
  hasSafeHref,
  headingFontClass,
} from "../ui";
import type { PolicySectionItem, PolicySectionProps } from "../types";

const anchorBase = (id?: string): string => {
  const cleaned = (id ?? "policy").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 48);
  return cleaned || "policy";
};

export default function PolicySection({
  id,
  eyebrow,
  title,
  intro,
  updatedLabel,
  showToc = true,
  sections = [],
  contactNote,
  contactLabel,
  contactHref,
  headingStyle = "sans",
}: PolicySectionProps) {
  const safeSections: PolicySectionItem[] = Array.isArray(sections) ? sections : [];
  const headingClass = headingFontClass(headingStyle);
  const base = anchorBase(id);
  const showNav = Boolean(showToc && safeSections.length > 1);
  const showContact = Boolean(contactLabel && hasSafeHref(contactHref));

  return (
    <section
      id={id}
      className="rounded-[2rem] border border-tenant-foreground/10 bg-tenant-surface p-6 shadow-sm shadow-tenant-foreground/[0.03] sm:p-8 lg:p-10"
    >
      <div className="space-y-7">
        <div className="space-y-4">
          <SectionHeader
            eyebrow={eyebrow}
            title={title}
            headingStyle={headingStyle}
          />
          {updatedLabel ? (
            <p className="inline-flex items-center gap-2 rounded-full bg-tenant-primary px-3 py-1 text-xs font-semibold text-tenant-primary-foreground">
              <BookOpen aria-hidden className="h-3.5 w-3.5" />
              {updatedLabel}
            </p>
          ) : null}
          {intro ? (
            <p className="sf-muted max-w-3xl whitespace-pre-line break-words text-sm leading-7 sm:text-base">
              {intro}
            </p>
          ) : null}
        </div>

        <div
          className={
            showNav
              ? "grid gap-8 lg:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]"
              : "grid"
          }
        >
          {showNav ? (
            <nav
              aria-label="Mục lục nội dung"
              className="sf-tint h-fit rounded-2xl border border-tenant-foreground/10 p-4 lg:sticky lg:top-24"
            >
              <p className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-tenant-foreground">
                <ListTree aria-hidden className="h-4 w-4" />
                Mục lục
              </p>
              <ol className="space-y-1">
                {safeSections.map((section, index) => (
                  <li key={`toc-${index}`}>
                    <a
                      href={`#${base}-muc-${index + 1}`}
                      className="block rounded-lg px-2 py-1.5 text-sm leading-5 text-tenant-foreground transition-colors hover:bg-tenant-primary/10 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary"
                    >
                      {section.heading || `Mục ${index + 1}`}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          ) : null}

          {safeSections.length === 0 ? (
            <EmptyState>
              <FileText
                aria-hidden
                className="mx-auto mb-2 h-6 w-6 text-tenant-foreground"
              />
              Chưa có nội dung chính sách.
            </EmptyState>
          ) : (
            <div className="min-w-0 space-y-6">
              {safeSections.map((section, index) => {
                const headingId = `${base}-muc-${index + 1}`;

                return (
                  <section
                    key={`${section.heading || "section"}-${index}`}
                    aria-labelledby={headingId}
                    className="scroll-mt-24 border-b border-tenant-foreground/10 pb-6 last:border-b-0 last:pb-0"
                  >
                    <div className="flex items-baseline gap-3">
                      <span
                        aria-hidden
                        className="shrink-0 font-mono text-xs font-bold text-tenant-foreground"
                      >
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <h3
                        id={headingId}
                        className={`break-words text-lg font-bold tracking-tight text-tenant-foreground ${headingClass}`}
                      >
                        {section.heading || `Mục ${index + 1}`}
                      </h3>
                    </div>
                    {section.body ? (
                      <p className="sf-muted mt-2 whitespace-pre-line break-words text-sm leading-7">
                        {section.body}
                      </p>
                    ) : null}
                  </section>
                );
              })}
            </div>
          )}
        </div>

        {contactNote || showContact ? (
          <div className="flex flex-col gap-3 rounded-2xl border border-tenant-foreground/10 bg-tenant-background/60 p-4 sm:flex-row sm:items-center sm:justify-between">
            {contactNote ? (
              <p className="sf-muted break-words text-sm leading-6">
                {contactNote}
              </p>
            ) : (
              <span />
            )}
            {showContact ? (
              <SmartLink
                href={contactHref}
                className={`${actionButtonClass} shrink-0`}
              >
                {contactLabel}
              </SmartLink>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}
