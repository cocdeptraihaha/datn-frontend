"use client";

import { useEffect, useState } from "react";
import api from "@/lib/api";
import { unwrapData, unwrapList } from "@/lib/apiEnvelope";
import type { EligibleCodOrder } from "./types";

export function useEligibleCodOrders(tenantId: string) {
  const [eligible, setEligible] = useState<EligibleCodOrder[]>([]);
  const [eligibleLoading, setEligibleLoading] = useState(true);
  const [eligibleError, setEligibleError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const headers = { "X-Tenant-Id": tenantId };

    const loadEligible = async () => {
      setEligibleLoading(true);
      setEligibleError(null);
      try {
        const response = await api.get("/admin/orders", {
          params: { page: 1, per_page: 50, financial_status: "pending" },
          headers,
        });
        const orders = unwrapList<Record<string, unknown>>(response.data).filter(
          (order) =>
            order.payment_method === "cod" &&
            typeof order.id === "number" &&
            Number(order.id) > 0,
        );
        const candidates = orders.slice(0, 20);
        const details = await Promise.allSettled(
          candidates.map(async (order) => {
            const detailResponse = await api.get(`/admin/orders/${order.id}`, {
              headers,
            });
            return unwrapData<Record<string, unknown>>(detailResponse.data);
          }),
        );

        const nextEligible: EligibleCodOrder[] = [];
        details.forEach((entry, index) => {
          if (entry.status !== "fulfilled") return;
          const detail = entry.value;
          const cod = (detail.cod ?? null) as {
            pending_remittance?: boolean;
            collected_at?: string | null;
            remitted_at?: string | null;
            collected_dong?: number | null;
          } | null;
          const pending = Boolean(
            cod &&
              (cod.pending_remittance ||
                (cod.collected_at && !cod.remitted_at)),
          );
          if (!pending) return;
          const fallback = candidates[index];
          const id = Number(detail.id ?? fallback.id);
          if (!Number.isSafeInteger(id) || id <= 0) return;
          nextEligible.push({
            id,
            order_number: String(
              detail.order_number ?? fallback.order_number ?? `#${id}`,
            ),
            customer_name:
              typeof detail.customer_name === "string"
                ? detail.customer_name
                : undefined,
            expected_dong: Number(
              cod?.collected_dong ?? detail.grand_total ?? 0,
            ),
          });
        });

        if (!cancelled) setEligible(nextEligible);
      } catch (loadError: unknown) {
        console.error("[admin-cod-settlements] eligible orders error", loadError);
        if (!cancelled) {
          setEligible([]);
          setEligibleError(
            "Không tải được danh sách đơn COD đang chờ. Bạn vẫn có thể nhập mã đơn thủ công.",
          );
        }
      } finally {
        if (!cancelled) setEligibleLoading(false);
      }
    };

    void loadEligible();
    return () => {
      cancelled = true;
    };
  }, [tenantId]);

  return { eligible, eligibleLoading, eligibleError };
}
