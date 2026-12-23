"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  cancelAfterSalesRequest,
  createAfterSalesRequest,
  fetchAfterSalesEligibility,
  fetchAfterSalesList,
  fetchAfterSalesOptions,
  fetchAfterSalesRequest,
  respondAfterSalesConversion,
  updateAfterSalesBankAccount,
  updateAfterSalesReturnShipment,
  uploadAfterSalesEvidence,
  type AfterSalesBankUpdateInput,
  type AfterSalesRequestRow,
  type AfterSalesShipmentUpdateInput,
  type AfterSalesSubmitPayload,
} from "@/lib/afterSalesApi";
import { queryKeys } from "@/lib/query-keys";
import { newCustomerRequestIdempotencyKey } from "@/features/customer-orders/queries";

export const afterSalesKeys = {
  all: ["customer", "after-sales"] as const,
  eligibility: (orderNumber: string) =>
    ["customer", "after-sales", "eligibility", orderNumber] as const,
  options: (orderNumber: string) =>
    ["customer", "after-sales", "options", orderNumber] as const,
  list: (orderNumber: string) =>
    ["customer", "after-sales", "list", orderNumber] as const,
  detail: (id: string | number) =>
    ["customer", "after-sales", "detail", String(id)] as const,
};

const invalidateAfterSales = (queryClient: ReturnType<typeof useQueryClient>) =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.customerOrders }),
    queryClient.invalidateQueries({ queryKey: afterSalesKeys.all }),
    queryClient.invalidateQueries({ queryKey: ["customer", "addresses"] }),
  ]);

export const useAfterSalesEligibilityQuery = (
  orderNumber: string | null,
  enabled = true,
) =>
  useQuery({
    queryKey: afterSalesKeys.eligibility(orderNumber ?? ""),
    queryFn: async ({ signal }) =>
      fetchAfterSalesEligibility(orderNumber ?? "", signal),
    enabled: enabled && orderNumber !== null && orderNumber !== "",
    staleTime: 0,
    retry: false,
    refetchOnWindowFocus: true,
  });

export const useAfterSalesOptionsQuery = (
  orderNumber: string | null,
  enabled = true,
) =>
  useQuery({
    queryKey: afterSalesKeys.options(orderNumber ?? ""),
    queryFn: async ({ signal }) =>
      fetchAfterSalesOptions(orderNumber ?? "", signal),
    enabled: enabled && orderNumber !== null && orderNumber !== "",
    staleTime: 0,
    retry: false,
  });

export const useAfterSalesListQuery = (
  orderNumber: string | null,
  enabled = true,
) =>
  useQuery({
    queryKey: afterSalesKeys.list(orderNumber ?? ""),
    queryFn: async ({ signal }) =>
      fetchAfterSalesList(orderNumber ?? "", signal),
    enabled: enabled && orderNumber !== null && orderNumber !== "",
    staleTime: 0,
    refetchOnWindowFocus: true,
  });

export const useLoadAfterSalesDetail = () => {
  const queryClient = useQueryClient();
  return (id: string | number) =>
    queryClient.fetchQuery({
      queryKey: afterSalesKeys.detail(id),
      queryFn: async ({ signal }) => fetchAfterSalesRequest(id, signal),
      staleTime: 0,
    });
};

export const useCreateAfterSalesRequestMutation = (orderNumber: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      payload,
      idempotencyKey,
      evidenceIds,
    }: {
      payload: AfterSalesSubmitPayload;
      idempotencyKey: string;
      evidenceIds?: Array<number | string>;
    }) =>
      createAfterSalesRequest(
        orderNumber,
        payload,
        idempotencyKey,
        evidenceIds ?? [],
      ),
    onSuccess: () => invalidateAfterSales(queryClient),
  });
};

export const uploadEvidenceFile = (file: File) => uploadAfterSalesEvidence(file);

export const useCancelAfterSalesRequestMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string | number) => cancelAfterSalesRequest(id),
    onSuccess: () => invalidateAfterSales(queryClient),
  });
};

export const useUpdateAfterSalesBankMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      input,
    }: {
      id: string | number;
      input: AfterSalesBankUpdateInput;
    }) => updateAfterSalesBankAccount(id, input),
    onSuccess: () => invalidateAfterSales(queryClient),
  });
};

export const useUpdateAfterSalesShipmentMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      input,
    }: {
      id: string | number;
      input: AfterSalesShipmentUpdateInput;
    }) => updateAfterSalesReturnShipment(id, input),
    onSuccess: () => invalidateAfterSales(queryClient),
  });
};

export const useRespondAfterSalesConversionMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      accept,
    }: {
      id: string | number;
      accept: boolean;
    }) => respondAfterSalesConversion(id, accept),
    onSuccess: () => invalidateAfterSales(queryClient),
  });
};

export const newAfterSalesIdempotencyKey = newCustomerRequestIdempotencyKey;

export type { AfterSalesRequestRow };
