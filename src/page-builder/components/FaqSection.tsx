import { ChevronDown, HelpCircle } from "lucide-react";
import type { FaqSectionProps } from "@/page-builder/types";

export default function FaqSection({ title, openFirst = false, items = [] }: FaqSectionProps) {
  const safeItems = Array.isArray(items) ? items : [];

  return (
    <section className="space-y-4">
      {title ? (
        <h2 className="text-2xl font-black tracking-tight text-slate-900">{title}</h2>
      ) : null}

      {safeItems.length === 0 ? (
        <div className="flex items-center gap-2 rounded-2xl border border-dashed border-slate-200 bg-white/70 px-4 py-6 text-sm text-slate-400">
          <HelpCircle className="h-4 w-4" />
          Chưa có câu hỏi nào.
        </div>
      ) : (
        <div className="space-y-2.5">
          {safeItems.map((item, index) => (
            <details
              key={`${item.question}-${index}`}
              open={openFirst && index === 0}
              className="group rounded-2xl border border-slate-200/70 bg-white shadow-sm shadow-slate-900/[0.02]"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 text-sm font-semibold text-slate-800 marker:content-none focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 [&::-webkit-details-marker]:hidden">
                <span>{item.question}</span>
                <ChevronDown className="h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 group-open:rotate-180" />
              </summary>
              <div className="whitespace-pre-line px-4 pb-4 text-sm leading-6 text-slate-600">
                {item.answer}
              </div>
            </details>
          ))}
        </div>
      )}
    </section>
  );
}