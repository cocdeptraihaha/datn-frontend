const currency = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});

/** "1.234.567 ₫"; missing values render as 0. */
export const formatMoney = (value: number | string | null | undefined) =>
  currency.format(Number(value ?? 0));

/** dd/mm/yyyy, or "—" when there is no value. */
export const formatDate = (value: string | null | undefined) => {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("vi-VN");
};

/** dd/mm/yyyy hh:mm, or "—" when there is no value. */
export const formatDateTime = (value: string | null | undefined) => {
  if (!value) return "—";
  return new Date(value).toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

/**
 * Parse a whole-đồng amount typed by a merchant.
 *
 * Accepts only plain digits ("360000") or correctly grouped thousands
 * ("360.000" / "360,000"), so an ambiguous or negative entry is rejected rather
 * than silently coerced: "-1" is not 1, "360000.50" is not 36000050, and junk
 * is not 0. Returns null when the input is not a safe non-negative integer.
 */
export const parseVndAmount = (raw: string | null | undefined): number | null => {
  if (raw == null) return null;

  const trimmed = raw.trim();
  if (trimmed === "") return null;

  let digits: string;

  if (/^\d+$/.test(trimmed)) {
    digits = trimmed;
  } else if (/^\d{1,3}([.,]\d{3})+$/.test(trimmed)) {
    // Grouped thousands must use one consistent separator.
    const separators = new Set(trimmed.match(/[.,]/g) ?? []);
    if (separators.size > 1) return null;
    digits = trimmed.replace(/[.,]/g, "");
  } else {
    return null;
  }

  const value = Number(digits);
  if (!Number.isSafeInteger(value) || value < 0) return null;

  return value;
};
