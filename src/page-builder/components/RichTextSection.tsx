import type { RichTextProps } from "@/page-builder/types";

export default function RichTextSection({ title, content }: RichTextProps) {
  return (
    <section className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:p-8">
      {title ? (
        <h2 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">{title}</h2>
      ) : null}
      <p className="mt-3 whitespace-pre-line text-sm leading-7 text-gray-600 dark:text-gray-300">
        {content}
      </p>
    </section>
  );
}
