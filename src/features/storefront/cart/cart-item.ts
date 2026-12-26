export function formatCartVariantOptions(
  options: Record<string, string> | null | undefined,
): string {
  if (!options) return "";
  return Object.entries(options)
    .map(([key, value]) => `${key}: ${value}`)
    .join(" / ");
}

export function readCartErrorMessage(error: unknown): string | undefined {
  return (error as { response?: { data?: { message?: string } } } | null | undefined)
    ?.response?.data?.message;
}

export function cartStockLimit(stock: unknown): number | null {
  return typeof stock === "number" && Number.isFinite(stock)
    ? Math.max(0, Math.floor(stock))
    : null;
}

export function cartDecrementQuantity(quantity: number, stock: unknown): number {
  const limit = cartStockLimit(stock);
  return limit !== null && limit > 0 ? Math.min(quantity - 1, limit) : quantity - 1;
}
