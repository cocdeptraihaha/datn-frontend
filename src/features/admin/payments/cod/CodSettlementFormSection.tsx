"use client";

import OrderNumberLink from "@/components/admin/OrderNumberLink";
import { Loader2, Wallet } from "lucide-react";
import { SectionCard } from "@/components/admin/AdminUI";
import { formatMoney } from "@/lib/format";
import {
  codInputClass,
  codPrimaryButtonClass,
  differenceText,
  settlementStatusLabel,
  settlementStatusTone,
} from "./cod-settlement-utils";
import type { CodSettlementFormState } from "./useCodSettlementForm";
import type { EligibleCodOrder } from "./types";

type CodSettlementFormSectionProps = {
  eligible: EligibleCodOrder[];
  eligibleLoading: boolean;
  eligibleError: string | null;
  form: CodSettlementFormState;
};

export default function CodSettlementFormSection({
  eligible,
  eligibleLoading,
  eligibleError,
  form,
}: CodSettlementFormSectionProps) {
  const {
    orderIdsText,
    setOrderIdsText,
    receivedInput,
    setReceivedInput,
    reference,
    setReference,
    note,
    setNote,
    errors,
    submitting,
    result,
    parsedOrderIds,
    knownExpected,
    previewDifference,
    toggleOrder,
    submit,
  } = form;

  return (
    <SectionCard
      title="Tạo đợt đối soát COD"
      description="Chọn các đơn đã thu tiền từ khách, nhập số tiền thực nhận và mã chứng từ ngân hàng."
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--app-muted-foreground)]">
            Đơn COD chờ shop nhận tiền
          </p>
          {eligibleLoading ? (
            <p
              role="status"
              className="text-sm text-[var(--app-muted-foreground)]"
            >
              Đang tải đơn COD đang chờ…
            </p>
          ) : eligibleError ? (
            <p role="alert" className="text-xs text-[var(--app-danger)]">
              {eligibleError}
            </p>
          ) : eligible.length === 0 ? (
            <p className="text-xs text-[var(--app-muted-foreground)]">
              Không có đơn COD nào đang chờ shop nhận tiền.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {eligible.map((order) => {
                const checked = parsedOrderIds.ids.includes(order.id);
                return (
                  <div
                    key={order.id}
                    className={`flex min-h-11 items-start gap-2 rounded-lg border px-3 py-2 text-xs transition-colors ${
                      checked
                        ? "border-[var(--app-focus)] bg-[var(--app-accent)] text-[var(--app-accent-foreground)]"
                        : "border-[var(--app-border)] bg-[var(--app-card)] text-[var(--app-card-foreground)]"
                    }`}
                  >
                    <input
                      type="checkbox"
                      id={`cod-eligible-${order.id}`}
                      aria-label={`Chọn đơn ${order.order_number}`}
                      checked={checked}
                      onChange={() => toggleOrder(order.id)}
                      disabled={submitting}
                      className="mt-0.5 h-4 w-4 accent-[var(--app-primary)]"
                    />
                    <span className="min-w-0">
                      <span className="block font-semibold">
                        <OrderNumberLink orderId={order.id} orderNumber={order.order_number} disabled={submitting} />
                      </span>
                      <label htmlFor={`cod-eligible-${order.id}`} className="block cursor-pointer">
                      {order.customer_name ? (
                        <span className="block text-[var(--app-muted-foreground)]">
                          {order.customer_name}
                        </span>
                      ) : null}
                      <span className="block tabular-nums">
                        Đã thu: {formatMoney(order.expected_dong)}
                      </span>
                      </label>
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div>
          <label
            htmlFor="cod-order-ids"
            className="mb-1 block text-xs font-bold uppercase text-[var(--app-muted-foreground)]"
          >
            Mã đơn COD (cách nhau dấu phẩy)
          </label>
          <input
            id="cod-order-ids"
            type="text"
            value={orderIdsText}
            onChange={(event) => setOrderIdsText(event.target.value)}
            placeholder="Ví dụ: 12, 15"
            disabled={submitting}
            aria-invalid={errors.order_ids ? true : undefined}
            className={codInputClass}
          />
          {errors.order_ids ? (
            <p role="alert" className="mt-1 text-xs text-[var(--app-danger)]">
              {errors.order_ids}
            </p>
          ) : null}
          <p className="mt-1 text-[11px] text-[var(--app-muted-foreground)]">
            Đã chọn {parsedOrderIds.ids.length} đơn
            {knownExpected !== null
              ? ` · Tổng dự kiến ${formatMoney(knownExpected)}`
              : ""}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="cod-received-amount"
              className="mb-1 block text-xs font-bold uppercase text-[var(--app-muted-foreground)]"
            >
              Số tiền thực nhận (VND)
            </label>
            <input
              id="cod-received-amount"
              type="text"
              inputMode="numeric"
              value={receivedInput}
              onChange={(event) => setReceivedInput(event.target.value)}
              disabled={submitting}
              aria-invalid={errors.received_amount ? true : undefined}
              className={codInputClass}
            />
            {errors.received_amount ? (
              <p role="alert" className="mt-1 text-xs text-[var(--app-danger)]">
                {errors.received_amount}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="cod-reference"
              className="mb-1 block text-xs font-bold uppercase text-[var(--app-muted-foreground)]"
            >
              Mã chứng từ
            </label>
            <input
              id="cod-reference"
              type="text"
              value={reference}
              onChange={(event) => setReference(event.target.value)}
              maxLength={120}
              disabled={submitting}
              aria-invalid={errors.reference ? true : undefined}
              className={codInputClass}
            />
            {errors.reference ? (
              <p role="alert" className="mt-1 text-xs text-[var(--app-danger)]">
                {errors.reference}
              </p>
            ) : null}
          </div>
        </div>

        <div>
          <label
            htmlFor="cod-note"
            className="mb-1 block text-xs font-bold uppercase text-[var(--app-muted-foreground)]"
          >
            Ghi chú (tùy chọn)
          </label>
          <textarea
            id="cod-note"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={2}
            maxLength={500}
            disabled={submitting}
            aria-invalid={errors.note ? true : undefined}
            className={codInputClass}
          />
          {errors.note ? (
            <p role="alert" className="mt-1 text-xs text-[var(--app-danger)]">
              {errors.note}
            </p>
          ) : null}
        </div>

        {previewDifference !== null ? (
          <p
            className={`text-xs font-semibold ${
              previewDifference === 0
                ? "text-[var(--app-success)]"
                : "text-[var(--app-warning)]"
            }`}
          >
            Chênh lệch tạm tính: {differenceText(previewDifference)}
          </p>
        ) : null}

        {errors.form ? (
          <p role="alert" className="text-xs text-[var(--app-danger)]">
            {errors.form}
          </p>
        ) : null}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-[var(--app-muted-foreground)]">
            Chênh lệch khác 0 chỉ ghi nhận ngoại lệ, không đánh dấu đã nhận tiền.
          </p>
          <button
            type="submit"
            disabled={submitting}
            className={codPrimaryButtonClass}
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Wallet className="h-4 w-4" />
            )}
            {submitting ? "Đang ghi nhận…" : "Ghi nhận đợt đối soát"}
          </button>
        </div>
      </form>

      {result ? (
        <div
          role="status"
          data-testid="cod-settlement-result"
          className="mt-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-muted)] p-4 text-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-[var(--app-card-foreground)]">
              Kết quả đợt #{result.id}
            </span>
            <span
              className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${settlementStatusTone(result.status)}`}
            >
              {settlementStatusLabel(result.status)}
            </span>
          </div>
          <div className="mt-2 grid grid-cols-1 gap-1 text-xs sm:grid-cols-3">
            <span>Dự kiến: {formatMoney(result.expected_dong)}</span>
            <span>Thực nhận: {formatMoney(result.received_dong)}</span>
            <span
              className={`font-semibold ${
                result.difference_dong === 0
                  ? "text-[var(--app-success)]"
                  : "text-[var(--app-warning)]"
              }`}
            >
              Chênh lệch: {differenceText(result.difference_dong)}
            </span>
          </div>
        </div>
      ) : null}
    </SectionCard>
  );
}
