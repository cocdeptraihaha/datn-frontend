import { createElement } from "react";
import type { RichTextProps } from "@/page-builder/types";
import { bodyTypographyClassName, headingTypographyClassName, resolveHeadingLevel, textAlignmentClassName } from "./text-typography";

export default function RichTextSection({ title, content, ...typography }: RichTextProps) {
  const headingTag = resolveHeadingLevel(typography.headingLevel, "h2");
  const headingClass = headingTypographyClassName(typography, { size: "text-xl sm:text-[1.375rem]", weight: "font-bold" });
  const bodyClass = bodyTypographyClassName(typography, { size: "text-sm" });
  return (
    <section className={`min-w-0 rounded-3xl border border-tenant-foreground/10 bg-tenant-surface p-6 shadow-sm shadow-tenant-foreground/[0.02] sm:p-8 ${textAlignmentClassName(typography.textAlignment)}`}>
      {title ? (
        createElement(headingTag, { className: `break-words [overflow-wrap:anywhere] tracking-tight text-tenant-foreground ${headingClass}` }, title)
      ) : null}
      <p className={`${title ? "mt-3 " : ""}whitespace-pre-line break-words [overflow-wrap:anywhere] leading-7 sf-muted ${bodyClass}`}>{content}</p>
    </section>
  );
}
