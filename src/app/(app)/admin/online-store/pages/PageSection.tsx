import type { ReactNode } from "react";
import { Sparkles } from "lucide-react";

export default function PageSection({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className="space-y-4">
      <div className="flex items-center gap-2">
        <Sparkles className="h-4 w-4 text-[var(--app-accent-foreground)]" />
        <h2 className="text-lg font-semibold text-[var(--app-card-foreground)]">{title}</h2>
      </div>
      <p className="text-sm text-[var(--app-muted-foreground)]">{description}</p>
      <div className="grid gap-4 md:grid-cols-2">{children}</div>
    </section>
  );
}
