import type { RichTextProps } from "@/page-builder/types";

export default function RichTextSection({ title, content }: RichTextProps) {
  return (
    <section className="rounded-3xl border border-slate-200/70 bg-white p-6 shadow-sm shadow-slate-900/[0.02] sm:p-8">
      {title ? (
        <h2 className="text-2xl font-black tracking-tight text-slate-900">{title}</h2>
      ) : null}
      <p className="mt-3 whitespace-pre-line text-sm leading-7 text-slate-600">{content}</p>
    </section>
  );
}
