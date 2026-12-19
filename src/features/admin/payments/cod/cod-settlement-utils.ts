import { formatMoney, parseVndAmount } from "@/lib/format";
import type { FormErrors } from "./types";

export const codInputClass =
  "min-h-10 w-full rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-3 py-2 text-sm text-[var(--app-card-foreground)] focus:border-[var(--app-focus)] focus:outline-none focus:ring-2 focus:ring-[var(--app-focus)] disabled:opacity-60";

export const codPrimaryButtonClass =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[var(--app-primary)] px-4 py-2 text-sm font-semibold text-[var(--app-primary-foreground)] shadow-sm transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-50";

export const parseOrderIds = (raw: string) => {
  const tokens = raw
    .split(/[,\s]+/)
    .map((token) => token.trim())
    .filter(Boolean);
  const ids: number[] = [];
  const invalid: string[] = [];
  for (const token of tokens) {
    if (!/^[1-9]\d*$/.test(token)) {
      invalid.push(token);
      continue;
    }
    const value = Number(token);
    if (!Number.isSafeInteger(value)) {
      invalid.push(token);
      continue;
    }
    if (!ids.includes(value)) ids.push(value);
  }
  return { ids, invalid };
};

export const differenceText = (difference: number) => {
  if (difference === 0) return "Khớp";
  const sign = difference > 0 ? "+" : "−";
  return `${sign}${formatMoney(Math.abs(difference))}`;
};

export const settlementStatusTone = (status: string) =>
  status === "matched"
    ? "border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success)]"
    : "border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning)]";

export const settlementStatusLabel = (status: string) =>
  status === "matched" ? "Khớp" : "Có chênh lệch";

export function validateCodSettlementInput(
  orderIdsText: string,
  receivedInput: string,
  reference: string,
) {
  const errors: FormErrors = {};
  const { ids, invalid } = parseOrderIds(orderIdsText);
  if (invalid.length > 0) {
    errors.order_ids =
      "Mã đơn phải là số nguyên dương, cách nhau bởi dấu phẩy.";
  } else if (ids.length === 0) {
    errors.order_ids = "Vui lòng chọn hoặc nhập ít nhất một đơn COD.";
  }

  const received = parseVndAmount(receivedInput);
  if (received === null) {
    errors.received_amount =
      "Số tiền thực nhận phải là số nguyên VND không âm.";
  }

  if (!reference.trim()) {
    errors.reference = "Vui lòng nhập mã chứng từ đối soát.";
  }

  return { errors, ids, received };
}
