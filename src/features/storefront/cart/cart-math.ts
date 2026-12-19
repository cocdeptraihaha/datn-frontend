export const formatCartPrice = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
}).format;

export interface PricedCartLine {
  quantity: number;
  variant: { price?: string | number | null } | null | undefined;
}

export function cartSubtotal(items: PricedCartLine[]): number {
  return items.reduce(
    (total, item) => total + Number(item.variant?.price || 0) * item.quantity,
    0,
  );
}

export function cartItemCount(items: Array<Pick<PricedCartLine, "quantity">>): number {
  return items.reduce((total, item) => total + item.quantity, 0);
}
