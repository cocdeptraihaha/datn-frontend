/** Display historic order snapshots rather than the current catalog name/options. */
export type OrderItemPreview = {
  product_name?: string | null;
  variant_title?: string | null;
  sku?: string | null;
  options_snapshot?: Record<string, unknown> | null;
  image_url?: string | null;
};

const optionPriority = (key: string) => {
  const normalized = key.normalize("NFD").replace(/\p{Diacritic}/gu, "").trim().toLowerCase();
  if (["size", "sz", "kich thuoc", "kich co", "co"].includes(normalized)) return 0;
  if (["color", "colour", "mau", "mau sac"].includes(normalized)) return 1;
  return 2;
};

export function orderVariantLabel(item: OrderItemPreview | null | undefined): string {
  if (!item) return "";
  const snapshot = item.options_snapshot;
  const values = snapshot && typeof snapshot === "object"
    ? Object.entries(snapshot)
        .sort(([left], [right]) => optionPriority(left) - optionPriority(right))
        .map(([, value]) => typeof value === "string" || typeof value === "number" ? String(value).trim() : "")
        .filter(Boolean)
    : [];
  if (values.length) return values.join(" - ");
  const title = typeof item.variant_title === "string" ? item.variant_title.trim() : "";
  return title && title !== item.sku ? title : "";
}

export function remainingOrderItems(value: unknown, itemsCount: number): number {
  if (typeof value === "number" && Number.isSafeInteger(value) && value >= 0) return value;
  return Math.max(0, itemsCount - 1);
}

export function safeOrderImageUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const url = value.trim();
  if (url.startsWith("/") && !url.startsWith("//") && !url.includes("\\") && !/[\u0000-\u0020]/.test(url)) return url;
  try {
    const parsed = new URL(url);
    return ["https:", "http:"].includes(parsed.protocol) && !parsed.username && !parsed.password ? parsed.href : null;
  } catch {
    return null;
  }
}
