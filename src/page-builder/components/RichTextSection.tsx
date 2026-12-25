import type { RichTextProps } from "@/page-builder/types";

export default function RichTextSection({ title, content }: RichTextProps) {
  return (
    <section className="rounded-3xl border border-tenant-foreground/10 bg-tenant-surface p-6 shadow-sm shadow-tenant-foreground/[0.02] sm:p-8">
      {title ? (
        <h2 className="text-xl font-bold tracking-tight text-tenant-foreground sm:text-[1.375rem]">{title}</h2>
      ) : null}
      <p className="mt-3 whitespace-pre-line text-sm leading-7 sf-muted">{content}</p>
    </section>
  );
}
