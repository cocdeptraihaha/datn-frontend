import customerApi from "@/lib/customerApi";
import { unwrapData, unwrapList } from "@/lib/apiEnvelope";
import { parseCustomerAddressesResponse } from "@/lib/customer-addresses";

export type AfterSalesType = "exchange" | "return_refund" | "refund_only";

export type AfterSalesReasonOption = {
  code: string;
  label: string;
};

export type AfterSalesBankOption = {
  code: string;
  name: string;
};

export type AfterSalesExchangeAttribute = {
  name: string;
  value: string;
};

export type AfterSalesExchangeOption = {
  variant_id: number | string;
  label?: string | null;
  sku?: string | null;
  attributes?: AfterSalesExchangeAttribute[] | Record<string, string> | null;
  available_quantity?: number | null;
  price_dong?: number | string | null;
  available?: boolean;
  is_current?: boolean;
};

export type AfterSalesOrderItemOption = {
  order_item_id: number | string;
  variant_id?: number | string | null;
  product_id?: number | string | null;
  product_name: string;
  variant_title?: string | null;
  sku?: string | null;
  purchased_quantity: number;
  available_quantity: number;
  line_paid_dong: number;
  line_refund_cap_dong?: number;
  paid_total_dong?: number | string | null;
  unit_price_dong?: number | string | null;
  exchange_options?: AfterSalesExchangeOption[] | null;
};

export type AfterSalesAddressOption = {
  id: number | string;
  name?: string | null;
  phone?: string | null;
  street?: string | null;
  ward?: string | null;
  city?: string | null;
  province_code?: number | null;
  ward_code?: number | null;
  label?: string | null;
  is_default?: boolean | null;
};

export type AfterSalesOptions = {
  can_request: boolean;
  mode?: string | null;
  eligible_types: AfterSalesType[];
  reason_codes?: Record<string, string[]> | null;
  message?: string | null;
  blockers?: string[] | null;
  deadline_at?: string | null;
  refundable_dong: number | string;
  returnable_items: AfterSalesOrderItemOption[];
  addresses?: AfterSalesAddressOption[] | null;
  banks?: AfterSalesBankOption[] | null;
};

export type AfterSalesPayloadItem = {
  order_item_id: number | string;
  quantity: number;
  replacement_variant_id?: number | string;
};

export type AfterSalesShippingAddress = {
  street: string;
  city: string;
  ward?: string;
  province_code?: number | null;
  ward_code?: number | null;
  name?: string;
  phone?: string;
};

export type AfterSalesSubmitPayload = {
  type: AfterSalesType;
  reason_code: string;
  reason_note?: string;
  items: AfterSalesPayloadItem[];
  amount_mode?: "computed" | "custom";
  custom_amount_dong?: number;
  shipping_address?: AfterSalesShippingAddress;
  bank_name?: string;
  bank_account_number?: string;
  bank_account_holder?: string;
  confirmed_responsibility: true;
};

export type AfterSalesEvidenceUpload = {
  id: number | string;
  kind?: "image" | "video" | "refund_receipt" | string;
  mime_type?: string | null;
  size_bytes?: number | null;
  original_name?: string | null;
  created_at?: string | null;
};

export type AfterSalesRequestItemView = {
  id?: number | string | null;
  order_item_id: number | string;
  variant_id?: number | string | null;
  product_name?: string | null;
  variant_title?: string | null;
  sku?: string | null;
  quantity: number;
  line_paid_dong?: number | string | null;
  replacement_variant_id?: number | string | null;
  replacement?: {
    id?: number | string | null;
    sku?: string | null;
    title?: string | null;
    price_dong?: number | string | null;
    options_summary?: Record<string, string> | null;
  } | null;
  received_quantity?: number | null;
  restock?: boolean | null;
  restocked_quantity?: number | null;
};

export type AfterSalesHistoryEntry = {
  id?: number | string | null;
  event_type?: string | null;
  actor_type?: string | null;
  actor_id?: number | string | null;
  from_status?: string | null;
  to_status?: string | null;
  note?: string | null;
  meta?: Record<string, unknown> | null;
  created_at?: string | null;
};

export type AfterSalesEvidenceView = {
  id: number | string;
  kind: "image" | "video" | "refund_receipt" | string;
  mime_type?: string | null;
  size_bytes?: number | null;
  original_name?: string | null;
  url?: string | null;
  created_at?: string | null;
};

export type AfterSalesBankAccountView = {
  bank_name?: string | null;
  account_number?: string | null;
  account_holder?: string | null;
  masked_account_number?: string | null;
};

export type AfterSalesReturnAddress = {
  name?: string | null;
  address?: string | null;
  store_name?: string | null;
};

export type AfterSalesConversionView = {
  status: "pending" | "accepted" | "rejected" | string;
  proposed_amount_dong?: number | string | null;
  note?: string | null;
  proposed_at?: string | null;
  responded_at?: string | null;
};

export type AfterSalesRefundView = {
  id?: number | string | null;
  status?: string | null;
  amount_dong?: number | string | null;
  is_sandbox?: boolean | null;
  reference?: string | null;
  proof_note?: string | null;
  confirmed_at?: string | null;
};

export type AfterSalesRequestRow = {
  id: number | string;
  request_number?: string | null;
  code?: string | null;
  order_id?: number | string | null;
  order_number?: string | null;
  customer_name?: string | null;
  customer_email?: string | null;
  customer_phone?: string | null;
  type: AfterSalesType | string;
  status: string;
  reason_code?: string | null;
  reason_note?: string | null;
  amount_mode?: "computed" | "custom" | string | null;
  requested_amount_dong?: number | string | null;
  approved_amount_dong?: number | string | null;
  selected_paid_total_dong?: number | string | null;
  bank_account?: AfterSalesBankAccountView | null;
  items?: AfterSalesRequestItemView[] | null;
  evidence?: AfterSalesEvidenceView[] | null;
  shipping_address?: Record<string, unknown> | null;
  return_address?: AfterSalesReturnAddress | null;
  return_carrier?: string | null;
  return_tracking_number?: string | null;
  replacement_carrier?: string | null;
  replacement_tracking_number?: string | null;
  inspection_note?: string | null;
  inspected_at?: string | null;
  decision_note?: string | null;
  decided_at?: string | null;
  rejection_reason?: string | null;
  refund?: AfterSalesRefundView | null;
  exchange_order?: Record<string, unknown> | null;
  conversion?: AfterSalesConversionView | null;
  reconciliation_required?: boolean;
  reconciliation_note?: string | null;
  allowed_actions?: string[] | null;
  history?: AfterSalesHistoryEntry[] | null;
  timeline?: AfterSalesHistoryEntry[] | null;
  created_at?: string | null;
  updated_at?: string | null;
  completed_at?: string | null;
  cancelled_at?: string | null;
  // Legacy compatibility fields returned by older endpoints/tests.
  reason?: string | null;
  amount_dong?: number | string | null;
  return_shipping?: {
    return_address?: string | null;
    carrier?: string | null;
    carrier_name?: string | null;
    tracking_number?: string | null;
  } | null;
  replacement_shipping?: {
    carrier?: string | null;
    tracking_number?: string | null;
  } | null;
  can_cancel?: boolean;
  can_edit_bank_account?: boolean;
  can_update_shipment?: boolean;
};

export type AfterSalesBankUpdateInput = {
  bank_name: string;
  bank_account_number: string;
  bank_account_holder: string;
};

export type AfterSalesShipmentUpdateInput = {
  carrier: string;
  tracking_number: string;
};

export type AfterSalesEligibility = {
  order?: {
    id?: number | string;
    order_number?: string;
    status?: string;
    financial_status?: string;
    fulfillment_status?: string;
    delivered_at?: string | null;
    paid_dong?: number | string | null;
    refunded_dong?: number | string | null;
    held_refund_dong?: number | string | null;
    refundable_dong?: number | string | null;
  };
  eligible?: boolean;
  mode?: string;
  eligible_types?: string[];
  eligible_until?: string | null;
  blockers?: string[];
  items?: Array<{
    order_item_id: number | string;
    variant_id?: number | string | null;
    product_id?: number | string | null;
    product_name?: string | null;
    variant_title?: string | null;
    sku?: string | null;
    purchased_quantity?: number | string | null;
    in_progress_quantity?: number | string | null;
    processed_quantity?: number | string | null;
    eligible_quantity?: number | string | null;
    line_paid_dong?: number | string | null;
    line_refund_cap_dong?: number | string | null;
    replacement_variants?: Array<{
      id: number | string;
      sku?: string | null;
      title?: string | null;
      price_dong?: number | string | null;
      available_quantity?: number | string | null;
      options_summary?: Record<string, string> | Array<{ name: string; value: string }> | null;
    }> | null;
  }>;
  reason_codes?: Record<string, string[]>;
};

const enc = (value: string | number) => encodeURIComponent(String(value));

export const afterSalesEndpoints = {
  orderEligibility: (orderNumber: string) =>
    `/customer/orders/${enc(orderNumber)}/after-sales/eligibility`,
  createForOrder: (orderNumber: string) =>
    `/customer/orders/${enc(orderNumber)}/after-sales`,
  list: `/customer/after-sales`,
  requestDetail: (id: string | number) =>
    `/customer/after-sales/${enc(id)}`,
  cancelRequest: (id: string | number) =>
    `/customer/after-sales/${enc(id)}/cancel`,
  bankAccount: (id: string | number) =>
    `/customer/after-sales/${enc(id)}/bank-account`,
  returnShipment: (id: string | number) =>
    `/customer/after-sales/${enc(id)}/return-shipment`,
  conversionRespond: (id: string | number) =>
    `/customer/after-sales/${enc(id)}/conversion/respond`,
  evidenceUpload: `/customer/after-sales/evidence`,
  evidenceItem: (id: string | number) =>
    `/customer/after-sales/evidence/${enc(id)}`,
} as const;

const BLOCKER_MESSAGES: Record<string, string> = {
  order_not_delivered: "Đơn hàng chưa được giao thành công.",
  order_not_paid: "Đơn hàng chưa được thanh toán.",
  order_cancelled: "Đơn hàng đã bị hủy.",
  cancelled_after_delivery:
    "Đơn hàng đã hủy sau khi giao nên không thể gửi yêu cầu đổi trả / hoàn tiền.",
  return_window_expired: "Đơn hàng đã quá thời hạn 7 ngày kể từ khi giao.",
  delivery_time_missing: "Đơn hàng chưa có thời gian giao hàng.",
  no_eligible_items: "Đơn hàng không còn sản phẩm đủ điều kiện xử lý.",
  no_refundable_amount: "Đơn hàng không còn hạn mức hoàn tiền.",
  type_not_eligible: "Hình thức xử lý không áp dụng cho đơn hàng này.",
};

export const afterSalesBlockerMessage = (blocker: unknown): string | null => {
  const key = String(blocker ?? "").trim();
  if (!key) return null;
  return BLOCKER_MESSAGES[key] ?? null;
};

export const afterSalesBlockerMessages = (
  blockers: readonly unknown[] | null | undefined,
): string[] => {
  const messages: string[] = [];
  for (const blocker of blockers ?? []) {
    const message = afterSalesBlockerMessage(blocker);
    if (message && !messages.includes(message)) messages.push(message);
  }
  return messages;
};

const KNOWN_TYPES: AfterSalesType[] = ["exchange", "return_refund", "refund_only"];

const normalizeEligibilityType = (value: unknown): AfterSalesType | null => {
  const key = String(value ?? "");
  return KNOWN_TYPES.includes(key as AfterSalesType)
    ? (key as AfterSalesType)
    : null;
};

export const fetchAfterSalesEligibility = async (
  orderNumber: string,
  signal?: AbortSignal,
): Promise<AfterSalesEligibility> => {
  const response = await customerApi.get(
    afterSalesEndpoints.orderEligibility(orderNumber),
    { signal },
  );
  return unwrapData<AfterSalesEligibility>(response.data) ?? {};
};

export const fetchAfterSalesOptions = async (
  orderNumber: string,
  signal?: AbortSignal,
): Promise<AfterSalesOptions> => {
  const [eligibility, addresses] = await Promise.all([
    fetchAfterSalesEligibility(orderNumber, signal),
    customerApi
      .get("/customer/addresses", { signal })
      .then((response) => parseCustomerAddressesResponse(response.data))
      .catch(() => []),
  ]);
  const order = eligibility.order ?? {};
  const rawItems = Array.isArray(eligibility.items) ? eligibility.items : [];
  const blockers = Array.isArray(eligibility.blockers)
    ? eligibility.blockers
    : [];
  const eligibleTypes = (Array.isArray(eligibility.eligible_types)
    ? eligibility.eligible_types
    : []
  )
    .map(normalizeEligibilityType)
    .filter((value): value is AfterSalesType => value !== null);
  const eligible = Boolean(eligibility.eligible);
  const message =
    afterSalesBlockerMessages(blockers)[0] ??
    (eligible
      ? null
      : "Đơn hàng chưa đủ điều kiện gửi yêu cầu đổi trả / hoàn tiền.");

  return {
    can_request: eligible && eligibleTypes.length > 0 && rawItems.length > 0,
    mode: eligibility.mode ?? "",
    eligible_types: eligibleTypes,
    reason_codes: eligibility.reason_codes ?? null,
    message,
    blockers,
    deadline_at: eligibility.eligible_until ?? null,
    refundable_dong: Number(order.refundable_dong ?? 0),
    returnable_items: rawItems
      .map((item) => ({
        order_item_id: item.order_item_id,
        variant_id: item.variant_id ?? null,
        product_id: item.product_id ?? null,
        product_name: item.product_name ?? `Sản phẩm #${item.order_item_id}`,
        variant_title: item.variant_title ?? null,
        sku: item.sku ?? null,
        purchased_quantity: Number(item.purchased_quantity ?? 0),
        available_quantity: Number(item.eligible_quantity ?? 0),
        line_paid_dong: Number(item.line_paid_dong ?? 0),
        line_refund_cap_dong: Number(item.line_refund_cap_dong ?? 0),
        exchange_options: (item.replacement_variants ?? []).map((variant) => ({
          variant_id: variant.id,
          label: variant.title ?? variant.sku ?? undefined,
          sku: variant.sku ?? null,
          attributes: variant.options_summary ?? null,
          available_quantity:
            variant.available_quantity != null
              ? Number(variant.available_quantity)
              : null,
          price_dong: variant.price_dong ?? null,
        })),
      }))
      .filter((item) => item.available_quantity > 0),
    addresses: addresses.map((address) => ({
      id: address.id,
      name: address.name,
      phone: address.phone,
      street: address.street,
      city: address.city,
      ward: address.ward,
      province_code: address.province_code,
      ward_code: address.ward_code,
      is_default: address.is_default,
    })),
    banks: [],
  };
};

export const uploadAfterSalesEvidence = async (
  file: File,
): Promise<AfterSalesEvidenceUpload> => {
  const form = new FormData();
  form.append("file", file);
  const response = await customerApi.post(
    afterSalesEndpoints.evidenceUpload,
    form,
    { headers: { "Content-Type": "multipart/form-data" } },
  );
  const data = unwrapData<AfterSalesEvidenceUpload>(response.data);
  if (!data || data.id === undefined || data.id === null) {
    throw new Error("Không nhận được mã bằng chứng từ máy chủ.");
  }
  return data;
};

export const createAfterSalesRequest = async (
  orderNumber: string,
  payload: AfterSalesSubmitPayload,
  idempotencyKey: string,
  evidenceIds: Array<number | string> = [],
): Promise<AfterSalesRequestRow> => {
  const body: Record<string, unknown> = {
    ...payload,
    idempotency_key: idempotencyKey,
  };
  if (evidenceIds.length > 0) {
    body.evidence_ids = evidenceIds;
  }
  const response = await customerApi.post(
    afterSalesEndpoints.createForOrder(orderNumber),
    body,
  );
  return unwrapData<AfterSalesRequestRow>(response.data);
};

export const fetchAfterSalesList = async (
  orderNumber: string,
  signal?: AbortSignal,
): Promise<AfterSalesRequestRow[]> => {
  const response = await customerApi.get(afterSalesEndpoints.list, {
    params: { order_number: orderNumber, per_page: 50 },
    signal,
  });
  return unwrapList<AfterSalesRequestRow>(response.data);
};

export const fetchAfterSalesRequest = async (
  id: string | number,
  signal?: AbortSignal,
): Promise<AfterSalesRequestRow> => {
  const response = await customerApi.get(afterSalesEndpoints.requestDetail(id), {
    signal,
  });
  return unwrapData<AfterSalesRequestRow>(response.data);
};

export const cancelAfterSalesRequest = async (
  id: string | number,
): Promise<AfterSalesRequestRow | undefined> => {
  const response = await customerApi.post(
    afterSalesEndpoints.cancelRequest(id),
  );
  return unwrapData<AfterSalesRequestRow | undefined>(response.data);
};

export const updateAfterSalesBankAccount = async (
  id: string | number,
  input: AfterSalesBankUpdateInput,
): Promise<AfterSalesRequestRow | undefined> => {
  const response = await customerApi.patch(
    afterSalesEndpoints.bankAccount(id),
    { ...input, confirmed: true },
  );
  return unwrapData<AfterSalesRequestRow | undefined>(response.data);
};

export const updateAfterSalesReturnShipment = async (
  id: string | number,
  input: AfterSalesShipmentUpdateInput,
): Promise<AfterSalesRequestRow | undefined> => {
  const response = await customerApi.patch(
    afterSalesEndpoints.returnShipment(id),
    input,
  );
  return unwrapData<AfterSalesRequestRow | undefined>(response.data);
};

export const respondAfterSalesConversion = async (
  id: string | number,
  accept: boolean,
): Promise<AfterSalesRequestRow | undefined> => {
  const response = await customerApi.post(
    afterSalesEndpoints.conversionRespond(id),
    { accept },
  );
  return unwrapData<AfterSalesRequestRow | undefined>(response.data);
};
