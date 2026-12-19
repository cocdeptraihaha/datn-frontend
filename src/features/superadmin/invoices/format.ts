const POSTGRES_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

const amountFormatter = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});

const dateTimeFormatter = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Asia/Ho_Chi_Minh",
});

export function formatDateOnly(value?: string | null): string {
  if (!value) return "—";
  const match = POSTGRES_DATE_PATTERN.exec(value.trim());
  if (!match) return value;
  const [, year, month, day] = match;
  return `${day}/${month}/${year}`;
}

export function formatDateTime(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : dateTimeFormatter.format(date);
}

export function formatBillingPeriod(start?: string | null, end?: string | null): string {
  if (!start && !end) return "—";
  if (start && end) return `${formatDateOnly(start)} – ${formatDateOnly(end)}`;
  if (start) return `Từ ${formatDateOnly(start)}`;
  return `Đến ${formatDateOnly(end)}`;
}

export function formatAmount(value?: string | number | null): string {
  if (value === null || value === undefined || value === "") return "—";
  const amount = Number(value);
  return Number.isFinite(amount) ? amountFormatter.format(amount) : "—";
}
