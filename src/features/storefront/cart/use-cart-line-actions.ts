"use client";

import { useRef, useState } from "react";
import {
  useRemoveCartItemMutation,
  useUpdateCartItemMutation,
} from "@/features/cart/queries";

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

  const updateQuantity = async (itemId: number, newQty: number, currentQty?: number) => {
    if (newQty < 1) return;
    if (blocked || (growthBlocked && (currentQty === undefined || newQty > currentQty))) {
      onBlocked();
      return;
    }
    if (pendingIdsRef.current.has(itemId)) {
      return;
    }
    markPending(itemId, true);
    try {
      await updateMutation.mutateAsync({ itemId, quantity: newQty });
    } catch (error: unknown) {
      onError("update", error);
    } finally {
      markPending(itemId, false);
    }
  };

  const removeItem = async (itemId: number) => {
    if (blocked) {
      onBlocked();
      return;
    }
    if (pendingIdsRef.current.has(itemId)) {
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
    updateQuantity,
    removeItem,
  };
}
