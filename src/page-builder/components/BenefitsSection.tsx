import { IconMedia } from "./IconGlyph";
import type { BenefitsProps } from "@/page-builder/types";

export default function BenefitsSection({ title, items = [] }: BenefitsProps) {
  const safeItems = Array.isArray(items) ? items : [];

  return (
    <section className="space-y-4">
      {title ? (
        <h2 className="text-2xl font-black tracking-tight text-tenant-foreground">{title}</h2>
      ) : null}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {safeItems.map((item, index) => (
          <div
            key={`${item.title}-${index}`}
            className="flex items-center gap-3 rounded-2xl border border-tenant-foreground/10 bg-tenant-surface p-4 shadow-sm shadow-tenant-foreground/[0.02]"
          >
            <div className="sf-tint flex shrink-0 items-center justify-center rounded-xl p-2.5 text-tenant-primary ring-1 ring-tenant-primary/10">
              <IconMedia icon={item.icon} iconImage={item.iconImage} alt={item.title} className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-tenant-foreground">{item.title}</p>
              {item.description ? (
                <p className="truncate text-xs sf-muted">{item.description}</p>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}