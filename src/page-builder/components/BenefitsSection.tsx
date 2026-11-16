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
        <h2 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">{title}</h2>
      ) : null}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {safeItems.map((item, index) => {
          const Icon = icons[item.icon as keyof typeof icons] ?? Sparkles;

          return (
            <div
              key={`${item.title}-${index}`}
              className="flex items-center gap-3 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900"
            >
              <div className="rounded-xl bg-blue-50 p-2.5 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400">
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-bold text-gray-900 dark:text-white">{item.title}</p>
                {item.description ? (
                  <p className="text-[11px] text-gray-400 dark:text-gray-500">{item.description}</p>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
