import { Headphones, RefreshCw, ShieldCheck, Sparkles, Truck } from "lucide-react";
import type { BenefitsProps } from "@/page-builder/types";

const icons = {
  truck: Truck,
  shield: ShieldCheck,
  refresh: RefreshCw,
  headphones: Headphones,
  sparkles: Sparkles,
} as const;

export default function BenefitsSection({ title, items = [] }: BenefitsProps) {
  const safeItems = Array.isArray(items) ? items : [];

  return (
    <section className="space-y-4">
      {title ? (
        <h2 className="text-2xl font-black tracking-tight text-slate-900">{title}</h2>
      ) : null}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {safeItems.map((item, index) => {
          const Icon = icons[item.icon as keyof typeof icons] ?? Sparkles;

          return (
            <div
              key={`${item.title}-${index}`}
              className="flex items-center gap-3 rounded-2xl border border-slate-200/70 bg-white p-4 shadow-sm shadow-slate-900/[0.02]"
            >
              <div className="sf-tint flex shrink-0 items-center justify-center rounded-xl p-2.5 text-tenant-primary ring-1 ring-tenant-primary/10">
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-slate-900">{item.title}</p>
                {item.description ? (
                  <p className="truncate text-xs text-slate-500">{item.description}</p>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
