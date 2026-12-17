import Link from "next/link";
import { ArrowUpRight, TrendingDown, TrendingUp, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  eyebrow?: string;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--app-primary)]">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="text-[26px] font-semibold leading-tight tracking-tight text-[var(--app-card-foreground)]">
          {title}
        </h1>
        {description ? (
          <p className="mt-1.5 max-w-2xl text-sm text-[var(--app-muted-foreground)]">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function AdminCard({
  children,
  className,
  hover = false,
}: {
  children: React.ReactNode;
  className?: string;
  hover?: boolean;
}) {
  return (
    <div className={cn("admin-card", hover && "admin-card-hover", className)}>{children}</div>
  );
}

export function SectionCard({
  title,
  description,
  action,
  children,
  className,
  bodyClassName,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <AdminCard className={className}>
      <div className="flex items-start justify-between gap-3 border-b border-[var(--app-border)] px-5 py-4">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-[var(--app-card-foreground)]">{title}</h2>
          {description ? (
            <p className="mt-0.5 text-xs text-[var(--app-muted-foreground)]">{description}</p>
          ) : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      <div className={cn("p-5", bodyClassName)}>{children}</div>
    </AdminCard>
  );
}

export function Sparkline({
  data,
  color = "var(--app-primary)",
  className,
}: {
  data: number[];
  color?: string;
  className?: string;
}) {
  const values = data.length > 1 ? data : [0, 0];
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min || 1;
  const step = 100 / (values.length - 1);

  const points = values.map((value, index) => {
    const x = index * step;
    const y = 30 - ((value - min) / span) * 26;
    return `${x.toFixed(2)},${y.toFixed(2)}`;
  });

  const line = points.join(" ");
  const area = `0,32 ${line} 100,32`;
  const gradientId = `spark-${color.replace(/[^a-zA-Z0-9]/g, "")}`;

  return (
    <svg
      viewBox="0 0 100 32"
      preserveAspectRatio="none"
      className={cn("h-10 w-full", className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={area} fill={`url(#${gradientId})`} />
      <polyline
        points={line}
        fill="none"
        stroke={color}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

export function StatCard({
  label,
  value,
  icon: Icon,
  change,
  hint,
  href,
  spark,
  sparkColor = "var(--app-primary)",
  iconClassName = "bg-[var(--app-accent)] text-[var(--app-accent-foreground)]",
}: {
  label: string;
  value: string | number;
  icon: LucideIcon;
  change?: number;
  hint?: string;
  href?: string;
  spark?: number[];
  sparkColor?: string;
  iconClassName?: string;
}) {
  const positive = (change ?? 0) >= 0;

  const body = (
    <AdminCard hover={Boolean(href)} className="group h-full overflow-hidden">
      <div className="flex items-start justify-between gap-3 p-5 pb-3">
        <div>
          <p className="text-[13px] font-medium text-[var(--app-muted-foreground)]">{label}</p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-[var(--app-card-foreground)]">
            {value}
          </p>
        </div>
        <span
          className={cn(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
            iconClassName,
          )}
        >
          <Icon className="h-[18px] w-[18px]" />
        </span>
      </div>

      <div className="flex items-center gap-2 px-5 pb-4">
        {typeof change === "number" ? (
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
              positive
                ? "bg-[var(--app-success-bg)] text-[var(--app-success)]"
                : "bg-[var(--app-danger-bg)] text-[var(--app-danger)]",
            )}
          >
            {positive ? (
              <TrendingUp className="h-3 w-3" />
            ) : (
              <TrendingDown className="h-3 w-3" />
            )}
            {positive ? "+" : ""}
            {change.toLocaleString("vi-VN")}%
          </span>
        ) : null}
        <span className="truncate text-[11px] text-[var(--app-muted-foreground)]">{hint ?? "30 ngày qua"}</span>
        {href ? (
          <ArrowUpRight className="ml-auto h-3.5 w-3.5 text-[var(--app-muted-foreground)] transition-colors group-hover:text-[var(--app-primary)]" />
        ) : null}
      </div>

      {spark && spark.length > 1 ? <Sparkline data={spark} color={sparkColor} /> : null}
    </AdminCard>
  );

  return href ? (
    <Link href={href} className="block h-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2 rounded-2xl">
      {body}
    </Link>
  ) : (
    body
  );
}

const statusStyles: Record<string, string> = {
  open: "border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning)]",
  confirmed: "border-[var(--app-info-border)] bg-[var(--app-info-bg)] text-[var(--app-info)]",
  completed: "border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success)]",
  cancelled: "border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger)]",
  pending: "border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning)]",
  paid: "border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success)]",
  refunded: "border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger)]",
  unfulfilled: "border-[var(--app-border)] bg-[var(--app-muted)] text-[var(--app-muted-foreground)]",
  fulfilled: "border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success)]",
  delivered: "border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success)]",
};

const statusLabels: Record<string, string> = {
  open: "Chờ xử lý",
  confirmed: "Đã xác nhận",
  completed: "Hoàn tất",
  cancelled: "Đã hủy",
  pending: "Chờ thanh toán",
  paid: "Đã thanh toán",
  refunded: "Đã hoàn tiền",
  unfulfilled: "Chưa giao",
  fulfilled: "Đã giao",
  delivered: "Đã nhận",
};

export function StatusPill({
  status,
  label,
}: {
  status: string;
  label?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium",
        statusStyles[status] ?? "border-[var(--app-border)] bg-[var(--app-muted)] text-[var(--app-muted-foreground)]",
      )}
    >
      {label ?? statusLabels[status] ?? status}
    </span>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--app-muted)] text-[var(--app-muted-foreground)]">
        <Icon className="h-6 w-6" />
      </div>
      <p className="mt-3 text-sm font-semibold text-[var(--app-card-foreground)]">{title}</p>
      {description ? (
        <p className="mt-1 max-w-md text-sm text-[var(--app-muted-foreground)]">{description}</p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
