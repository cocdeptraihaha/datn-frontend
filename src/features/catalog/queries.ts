"use client";

import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import { queryKeys, type ListParams } from "@/lib/query-keys";

export const useTenantInfoQuery = (enabled = true, refreshSalesStatus = false) =>
  useQuery({
    queryKey: queryKeys.tenantInfo(typeof window === "undefined" ? "" : window.location.hostname),
    refetchOnWindowFocus: true,
    queryFn: async () => (await api.get("/tenant-info")).data,
    enabled,
    ...(refreshSalesStatus ? { staleTime: 30_000, refetchOnWindowFocus: true } : {}),
  });

export const useCategoriesQuery = (params?: ListParams, enabled = true) =>
  useQuery({
    queryKey: queryKeys.categories(params),
    queryFn: async () => (await api.get("/categories", { params })).data,
    enabled,
  });

export const useProductsQuery = (params?: ListParams, enabled = true) =>
  useQuery({
    queryKey: queryKeys.products(params),
    queryFn: async () => (await api.get("/products", { params })).data,
    enabled,
  });

export const useProductReviewsQuery = (productId: string | number, enabled = true) =>
  useQuery({
    queryKey: queryKeys.reviews(productId),
    queryFn: async () => (await api.get(`/products/${productId}/reviews`)).data,
    enabled,
  });

export const useProductQuery = (identifier: string | number, enabled = true) =>
  useQuery({
    queryKey: queryKeys.product(identifier),
    queryFn: async () => (await api.get(`/products/${identifier}`)).data,
    enabled,
  });
