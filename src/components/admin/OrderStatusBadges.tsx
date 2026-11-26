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
  blue: "border-blue-200 bg-blue-50 text-blue-700",
  amber: "border-amber-200 bg-amber-50 text-amber-700",
  emerald: "border-emerald-200 bg-emerald-50 text-emerald-700",
  rose: "border-rose-200 bg-rose-50 text-rose-700",
  violet: "border-violet-200 bg-violet-50 text-violet-700",
  slate: "border-slate-200 bg-slate-100 text-slate-600",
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
    <span className="inline-flex items-center rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-slate-600">
      {PAYMENT_METHOD_LABELS[method] ?? method}
    </span>
  );
}
