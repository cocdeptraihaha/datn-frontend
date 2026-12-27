"use client";

import { useRef, useState } from "react";
import {
  useRemoveCartItemMutation,
  useUpdateCartItemMutation,
} from "@/features/cart/queries";

import { useQuantityEdits } from "@/features/cart/quantity-edits";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query-keys";
import { cartDecrementQuantity, cartStockLimit } from "./cart-item";
import type { CartItemData } from "./cart-types";

type CartErrorScope = "update" | "remove";

interface UseCartLineActionsOptions {
  blocked: boolean;
  growthBlocked?: boolean;
  onBlocked: () => void;
  onError: (scope: CartErrorScope, error: unknown) => void;
}

export function useCartLineActions({
  blocked,
  growthBlocked = false,
  onBlocked,
  onError,
}: UseCartLineActionsOptions) {
  const edits = useQuantityEdits();
  const client = useQueryClient();
  const updateMutation = useUpdateCartItemMutation();
  const removeMutation = useRemoveCartItemMutation();
  const pendingIdsRef = useRef<Set<number>>(new Set());
  const [pendingIds, setPendingIds] = useState<ReadonlySet<number>>(() => new Set());

  const markPending = (itemId: number, pending: boolean) => {
    if (pending) {
      pendingIdsRef.current.add(itemId);
    } else {
      pendingIdsRef.current.delete(itemId);
    }
    setPendingIds(new Set(pendingIdsRef.current));
  };

  const changeQuantity = (item: CartItemData, step: -1 | 1) => {
    if (blocked || (growthBlocked && step > 0)) return onBlocked();
    if (item.id <= 0 || pendingIdsRef.current.has(item.id)) return;
    const current = edits.get(item.id) ?? item.quantity;
    const stock = cartStockLimit(item.variant?.stock_quantity);
    if (stock === 0 || (step > 0 && (stock === null || current >= stock))) return;
    const next = step > 0 ? current + 1 : cartDecrementQuantity(current, stock);
    if (next < 1) return;
    const cartSession = localStorage.getItem("cart_session_id");
    edits.set(item.id, item.quantity, next, async quantity => {
      await updateMutation.mutateAsync({ itemId: item.id, quantity, ...(cartSession && { cartSession }) });
    }, error => {
      onError("update", error);
      void client.invalidateQueries({ queryKey: queryKeys.cart, exact: true });
    });
  };

  const removeItem = async (itemId: number) => {
    if (blocked) {
      onBlocked();
      return;
    }
    if (edits.get(itemId) !== undefined || pendingIdsRef.current.has(itemId)) {
      return;
    }
    markPending(itemId, true);
    try {
      await removeMutation.mutateAsync(itemId);
    } catch (error: unknown) {
      onError("remove", error);
    } finally {
      markPending(itemId, false);
    }
  };

  return {
    isUpdating: (itemId: number) => pendingIds.has(itemId),
    isSaving: (itemId: number) => edits.get(itemId) !== undefined,
    changeQuantity,
    removeItem,
  };
}
