import api from "@/lib/api";
import { unwrapData, unwrapEntity } from "@/lib/apiEnvelope";
import type {
  AfterSalesInspectInput,
  AfterSalesReplacementInput,
  AfterSalesReport,
  AfterSalesRequestRow,
  AfterSalesRefundConfirmInput,
  AfterSalesRefundFailureInput,
  AfterSalesRefundReconcileFailedInput,
  AfterSalesRefundReconcileSucceededInput,
} from "./types";

const tenantConfig = (tenantId: string) => {
  if (!tenantId) throw new Error("Missing tenant context");
  return { headers: { "X-Tenant-Id": tenantId } };
};

const enc = (value: string | number) => encodeURIComponent(String(value));

export const afterSalesAdminEndpoints = {
  list: "/admin/after-sales",
  report: "/admin/after-sales/report",
  detail: (id: string | number) => `/admin/after-sales/${enc(id)}`,
  decision: (id: string | number) => `/admin/after-sales/${enc(id)}/decision`,
  markReceived: (id: string | number) =>
    `/admin/after-sales/${enc(id)}/mark-received`,
  inspect: (id: string | number) => `/admin/after-sales/${enc(id)}/inspect`,
  proposeConversion: (id: string | number) =>
    `/admin/after-sales/${enc(id)}/propose-conversion`,
  shipExchange: (id: string | number) =>
    `/admin/after-sales/${enc(id)}/exchange/ship`,
  confirmExchangeDelivered: (id: string | number) =>
    `/admin/after-sales/${enc(id)}/exchange/delivered`,
  adjustRefundAmount: (id: string | number) =>
    `/admin/after-sales/${enc(id)}/refund-amount`,
  startRefund: (id: string | number) =>
    `/admin/after-sales/${enc(id)}/refund/start`,
  confirmRefund: (id: string | number) =>
    `/admin/after-sales/${enc(id)}/refund/confirm`,
  failRefund: (id: string | number) =>
    `/admin/after-sales/${enc(id)}/refund/failure`,
  reconcileRefund: (id: string | number) =>
    `/admin/after-sales/${enc(id)}/refund/reconcile`,
  evidence: "/admin/after-sales/evidence",
  evidenceFile: (id: string | number) =>
    `/admin/after-sales/evidence/${enc(id)}`,
} as const;

export const uploadAfterSalesEvidence = async (
  file: File,
  tenantId: string,
): Promise<number> => {
  const form = new FormData();
  form.append("file", file);
  const response = await api.post(afterSalesAdminEndpoints.evidence, form, {
    headers: {
      "Content-Type": "multipart/form-data",
      ...tenantConfig(tenantId).headers,
    },
  });
  const id = unwrapEntity<{ id?: number }>(response.data)?.id;
  if (typeof id !== "number") {
    throw {
      response: {
        status: 422,
        data: {
          message:
            "Không nhận được mã chứng từ từ máy chủ. Vui lòng thử lại.",
        },
      },
    };
  }
  return id;
};

export const fetchAfterSalesEvidenceBlob = async (
  id: string | number,
  tenantId?: string | null,
): Promise<Blob> => {
  const response = await api.get(afterSalesAdminEndpoints.evidenceFile(id), {
    responseType: "blob",
    headers: tenantId ? { "X-Tenant-Id": tenantId } : undefined,
  });
  return response.data as Blob;
};

export const decideAfterSalesRequest = async (
  id: string | number,
  decision: "accept" | "reject",
  tenantId: string,
  note?: string,
) => {
  const response = await api.post(afterSalesAdminEndpoints.decision(id), {
    decision,
    ...(note !== undefined ? { note } : {}),
  }, tenantConfig(tenantId));
  return unwrapEntity<AfterSalesRequestRow>(response.data);
};

export const markAfterSalesReceived = async (id: string | number, tenantId: string) => {
  const response = await api.post(afterSalesAdminEndpoints.markReceived(id), undefined, tenantConfig(tenantId));
  return unwrapEntity<AfterSalesRequestRow>(response.data);
};

export const inspectAfterSalesRequest = async (
  id: string | number,
  tenantId: string,
  input: AfterSalesInspectInput,
) => {
  const response = await api.post(afterSalesAdminEndpoints.inspect(id), input, tenantConfig(tenantId));
  return unwrapEntity<AfterSalesRequestRow>(response.data);
};

export const proposeAfterSalesConversion = async (
  id: string | number,
  refundAmountDong: number,
  tenantId: string,
  note?: string,
) => {
  const response = await api.post(
    afterSalesAdminEndpoints.proposeConversion(id),
    {
      refund_amount_dong: refundAmountDong,
      ...(note !== undefined ? { note } : {}),
    },
    tenantConfig(tenantId),
  );
  return unwrapEntity<AfterSalesRequestRow>(response.data);
};

export const shipAfterSalesExchange = async (
  id: string | number,
  tenantId: string,
  input: AfterSalesReplacementInput,
) => {
  const response = await api.post(afterSalesAdminEndpoints.shipExchange(id), input, tenantConfig(tenantId));
  return unwrapEntity<AfterSalesRequestRow>(response.data);
};

export const confirmExchangeDelivered = async (id: string | number, tenantId: string) => {
  const response = await api.post(
    afterSalesAdminEndpoints.confirmExchangeDelivered(id), undefined, tenantConfig(tenantId),
  );
  return unwrapEntity<AfterSalesRequestRow>(response.data);
};

export const startAfterSalesRefund = async (id: string | number, tenantId: string) => {
  const response = await api.post(afterSalesAdminEndpoints.startRefund(id), undefined, tenantConfig(tenantId));
  return unwrapEntity<AfterSalesRequestRow>(response.data);
};

export const confirmAfterSalesRefund = async (
  id: string | number,
  tenantId: string,
  input: AfterSalesRefundConfirmInput,
) => {
  const response = await api.post(
    afterSalesAdminEndpoints.confirmRefund(id),
    input, tenantConfig(tenantId),
  );
  return unwrapEntity<AfterSalesRequestRow>(response.data);
};

export const reportAfterSalesRefundFailure = async (
  id: string | number,
  tenantId: string,
  input: AfterSalesRefundFailureInput,
) => {
  const response = await api.post(afterSalesAdminEndpoints.failRefund(id), input, tenantConfig(tenantId));
  return unwrapEntity<AfterSalesRequestRow>(response.data);
};

export const reconcileAfterSalesRefundFailed = async (
  id: string | number,
  tenantId: string,
  input: AfterSalesRefundReconcileFailedInput,
) => {
  const response = await api.post(afterSalesAdminEndpoints.reconcileRefund(id), input, tenantConfig(tenantId));
  return unwrapEntity<AfterSalesRequestRow>(response.data);
};

export const reconcileAfterSalesRefundSucceeded = async (
  id: string | number,
  tenantId: string,
  input: AfterSalesRefundReconcileSucceededInput,
) => {
  const response = await api.post(afterSalesAdminEndpoints.reconcileRefund(id), input, tenantConfig(tenantId));
  return unwrapEntity<AfterSalesRequestRow>(response.data);
};

export const fetchAfterSalesReport = async (
  tenantId: string,
  params: { from?: string; to?: string },
  signal?: AbortSignal,
): Promise<AfterSalesReport | null> =>
  unwrapData<AfterSalesReport | null>(
    (
      await api.get(afterSalesAdminEndpoints.report, {
        params,
        signal,
        headers: { "X-Tenant-Id": tenantId },
      })
    ).data,
  ) ?? null;
