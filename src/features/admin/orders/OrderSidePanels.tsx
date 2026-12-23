"use client";

import { CreditCard, MapPin, Phone, User } from "lucide-react";
import {
  PaymentMethodChip,
  PaymentStatusBadge,
} from "@/components/admin/OrderStatusBadges";
import { formatDateTime, formatMoney } from "@/lib/format";

const asRecord = (value: unknown): Record<string, unknown> | null =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

const clean = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

const formatAddress = (
  raw: unknown,
  fallbackName: string,
  fallbackPhone: string,
) => {
  if (typeof raw === "string") {
    return { name: fallbackName, phone: fallbackPhone, line: raw.trim() };
  }
  const address = asRecord(raw);
  if (!address) {
    return { name: fallbackName, phone: fallbackPhone, line: "" };
  }
  const parts: string[] = [];
  for (const candidate of [
    address.address,
    address.address_line1,
    address.street,
    address.ward,
    address.district,
    address.city,
    address.province,
    address.country,
  ]) {
    const text = clean(candidate);
    if (text && !parts.includes(text)) parts.push(text);
  }
  return {
    name: clean(address.name) || fallbackName,
    phone: clean(address.phone) || fallbackPhone,
    line: parts.join(", "),
  };
};

export default function OrderSidePanels({
  order,
}: {
  order: Record<string, unknown>;
}) {
  const customerName = String(order.customer_name ?? "").trim();
  const customerPhone = String(order.customer_phone ?? "").trim();
  const customerEmail = String(order.customer_email ?? "").trim();
  const shipping = formatAddress(
    order.shipping_address,
    customerName,
    customerPhone,
  );
  const notes = String(order.notes ?? "").trim();
  const paymentMethod = String(order.payment_method ?? "cod");
  const financialStatus = String(order.financial_status ?? "pending");
  const cod = asRecord(order.cod);
  const hasCodEvidence = Boolean(cod && (cod.collected_at || cod.remitted_at));

  return (
    <div className="space-y-4">
      <section
        aria-label="Khách hàng"
        className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card)] p-4 text-[var(--app-card-foreground)] shadow-sm sm:p-5"
      >
        <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--app-card-foreground)]">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--app-accent)] text-[var(--app-accent-foreground)]">
            <User className="h-4 w-4" aria-hidden="true" />
          </span>
          Khách hàng
        </h2>
        <div className="mt-3 space-y-1.5 text-xs">
          <p className="break-words text-sm font-semibold text-[var(--app-card-foreground)]">
            {customerName || "—"}
          </p>
          <p className="flex items-center gap-1.5 break-words text-[var(--app-muted-foreground)]">
            <Phone
              className="h-3.5 w-3.5 shrink-0"
              aria-hidden="true"
            />
            {customerPhone || "—"}
          </p>
          {customerEmail ? (
            <p className="break-all text-[var(--app-muted-foreground)]">
              {customerEmail}
            </p>
          ) : null}
        </div>
      </section>

      <section
        aria-label="Địa chỉ giao hàng"
        className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card)] p-4 text-[var(--app-card-foreground)] shadow-sm sm:p-5"
      >
        <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--app-card-foreground)]">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--app-accent)] text-[var(--app-accent-foreground)]">
            <MapPin className="h-4 w-4" aria-hidden="true" />
          </span>
          Địa chỉ giao hàng
        </h2>
        <div className="mt-3 space-y-1.5 text-xs text-[var(--app-muted-foreground)]">
          <p className="break-words text-sm font-semibold text-[var(--app-card-foreground)]">
            {shipping.name || "—"}
          </p>
          {shipping.phone ? (
            <p className="break-words">{shipping.phone}</p>
          ) : null}
          <p className="break-words leading-relaxed">
            {shipping.line || "Chưa có địa chỉ giao hàng."}
          </p>
          {notes ? (
            <p className="break-words border-t border-[var(--app-border)] pt-2 italic">
              Ghi chú: &quot;{notes}&quot;
            </p>
          ) : null}
        </div>
      </section>

      <section
        aria-label="Thanh toán"
        className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card)] p-4 text-[var(--app-card-foreground)] shadow-sm sm:p-5"
      >
        <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--app-card-foreground)]">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--app-accent)] text-[var(--app-accent-foreground)]">
            <CreditCard className="h-4 w-4" aria-hidden="true" />
          </span>
          Thanh toán
        </h2>
        <dl className="mt-3 space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <dt className="text-[var(--app-muted-foreground)]">Phương thức</dt>
            <dd>
              <PaymentMethodChip method={paymentMethod} />
            </dd>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <dt className="text-[var(--app-muted-foreground)]">Trạng thái</dt>
            <dd>
              <PaymentStatusBadge status={financialStatus} />
            </dd>
          </div>
        </dl>

        {hasCodEvidence && cod ? (
          <div
            data-testid="cod-evidence"
            className="mt-3 space-y-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-muted)] p-3 text-xs text-[var(--app-muted-foreground)]"
          >
            <p className="font-semibold text-[var(--app-card-foreground)]">
              Bằng chứng COD
            </p>
            {cod.collected_at ? (
              <p className="break-words">
                Khách đã trả: {formatMoney(cod.collected_dong as number | string | null)}
                {" · "}
                {formatDateTime(cod.collected_at as string)}
                {cod.collection_reference
                  ? ` · ${String(cod.collection_reference)}`
                  : ""}
              </p>
            ) : null}
            {cod.remitted_at ? (
              <p className="break-words">
                Shop đã nhận: {formatMoney(cod.remitted_dong as number | string | null)}
                {" · "}
                {formatDateTime(cod.remitted_at as string)}
                {cod.remittance_reference
                  ? ` · ${String(cod.remittance_reference)}`
                  : ""}
              </p>
            ) : (
              <p className="text-[var(--app-warning)]">
                Đang chờ shop xác nhận đã nhận tiền (remittance).
              </p>
            )}
          </div>
        ) : null}
      </section>
    </div>
  );
}
