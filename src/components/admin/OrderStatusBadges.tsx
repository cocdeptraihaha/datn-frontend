import {
  FINANCIAL_STATUS,
  FULFILLMENT_STATUS,
  ORDER_STATUS,
  PAYMENT_METHOD_LABELS,
  statusMeta,
  type StatusMeta,
  type StatusTone,
} from "@/lib/orderStatus";

const TONES: Record<StatusTone, string> = {
  blue: "border-[var(--app-info-border)] bg-[var(--app-info-bg)] text-[var(--app-info)]",
  amber: "border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning)]",
  emerald: "border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success)]",
  rose: "border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger)]",
  violet: "border-[var(--app-info-border)] bg-[var(--app-info-bg)] text-[var(--app-info)]",
  slate: "border-[var(--app-border)] bg-[var(--app-muted)] text-[var(--app-muted-foreground)]",
};

export function StatusBadge({ meta }: { meta: StatusMeta }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${TONES[meta.tone]}`}
    >
      {meta.label}
    </span>
  );
}

export function OrderStatusBadge({ status }: { status: string }) {
  return <StatusBadge meta={statusMeta(ORDER_STATUS, status)} />;
}

export function PaymentStatusBadge({ status }: { status: string }) {
  return <StatusBadge meta={statusMeta(FINANCIAL_STATUS, status)} />;
}

export function FulfillmentStatusBadge({ status }: { status: string }) {
  return <StatusBadge meta={statusMeta(FULFILLMENT_STATUS, status)} />;
}

export function PaymentMethodChip({ method }: { method: string }) {
  return (
    <span className="inline-flex items-center rounded bg-[var(--app-muted)] px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[var(--app-muted-foreground)]">
      {PAYMENT_METHOD_LABELS[method] ?? method}
    </span>
  );
}
