"use client";

import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import { errorMessage } from "./payment-report-utils";
import type { PaymentReport } from "./types";

export function usePaymentReport(
  tenantId: string,
  params: Record<string, string>,
) {
  const [exportError, setExportError] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ["admin", "payment-report", tenantId, params],
    queryFn: async ({ signal }) =>
      unwrapData<PaymentReport | null>(
        (
          await api.get("/admin/payment-report", {
            params,
            signal,
            headers: { "X-Tenant-Id": tenantId },
          })
        ).data,
      ) ?? null,
    retry: false,
  });

  const exportMutation = useMutation({
    mutationFn: async () => {
      const response = await api.get("/admin/payment-report/export", {
        params,
        headers: { "X-Tenant-Id": tenantId },
        responseType: "blob",
      });
      const blob = new Blob([response.data], {
        type: "text/csv;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      try {
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = "payment-report.csv";
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
      } finally {
        URL.revokeObjectURL(url);
      }
    },
    onSuccess: () => setExportError(null),
    onError: (error) =>
      setExportError(
        errorMessage(error, "Không thể xuất CSV báo cáo thanh toán."),
      ),
  });

  const report = query.data ?? null;
  const summary = report?.summary;
  const rows = report?.rows ?? [];

  return { query, exportMutation, exportError, report, summary, rows };
}

export type PaymentReportState = ReturnType<typeof usePaymentReport>;
