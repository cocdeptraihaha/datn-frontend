import type { ReactNode } from "react";

export default function ProductFormSection({
  icon,
  title,
  action,
  children,
}: {
  icon: ReactNode;
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="admin-card p-6 space-y-4">
      <div
        className={
          action
            ? "flex items-center justify-between border-b border-[var(--app-border)] pb-3"
            : "flex items-center gap-2 border-b border-[var(--app-border)] pb-3"
        }
      >
        <div className="flex items-center gap-2">
          {icon}
          <h2 className="text-base font-semibold text-[var(--app-card-foreground)]">
            {title}
          </h2>
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}
