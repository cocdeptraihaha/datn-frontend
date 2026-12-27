"use client";

import { useCallback } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import { quantityEditsFor, useQuantityEdits } from "./quantity-edits";
import { unwrapData } from "@/lib/apiEnvelope";
import { cartSessionKey, queryKeys } from "@/lib/query-keys";

export interface CartItemLike {
  id: number;
  variant_id: number;
  quantity: number;
  variant: {
    id: number;
    sku: string;
    price: string | number;
    stock_quantity: number;
    options_summary?: Record<string, string> | null;
    product: {
      id: number;
      name: string;
      slug: string;
      thumbnail?: { media?: { url?: string } } | null;
    };
  };
}

type CartData = { data?: { items?: CartItemLike[] } } | undefined;

export interface AddCartItemInput {
  variant_id: number;
  quantity: number;
  variant?: Omit<CartItemLike["variant"], "id"> & { id?: number };
  cartSession?: string;
}

const cartItems = (data: CartData): CartItemLike[] =>
  unwrapData<{ items?: CartItemLike[] }>(data)?.items ?? [];

const withCartItems = (data: CartData, items: CartItemLike[]): CartData => ({
  ...(data ?? {}),
  data: { ...unwrapData<{ items?: CartItemLike[] }>(data), items },
});

type CartRowKey = string;

const itemRowKey = (itemId: number): CartRowKey => `item:${itemId}`;
const variantRowKey = (variantId: number): CartRowKey => `variant:${variantId}`;
const rowKeyForItem = (item: CartItemLike): CartRowKey =>
  item.id > 0 ? itemRowKey(item.id) : variantRowKey(item.variant_id);

interface CartRowState {
  pending: number;
  baseItem: CartItemLike | null;
  baseIndex: number;
  ambiguous: boolean;
}

interface CartMutationState {
  epoch: number;
  nextVersion: number;
  outstanding: number;
  initialHadCart: boolean | undefined;
  rows: Map<CartRowKey, CartRowState>;
  versions: Map<CartRowKey, number>;
}

const cartStates = new WeakMap<QueryClient, CartMutationState>();

const getCartMutationState = (queryClient: QueryClient): CartMutationState => {
  const existing = cartStates.get(queryClient);
  if (existing) {
    return existing;
  }

  const state: CartMutationState = {
    epoch: 0,
    nextVersion: 0,
    outstanding: 0,
    initialHadCart: undefined,
    rows: new Map(),
    versions: new Map(),
  };
  cartStates.set(queryClient, state);
  return state;
};

export const resetCartCache = (queryClient: QueryClient) => {
  const state = getCartMutationState(queryClient);
  quantityEditsFor(queryClient).reset();
  state.epoch += 1;
  state.outstanding = 0;
  state.initialHadCart = undefined;
  state.rows.clear();
  state.versions.clear();
  void queryClient.cancelQueries({ queryKey: queryKeys.cart });
  queryClient.removeQueries({ queryKey: queryKeys.cart });
};

type CartMutationContext =
  | { epoch: number; skipped: true }
  | { epoch: number; skipped: false; cartSession: string }
  | { epoch: number; skipped: false; key: CartRowKey; version: number };

type CartSettleOutcome =
  | { status: "success"; data: CartData; variantId?: number }
  | { status: "error" };

const beginRowMutation = (
  queryClient: QueryClient,
  state: CartMutationState,
  key: CartRowKey,
  currentItem: CartItemLike | null,
  currentIndex: number,
): number => {
  if (state.outstanding === 0) {
    state.initialHadCart = queryClient.getQueryData<CartData>(queryKeys.cart) !== undefined;
  }
  state.outstanding += 1;

  const existing = state.rows.get(key);
  const version = ++state.nextVersion;
  state.versions.set(key, version);

  if (existing) {
    existing.pending += 1;
  } else {
    state.rows.set(key, {
      pending: 1,
      baseItem: currentItem,
      baseIndex: currentIndex,
      ambiguous: false,
    });
  }

  return version;
};

const preserveRow = (
  item: CartItemLike,
  state: CartMutationState,
  incomingVersion: number,
  settlingKey: CartRowKey,
): boolean => {
  const key = rowKeyForItem(item);
  if (key === settlingKey) {
    return false;
  }
  return state.rows.has(key) || (state.versions.get(key) ?? 0) > incomingVersion;
};

const mergeServerCart = (
  current: CartData,
  incoming: CartData,
  state: CartMutationState,
  incomingVersion: number,
  settlingKey: CartRowKey,
): CartData => {
  const currentItems = cartItems(current);
  const serverItems = cartItems(incoming);
  const usedCurrent = new Set<number>();
  const result: CartItemLike[] = [];

  serverItems.forEach((serverItem) => {
    const index = currentItems.findIndex(
      (item, position) =>
        !usedCurrent.has(position) &&
        ((serverItem.id > 0 && item.id === serverItem.id) ||
          (item.id < 0 && item.variant_id === serverItem.variant_id)),
    );

    if (index >= 0) {
      usedCurrent.add(index);
      const currentItem = currentItems[index];
      result.push(
        preserveRow(currentItem, state, incomingVersion, settlingKey)
          ? currentItem
          : serverItem,
      );
      return;
    }

    const serverKey = itemRowKey(serverItem.id);
    if (state.rows.has(serverKey) || (state.versions.get(serverKey) ?? 0) > incomingVersion) {
      return;
    }

    result.push(serverItem);
  });

  currentItems.forEach((item, index) => {
    if (usedCurrent.has(index)) {
      return;
    }
    if (preserveRow(item, state, incomingVersion, settlingKey)) {
      result.push(item);
    }
  });

  return withCartItems(incoming, result);
};

const rollbackRow = (
  queryClient: QueryClient,
  state: CartMutationState,
  key: CartRowKey,
  row: CartRowState,
) => {
  const current = queryClient.getQueryData<CartData>(queryKeys.cart);
  const items = cartItems(current);
  const index = items.findIndex((item) => rowKeyForItem(item) === key);
  const next = [...items];

  if (row.baseItem) {
    if (index >= 0) {
      next[index] = row.baseItem;
    } else {
      next.splice(Math.min(Math.max(row.baseIndex, 0), next.length), 0, row.baseItem);
    }
  } else if (index >= 0) {
    next.splice(index, 1);
  }

  if (next.length === 0 && state.initialHadCart === false) {
    queryClient.removeQueries({ queryKey: queryKeys.cart, exact: true });
    return;
  }

  queryClient.setQueryData<CartData>(queryKeys.cart, withCartItems(current, next));
};

const applyRowSuccess = (
  queryClient: QueryClient,
  state: CartMutationState,
  context: Extract<CartMutationContext, { key: CartRowKey }>,
  outcome: Extract<CartSettleOutcome, { status: "success" }>,
) => {
  const current = queryClient.getQueryData<CartData>(queryKeys.cart);
  const merged = mergeServerCart(
    current,
    outcome.data,
    state,
    context.version,
    context.key,
  );
  queryClient.setQueryData(queryKeys.cart, merged);

  if (outcome.variantId !== undefined) {
    const resolved = cartItems(merged).find(
      (item) => item.variant_id === outcome.variantId && item.id > 0,
    );
    if (resolved) {
      state.versions.set(itemRowKey(resolved.id), context.version);
    }
  }
};

const settleRowMutation = (
  queryClient: QueryClient,
  context: CartMutationContext | undefined,
  outcome: CartSettleOutcome,
) => {
  const state = getCartMutationState(queryClient);
  if (
    !context ||
    context.epoch !== state.epoch ||
    context.skipped ||
    !("key" in context)
  ) {
    return;
  }

  const key = context.key;
  const row = state.rows.get(key);
  const isLatest = state.versions.get(key) === context.version;

  if (row) {
    if (outcome.status === "success") {
      if (isLatest) {
        applyRowSuccess(queryClient, state, context, outcome);
      } else {
        row.ambiguous = true;
      }
    } else if (isLatest) {
      rollbackRow(queryClient, state, key, row);
    }

    row.pending -= 1;
    if (row.pending <= 0) {
      if (row.ambiguous) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.cart });
      }
      state.rows.delete(key);
    }
  }

  state.outstanding -= 1;
  if (state.outstanding <= 0) {
    state.outstanding = 0;
    state.initialHadCart = undefined;
    state.rows.clear();
    state.versions.clear();
  }
};

export const optimisticCartItemId = () => -Date.now();

export const useCartQuery = (enabled = true, cartSession?: string) => {
  const edits = useQuantityEdits();
  const result = useQuery({
    queryKey: cartSession ? cartSessionKey(cartSession) : queryKeys.cart,
    queryFn: async () =>
      (
        await api.get(
          "/cart",
          cartSession ? { headers: { "X-Cart-Session": cartSession } } : undefined,
        )
      ).data,
    enabled,
    ...(cartSession ? { staleTime: Number.POSITIVE_INFINITY } : {}),
  });

  const syncingQuantity = !cartSession && edits.pending;
  const data = syncingQuantity && result.data
    ? withCartItems(result.data, cartItems(result.data).map(item => ({
        ...item, quantity: edits.get(item.id) ?? item.quantity,
      })))
    : result.data;
  return { ...result, data, syncingQuantity };
};

export const useAddCartItemMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ variant_id, quantity, cartSession }: AddCartItemInput) =>
      (
        await api.post(
          "/cart/items",
          { variant_id, quantity },
          cartSession ? { headers: { "X-Cart-Session": cartSession } } : undefined,
        )
      ).data,
    onMutate: async ({
      variant_id,
      quantity,
      variant,
      cartSession,
    }): Promise<CartMutationContext> => {
      const state = getCartMutationState(queryClient);
      const epoch = state.epoch;

      if (cartSession) {
        return { epoch, skipped: false, cartSession };
      }

      await queryClient.cancelQueries({ queryKey: queryKeys.cart });
      if (state.epoch !== epoch) {
        return { epoch, skipped: true };
      }

      const items = cartItems(queryClient.getQueryData<CartData>(queryKeys.cart));
      const currentIndex = items.findIndex((item) => item.variant_id === variant_id);
      const currentItem = currentIndex >= 0 ? items[currentIndex] : null;
      const key = currentItem ? rowKeyForItem(currentItem) : variantRowKey(variant_id);
      const version = beginRowMutation(
        queryClient,
        state,
        key,
        currentItem,
        currentIndex,
      );

      if (variant) {
        queryClient.setQueryData<CartData>(queryKeys.cart, (old) => {
          const currentItems = cartItems(old);
          const existing = currentItems.find((item) => item.variant_id === variant_id);
          if (existing) {
            return withCartItems(
              old,
              currentItems.map((item) =>
                item.variant_id === variant_id
                  ? { ...item, quantity: item.quantity + quantity }
                  : item,
              ),
            );
          }
          return withCartItems(old, [
            ...currentItems,
            {
              id: optimisticCartItemId(),
              variant_id,
              quantity,
              variant: { ...variant, id: variant_id },
            },
          ]);
        });
      }

      return { epoch, skipped: false, key, version };
    },
    onError: (_error, _variables, context) => {
      if (context && "cartSession" in context) {
        const state = getCartMutationState(queryClient);
        if (context.epoch === state.epoch && !context.skipped) {
          queryClient.setQueryData(cartSessionKey(context.cartSession), {
            meta: { session_id: context.cartSession },
            data: { items: [] },
          });
        }
        return;
      }
      settleRowMutation(queryClient, context, { status: "error" });
    },
    onSuccess: (data, variables, context) => {
      if (context && "cartSession" in context) {
        const state = getCartMutationState(queryClient);
        if (context.epoch === state.epoch && !context.skipped) {
          queryClient.setQueryData(cartSessionKey(context.cartSession), data);
        }
        return;
      }
      settleRowMutation(queryClient, context, {
        status: "success",
        data,
        variantId: variables.variant_id,
      });
    },
  });
};

export type BuyNowItemInput = Omit<AddCartItemInput, "cartSession">;

export const newBuyNowSession = () =>
  `buynow_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;

export const useBuyNowCheckout = () => {
  const queryClient = useQueryClient();
  const { mutate } = useAddCartItemMutation();

  return useCallback(
    (
      { variant_id, quantity, variant }: BuyNowItemInput,
      { onError }: { onError?: (error: Error) => void } = {},
    ) => {
      const cartSession = newBuyNowSession();

      queryClient.setQueryData(cartSessionKey(cartSession), {
        meta: { session_id: cartSession },
        data: {
          items: [
            {
              id: optimisticCartItemId(),
              variant_id,
              quantity,
              variant: { ...variant, id: variant_id },
            },
          ],
        },
      });

      mutate({ variant_id, quantity, variant, cartSession }, { onError });

      return cartSession;
    },
    [queryClient, mutate],
  );
};

export const useUpdateCartItemMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { itemId: number; quantity: number; cartSession?: string }) =>
      (await (payload.cartSession
        ? api.put(`/cart/items/${payload.itemId}`, { quantity: payload.quantity }, { headers: { "X-Cart-Session": payload.cartSession } })
        : api.put(`/cart/items/${payload.itemId}`, { quantity: payload.quantity }))).data,
    onMutate: async ({ itemId, quantity }): Promise<CartMutationContext> => {
      const state = getCartMutationState(queryClient);
      const epoch = state.epoch;

      await queryClient.cancelQueries({ queryKey: queryKeys.cart });
      if (state.epoch !== epoch) {
        return { epoch, skipped: true };
      }

      const items = cartItems(queryClient.getQueryData<CartData>(queryKeys.cart));
      const key = itemRowKey(itemId);
      const currentIndex = items.findIndex((item) => item.id === itemId);
      const currentItem = currentIndex >= 0 ? items[currentIndex] : null;
      const version = beginRowMutation(
        queryClient,
        state,
        key,
        currentItem,
        currentIndex,
      );

      queryClient.setQueryData<CartData>(queryKeys.cart, (old) =>
        withCartItems(
          old,
          cartItems(old).map((item) =>
            item.id === itemId ? { ...item, quantity } : item,
          ),
        ),
      );

      return { epoch, skipped: false, key, version };
    },
    onError: (_error, _variables, context) => {
      settleRowMutation(queryClient, context, { status: "error" });
    },
    onSuccess: (data, _variables, context) => {
      settleRowMutation(queryClient, context, { status: "success", data });
    },
  });
};

export const useRemoveCartItemMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (itemId: number) => (await api.delete(`/cart/items/${itemId}`)).data,
    onMutate: async (itemId): Promise<CartMutationContext> => {
      const state = getCartMutationState(queryClient);
      const epoch = state.epoch;

      await queryClient.cancelQueries({ queryKey: queryKeys.cart });
      if (state.epoch !== epoch) {
        return { epoch, skipped: true };
      }

      const items = cartItems(queryClient.getQueryData<CartData>(queryKeys.cart));
      const key = itemRowKey(itemId);
      const currentIndex = items.findIndex((item) => item.id === itemId);
      const currentItem = currentIndex >= 0 ? items[currentIndex] : null;
      const version = beginRowMutation(
        queryClient,
        state,
        key,
        currentItem,
        currentIndex,
      );

      queryClient.setQueryData<CartData>(queryKeys.cart, (old) =>
        withCartItems(
          old,
          cartItems(old).filter((item) => item.id !== itemId),
        ),
      );

      return { epoch, skipped: false, key, version };
    },
    onError: (_error, _variables, context) => {
      settleRowMutation(queryClient, context, { status: "error" });
    },
    onSuccess: (data, _variables, context) => {
      settleRowMutation(queryClient, context, { status: "success", data });
    },
  });
};
