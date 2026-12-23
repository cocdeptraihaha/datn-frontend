"use client";

import { useEffect, useState } from "react";
import {
  Ban,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Loader2,
  Pencil,
  Send,
  Truck,
  X,
} from "lucide-react";
import { formatDateTime, formatMoney } from "@/lib/format";
import customerApi from "@/lib/customerApi";
import {
  afterSalesEndpoints,
  type AfterSalesBankOption,
  type AfterSalesBankUpdateInput,
  type AfterSalesEvidenceView,
  type AfterSalesHistoryEntry,
  type AfterSalesRequestItemView,
  type AfterSalesRequestRow,
  type AfterSalesShipmentUpdateInput,
} from "@/lib/afterSalesApi";
import {
  AFTER_SALES_HISTORY_LABELS,
  FALLBACK_BANKS,
  afterSalesNextAction,
  afterSalesStatusLabel,
  afterSalesStatusTone,
  afterSalesTypeLabel,
  canCancelAfterSalesStatus,
  canEditBankAccountStatus,
  canUpdateShipmentStatus,
  isAfterSalesExchangeType,
  isAfterSalesRefundType,
  isAfterSalesReturnType,
  itemDisplayLabel,
  itemReasonLabel,
} from "./afterSales";

const inputClass =
  "min-h-11 w-full min-w-0 rounded-lg border border-tenant-foreground/10 bg-tenant-surface px-3 py-2 text-sm text-tenant-foreground placeholder:text-tenant-foreground/50 focus:outline-none focus:ring-2 focus:ring-tenant-primary disabled:cursor-not-allowed disabled:opacity-60";

const secondaryButtonClass =
  "inline-flex min-h-11 w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-tenant-foreground/10 bg-tenant-surface px-3 py-2 text-sm font-medium text-tenant-foreground transition hover:bg-tenant-background focus:outline-none focus:ring-2 focus:ring-tenant-primary disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto";

const primaryButtonClass =
  "inline-flex min-h-11 w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-tenant-primary px-3 py-2 text-sm font-semibold text-tenant-primary-foreground shadow-sm transition hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-tenant-primary disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto";

export type { AfterSalesBankUpdateInput, AfterSalesShipmentUpdateInput };

export const requestCode = (request: AfterSalesRequestRow): string => {
  if (request.request_number) return String(request.request_number);
  if (request.code) return String(request.code);
  const id = String(request.id ?? "");
  return id ? `YC-${id.padStart(5, "0")}` : "YC";
};

const requestItemLabel = (line: AfterSalesRequestItemView): string => {
  if (line.product_name) {
    return itemDisplayLabel({
      product_name: line.product_name,
      variant_title: line.variant_title,
    });
  }
  return itemDisplayLabel({
    product_name: undefined,
    variant_title: line.variant_title,
    order_item_id: line.order_item_id,
  });
};

const replacementSummary = (line: AfterSalesRequestItemView): string | null => {
  if (line.replacement) {
    const title =
      line.replacement.title && line.replacement.title.trim() !== ""
        ? line.replacement.title
        : line.replacement.sku ?? null;
    if (title) return title;
    const options = line.replacement.options_summary;
    if (options && typeof options === "object") {
      const values = Object.values(options)
        .map((value) => String(value))
        .filter((value) => value.trim() !== "");
      if (values.length > 0) return values.join(" – ");
    }
  }
  if (
    line.replacement_variant_id !== undefined &&
    line.replacement_variant_id !== null
  ) {
    return `Phân loại #${line.replacement_variant_id}`;
  }
  return null;
};

export const describeRequestItems = (
  request: AfterSalesRequestRow,
): string | null => {
  const items = Array.isArray(request.items) ? request.items : [];
  if (items.length === 0) return null;
  return items
    .map((line) => {
      const replacement = replacementSummary(line);
      const base = `${requestItemLabel(line)} × ${line.quantity}`;
      return replacement ? `${base} → ${replacement}` : base;
    })
    .join(", ");
};

const returnAddressText = (request: AfterSalesRequestRow): string | null => {
  const address = request.return_address;
  if (address) {
    const parts = [address.store_name, address.name, address.address].filter(
      (part) => typeof part === "string" && part.trim() !== "",
    );
    if (parts.length > 0) return parts.join(" – ");
  }
  const legacy = request.return_shipping?.return_address;
  return legacy && legacy.trim() !== "" ? legacy : null;
};

const returnCarrier = (request: AfterSalesRequestRow): string | null => {
  if (request.return_carrier) return request.return_carrier;
  return (
    request.return_shipping?.carrier ?? request.return_shipping?.carrier_name ?? null
  );
};

const returnTrackingNumber = (request: AfterSalesRequestRow): string | null =>
  request.return_tracking_number ?? request.return_shipping?.tracking_number ?? null;

const replacementCarrier = (request: AfterSalesRequestRow): string | null =>
  request.replacement_carrier ?? request.replacement_shipping?.carrier ?? null;

const replacementTrackingNumber = (request: AfterSalesRequestRow): string | null =>
  request.replacement_tracking_number ??
  request.replacement_shipping?.tracking_number ??
  null;

function RequestHistory({
  request,
}: {
  request: AfterSalesRequestRow;
}) {
  const entries: AfterSalesHistoryEntry[] = [
    ...(Array.isArray(request.history) ? request.history : []),
    ...(Array.isArray(request.timeline) ? request.timeline : []),
  ]
    .filter((entry) => entry && (entry.created_at || entry.event_type || entry.to_status || entry.note))
    .slice()
    .sort((a, b) => {
      const left = a.created_at ? new Date(a.created_at).getTime() : 0;
      const right = b.created_at ? new Date(b.created_at).getTime() : 0;
      return left - right;
    });
  if (entries.length === 0) {
    return (
      <p className="text-xs text-tenant-foreground/70">
        Chưa có lịch sử xử lý.
      </p>
    );
  }
  return (
    <ol className="space-y-2 border-l border-tenant-foreground/10 pl-3">
      {entries.map((entry, index) => {
        const eventKey = String(entry.event_type ?? "");
        const label =
          AFTER_SALES_HISTORY_LABELS[eventKey] ??
          (entry.to_status ? afterSalesStatusLabel(entry.to_status) : null) ??
          "Cập nhật";
        return (
          <li
            key={`${entry.id ?? index}-${entry.created_at ?? ""}`}
            className="text-xs"
          >
            <p className="font-semibold text-tenant-foreground">{label}</p>
            {entry.note ? (
              <p className="mt-0.5 break-words text-tenant-foreground/80">
                {entry.note}
              </p>
            ) : null}
            {entry.created_at ? (
              <p className="mt-0.5 text-tenant-foreground/70">
                {formatDateTime(entry.created_at)}
              </p>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

function EvidencePreview({ evidence }: { evidence: AfterSalesEvidenceView }) {
  const evidenceId = evidence.id ?? null;
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (evidenceId === null) return;
    let cancelled = false;
    let created: string | null = null;
    customerApi
      .get(afterSalesEndpoints.evidenceItem(evidenceId), {
        responseType: "blob",
      })
      .then((response) => {
        if (cancelled) return;
        created = URL.createObjectURL(response.data as Blob);
        setSrc(created);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      if (created) URL.revokeObjectURL(created);
    };
  }, [evidenceId]);

  const isVideo = evidence.kind === "video";
  const isImage =
    evidence.kind === "image" ||
    (typeof evidence.mime_type === "string" &&
      evidence.mime_type.startsWith("image/"));

  if (evidenceId === null || failed) {
    return (
      <li className="flex h-20 w-20 items-center justify-center rounded-lg border border-tenant-foreground/10 bg-tenant-surface text-center text-[10px] text-tenant-foreground/60">
        Không tải được
      </li>
    );
  }
  if (!src) {
    return (
      <li className="flex h-20 w-20 items-center justify-center rounded-lg border border-tenant-foreground/10 bg-tenant-surface text-tenant-foreground/60">
        <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
      </li>
    );
  }
  return (
    <li className="h-20 w-20 overflow-hidden rounded-lg border border-tenant-foreground/10 bg-tenant-surface">
      {isVideo ? (
        <video src={src} controls className="h-full w-full object-cover" />
      ) : isImage ? (
        <a href={src} target="_blank" rel="noreferrer">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt={evidence.original_name ?? "Bằng chứng"}
            className="h-full w-full object-cover"
          />
        </a>
      ) : (
        <a
          href={src}
          target="_blank"
          rel="noreferrer"
          className="flex h-full w-full items-center justify-center p-1 text-center text-[10px] text-tenant-foreground/80 underline"
        >
          {evidence.original_name ?? "Chứng từ"}
        </a>
      )}
    </li>
  );
}

function BankAccountEditor({
  request,
  banks,
  saving,
  onSave,
  onCancel,
}: {
  request: AfterSalesRequestRow;
  banks: AfterSalesBankOption[];
  saving: boolean;
  onSave: (input: AfterSalesBankUpdateInput) => void;
  onCancel: () => void;
}) {
  const [bankName, setBankName] = useState(request.bank_account?.bank_name ?? "");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountHolder, setAccountHolder] = useState(
    request.bank_account?.account_holder ?? "",
  );
  const [error, setError] = useState<string | null>(null);
  const bankOptions = banks.length > 0 ? banks : FALLBACK_BANKS;

  const submit = () => {
    if (bankName.trim() === "") {
      setError("Vui lòng chọn ngân hàng.");
      return;
    }
    if (!/^\d{4,34}$/.test(accountNumber.trim())) {
      setError("Số tài khoản gồm 4 đến 34 chữ số.");
      return;
    }
    if (accountHolder.trim() === "") {
      setError("Vui lòng nhập tên chủ tài khoản.");
      return;
    }
    if (
      !window.confirm(
        "Bạn có chắc muốn cập nhật tài khoản nhận tiền cho yêu cầu này?",
      )
    ) {
      return;
    }
    setError(null);
    onSave({
      bank_name: bankName,
      bank_account_number: accountNumber.trim(),
      bank_account_holder: accountHolder.trim(),
    });
  };

  return (
    <div className="space-y-2 rounded-lg border border-tenant-foreground/10 bg-tenant-surface p-3">
      <h6 className="text-xs font-semibold text-tenant-foreground">
        Sửa tài khoản nhận tiền
      </h6>
      {request.bank_account?.masked_account_number ? (
        <p className="text-xs text-tenant-foreground/70">
          Tài khoản hiện tại:{" "}
          {request.bank_account.bank_name || "—"} ·{" "}
          {request.bank_account.masked_account_number}
        </p>
      ) : null}
      <div className="space-y-1">
        <label
          htmlFor={`after-sales-bank-${request.id}`}
          className="block text-xs font-medium text-tenant-foreground/80"
        >
          Ngân hàng
        </label>
        <select
          id={`after-sales-bank-${request.id}`}
          value={bankName}
          onChange={(event) => setBankName(event.target.value)}
          disabled={saving}
          className={inputClass}
        >
          <option value="">Chọn ngân hàng</option>
          {bankOptions.map((bank) => (
            <option key={bank.name} value={bank.name}>
              {bank.name}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1">
        <label
          htmlFor={`after-sales-account-${request.id}`}
          className="block text-xs font-medium text-tenant-foreground/80"
        >
          Số tài khoản mới
        </label>
        <input
          id={`after-sales-account-${request.id}`}
          type="text"
          inputMode="numeric"
          value={accountNumber}
          onChange={(event) => setAccountNumber(event.target.value)}
          disabled={saving}
          className={inputClass}
        />
      </div>
      <div className="space-y-1">
        <label
          htmlFor={`after-sales-holder-${request.id}`}
          className="block text-xs font-medium text-tenant-foreground/80"
        >
          Tên chủ tài khoản
        </label>
        <input
          id={`after-sales-holder-${request.id}`}
          type="text"
          value={accountHolder}
          onChange={(event) => setAccountHolder(event.target.value)}
          disabled={saving}
          className={inputClass}
        />
      </div>
      {error ? (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      ) : null}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className={secondaryButtonClass}
        >
          Hủy
        </button>
        <button
          type="button"
          onClick={submit}
          disabled={saving}
          className={primaryButtonClass}
        >
          {saving ? (
            <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
          ) : (
            <Pencil aria-hidden="true" className="h-4 w-4" />
          )}
          {saving ? "Đang lưu..." : "Lưu tài khoản"}
        </button>
      </div>
    </div>
  );
}

function ReturnShipmentEditor({
  request,
  saving,
  onSave,
}: {
  request: AfterSalesRequestRow;
  saving: boolean;
  onSave: (input: AfterSalesShipmentUpdateInput) => void;
}) {
  const [carrier, setCarrier] = useState(returnCarrier(request) ?? "");
  const [trackingNumber, setTrackingNumber] = useState(
    returnTrackingNumber(request) ?? "",
  );
  const [error, setError] = useState<string | null>(null);
  const address = returnAddressText(request);

  return (
    <div className="space-y-2 rounded-lg border border-tenant-foreground/10 bg-tenant-surface p-3">
      <h6 className="flex items-center gap-1.5 text-xs font-semibold text-tenant-foreground">
        <Truck aria-hidden="true" className="h-3.5 w-3.5" />
        Cập nhật thông tin gửi trả
      </h6>
      {address ? (
        <p className="break-words text-xs text-tenant-foreground/80">
          Địa chỉ trả hàng: {address}
        </p>
      ) : null}
      <div className="space-y-1">
        <label
          htmlFor={`after-sales-carrier-${request.id}`}
          className="block text-xs font-medium text-tenant-foreground/80"
        >
          Đơn vị vận chuyển
        </label>
        <input
          id={`after-sales-carrier-${request.id}`}
          type="text"
          value={carrier}
          onChange={(event) => setCarrier(event.target.value)}
          disabled={saving}
          className={inputClass}
        />
      </div>
      <div className="space-y-1">
        <label
          htmlFor={`after-sales-tracking-${request.id}`}
          className="block text-xs font-medium text-tenant-foreground/80"
        >
          Mã vận đơn trả hàng
        </label>
        <input
          id={`after-sales-tracking-${request.id}`}
          type="text"
          value={trackingNumber}
          onChange={(event) => setTrackingNumber(event.target.value)}
          disabled={saving}
          className={inputClass}
        />
      </div>
      {error ? (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      ) : null}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => {
            if (carrier.trim() === "") {
              setError("Vui lòng nhập đơn vị vận chuyển.");
              return;
            }
            if (trackingNumber.trim() === "") {
              setError("Vui lòng nhập mã vận đơn.");
              return;
            }
            setError(null);
            onSave({
              carrier: carrier.trim(),
              tracking_number: trackingNumber.trim(),
            });
          }}
          disabled={saving}
          className={primaryButtonClass}
        >
          {saving ? (
            <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
          ) : (
            <Send aria-hidden="true" className="h-4 w-4" />
          )}
          {saving ? "Đang lưu..." : "Cập nhật vận đơn"}
        </button>
      </div>
    </div>
  );
}

function ConversionProposal({
  request,
  saving,
  onRespond,
}: {
  request: AfterSalesRequestRow;
  saving: boolean;
  onRespond: (accept: boolean) => void;
}) {
  const conversion = request.conversion;
  if (!conversion || conversion.status !== "pending") return null;
  return (
    <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
      <p className="font-semibold">
        Shop đề nghị chuyển sang trả hàng và hoàn tiền
      </p>
      <p className="tabular-nums">
        Số tiền đề nghị:{" "}
        <span className="font-semibold">
          {formatMoney(conversion.proposed_amount_dong ?? 0)}
        </span>
      </p>
      {conversion.note ? (
        <p className="break-words">Ghi chú: {conversion.note}</p>
      ) : null}
      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={() => onRespond(true)}
          disabled={saving}
          className={primaryButtonClass}
        >
          {saving ? (
            <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
          ) : (
            <Check aria-hidden="true" className="h-4 w-4" />
          )}
          Đồng ý
        </button>
        <button
          type="button"
          onClick={() => onRespond(false)}
          disabled={saving}
          className={secondaryButtonClass}
        >
          <X aria-hidden="true" className="h-4 w-4" />
          Từ chối
        </button>
      </div>
    </div>
  );
}

export default function AfterSalesTracker({
  requests,
  banks = [],
  busyRequestId,
  onLoadDetail,
  onCancelRequest,
  onUpdateBankAccount,
  onUpdateShipment,
  onRespondConversion,
}: {
  requests: AfterSalesRequestRow[];
  banks?: AfterSalesBankOption[];
  busyRequestId?: string | number | null;
  onLoadDetail?: (
    id: string | number,
  ) => Promise<AfterSalesRequestRow | undefined>;
  onCancelRequest: (request: AfterSalesRequestRow) => void | Promise<void>;
  onUpdateBankAccount: (
    request: AfterSalesRequestRow,
    input: AfterSalesBankUpdateInput,
  ) => void | Promise<void>;
  onUpdateShipment?: (
    request: AfterSalesRequestRow,
    input: AfterSalesShipmentUpdateInput,
  ) => void | Promise<void>;
  onRespondConversion?: (
    request: AfterSalesRequestRow,
    accept: boolean,
  ) => void | Promise<void>;
}) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editingBankId, setEditingBankId] = useState<string | null>(null);
  const [loadingDetailId, setLoadingDetailId] = useState<string | null>(null);
  const [details, setDetails] = useState<
    Record<string, { row: AfterSalesRequestRow; base: AfterSalesRequestRow }>
  >({});
  const [error, setError] = useState<string | null>(null);

  if (requests.length === 0) return null;

  const handleToggleExpand = (rawRequest: AfterSalesRequestRow) => {
    const key = String(rawRequest.id);
    if (expandedId === key) {
      setExpandedId(null);
      return;
    }
    setExpandedId(key);
    const stored = details[key];
    if (onLoadDetail && (!stored || stored.base !== rawRequest)) {
      setLoadingDetailId(key);
      void Promise.resolve(onLoadDetail(rawRequest.id))
        .then((row) => {
          if (row) {
            setDetails((current) => ({
              ...current,
              [key]: { row, base: rawRequest },
            }));
          }
        })
        .catch(() => undefined)
        .finally(() =>
          setLoadingDetailId((current) => (current === key ? null : current)),
        );
    }
  };

  const handleCancel = async (request: AfterSalesRequestRow) => {
    const code = requestCode(request);
    if (
      !window.confirm(
        `Bạn có chắc muốn hủy yêu cầu ${code}? Số lượng và hạn mức đã giữ sẽ được giải phóng.`,
      )
    ) {
      return;
    }
    setError(null);
    try {
      await onCancelRequest(request);
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message ?? "Không thể hủy yêu cầu.";
      setError(message);
    }
  };

  const handleSaveBank = async (
    request: AfterSalesRequestRow,
    input: AfterSalesBankUpdateInput,
  ) => {
    setError(null);
    try {
      await onUpdateBankAccount(request, input);
      setEditingBankId(null);
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message ?? "Không thể cập nhật tài khoản nhận tiền.";
      setError(message);
    }
  };

  const handleSaveShipment = async (
    request: AfterSalesRequestRow,
    input: AfterSalesShipmentUpdateInput,
  ) => {
    setError(null);
    try {
      await onUpdateShipment?.(request, input);
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message ?? "Không thể cập nhật thông tin vận chuyển.";
      setError(message);
    }
  };

  const handleRespondConversion = async (
    request: AfterSalesRequestRow,
    accept: boolean,
  ) => {
    setError(null);
    try {
      await onRespondConversion?.(request, accept);
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message ?? "Không thể phản hồi đề nghị.";
      setError(message);
    }
  };

  return (
    <section
      aria-label="Yêu cầu đổi trả hoàn tiền"
      className="space-y-3 border-t border-tenant-foreground/10 pt-4"
    >
      <h4 className="text-sm font-semibold text-tenant-foreground">
        Yêu cầu đổi trả / hoàn tiền
      </h4>
      <ul className="space-y-3">
        {requests.map((rawRequest) => {
          const key = String(rawRequest.id);
          const storedDetail = details[key];
          const request =
            storedDetail && storedDetail.base === rawRequest
              ? storedDetail.row
              : rawRequest;
          const expanded = expandedId === key;
          const editingBank = editingBankId === key;
          const busy = busyRequestId != null && String(busyRequestId) === key;
          const loadingDetail =
            loadingDetailId != null && String(loadingDetailId) === key;
          const refundType = isAfterSalesRefundType(request.type);
          const exchangeType = isAfterSalesExchangeType(request.type);
          const allowedActions = Array.isArray(request.allowed_actions)
            ? request.allowed_actions
            : null;
          const canCancel =
            typeof request.can_cancel === "boolean"
              ? request.can_cancel
              : allowedActions
                ? allowedActions.includes("cancel")
                : canCancelAfterSalesStatus(request.status);
          const editBankFlag =
            request.can_edit_bank_account ??
            (allowedActions
              ? allowedActions.includes("update_bank_account")
              : canEditBankAccountStatus(request.status));
          const canEditBank = refundType && Boolean(editBankFlag);
          const canUpdateShipment =
            typeof request.can_update_shipment === "boolean"
              ? request.can_update_shipment
              : allowedActions
                ? allowedActions.includes("update_return_shipment")
                : canUpdateShipmentStatus(request.status) &&
                  (exchangeType || isAfterSalesReturnType(request.type));
          const canRespondConversion =
            request.conversion?.status === "pending" &&
            (allowedActions === null ||
              allowedActions.includes("respond_conversion"));
          const requestItems = Array.isArray(request.items)
            ? request.items
            : [];
          const rejectionReason = request.rejection_reason ?? null;
          const decisionNote = request.decision_note ?? null;
          const reasonText = itemReasonLabel(request);
          const addressText = returnAddressText(request);
          const trackingText = returnTrackingNumber(request);
          const carrierText = returnCarrier(request);
          const replacementTracking = replacementTrackingNumber(request);
          const replacementCarrierText = replacementCarrier(request);
          const requestedAmount =
            request.requested_amount_dong ?? request.amount_dong ?? null;
          const approvedAmount = request.approved_amount_dong ?? null;
          const evidence = Array.isArray(request.evidence)
            ? request.evidence
            : [];
          return (
            <li
              key={key}
              className="min-w-0 space-y-3 rounded-lg border border-tenant-foreground/10 bg-tenant-surface p-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="break-all text-sm font-semibold text-tenant-foreground">
                    Yêu cầu {requestCode(request)}
                  </p>
                  <p className="mt-0.5 text-xs text-tenant-foreground/70">
                    {afterSalesTypeLabel(request.type)}
                  </p>
                </div>
                <span
                  className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${afterSalesStatusTone(
                    request.status,
                  )}`}
                >
                  {afterSalesStatusLabel(request.status)}
                </span>
              </div>

              <p className="flex items-start gap-1.5 rounded-lg border border-tenant-foreground/10 bg-tenant-background px-2.5 py-2 text-xs leading-relaxed text-tenant-foreground/80">
                <Clock
                  aria-hidden="true"
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-tenant-primary"
                />
                <span>
                  <span className="font-medium text-tenant-foreground">
                    Bước tiếp theo:{" "}
                  </span>
                  {afterSalesNextAction(request)}
                </span>
              </p>
              {requestItems.length > 0 ? (
                <div className="space-y-1">
                  <p className="text-xs font-medium text-tenant-foreground/80">
                    Sản phẩm:
                  </p>
                  <ul className="space-y-1">
                    {requestItems.map((line, index) => {
                      const replacement = replacementSummary(line);
                      const quantity = Math.max(
                        0,
                        Number(line.quantity ?? 0),
                      );
                      const linePaid = line.line_paid_dong;
                      return (
                        <li
                          key={`${String(line.id ?? line.order_item_id ?? index)}-${index}`}
                          className="flex items-start justify-between gap-3 text-xs text-tenant-foreground/80"
                        >
                          <span className="min-w-0 break-words">
                            {requestItemLabel(line)} × {quantity}
                            {replacement ? ` → ${replacement}` : ""}
                          </span>
                          {linePaid !== undefined && linePaid !== null ? (
                            <span className="shrink-0 font-medium tabular-nums text-tenant-foreground">
                              {formatMoney(linePaid)}
                            </span>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ) : null}
              {requestedAmount !== null &&
              requestedAmount !== undefined ? (
                <p className="text-xs tabular-nums text-tenant-foreground/80">
                  Số tiền yêu cầu:{" "}
                  <span className="font-semibold text-tenant-foreground">
                    {formatMoney(requestedAmount)}
                  </span>
                </p>
              ) : null}
              {approvedAmount !== null && approvedAmount !== undefined ? (
                <p className="text-xs tabular-nums text-tenant-foreground/80">
                  Số tiền được duyệt:{" "}
                  <span className="font-semibold text-tenant-foreground">
                    {formatMoney(approvedAmount)}
                  </span>
                </p>
              ) : null}
              {rejectionReason ? (
                <p className="break-words text-xs text-red-700">
                  Lý do từ chối: {rejectionReason}
                </p>
              ) : null}
              {trackingText ? (
                <p className="break-words text-xs text-tenant-foreground/80">
                  Mã vận đơn trả hàng: {trackingText}
                </p>
              ) : null}
              {replacementTracking ? (
                <p className="break-words text-xs text-tenant-foreground/80">
                  Mã vận đơn thay thế: {replacementTracking}
                </p>
              ) : null}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => handleToggleExpand(request)}
                  className={secondaryButtonClass}
                >
                  {expanded ? (
                    <ChevronUp aria-hidden="true" className="h-4 w-4" />
                  ) : (
                    <ChevronDown aria-hidden="true" className="h-4 w-4" />
                  )}
                  Xem chi tiết
                </button>
                {canEditBank ? (
                  <button
                    type="button"
                    aria-expanded={editingBank}
                    onClick={() =>
                      setEditingBankId(editingBank ? null : key)
                    }
                    disabled={busy}
                    className={secondaryButtonClass}
                  >
                    <Pencil aria-hidden="true" className="h-4 w-4" />
                    Sửa tài khoản
                  </button>
                ) : null}
                {canCancel ? (
                  <button
                    type="button"
                    onClick={() => void handleCancel(request)}
                    disabled={busy}
                    className="inline-flex min-h-11 w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700 transition hover:bg-red-100 focus:outline-none focus:ring-2 focus:ring-tenant-primary disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                  >
                    {busy ? (
                      <Loader2
                        aria-hidden="true"
                        className="h-4 w-4 animate-spin"
                      />
                    ) : (
                      <Ban aria-hidden="true" className="h-4 w-4" />
                    )}
                    Hủy yêu cầu
                  </button>
                ) : null}
              </div>

              {editingBank ? (
                <BankAccountEditor
                  request={request}
                  banks={banks}
                  saving={busy}
                  onSave={(input) => void handleSaveBank(request, input)}
                  onCancel={() => setEditingBankId(null)}
                />
              ) : null}

              {expanded ? (
                <div className="space-y-3 border-t border-tenant-foreground/10 pt-3">
                  {loadingDetail ? (
                    <p className="flex items-center gap-2 text-xs text-tenant-foreground/70">
                      <Loader2
                        aria-hidden="true"
                        className="h-3.5 w-3.5 animate-spin"
                      />
                      Đang tải chi tiết yêu cầu
                    </p>
                  ) : null}
                  {reasonText ? (
                    <div className="text-xs">
                      <p className="font-semibold text-tenant-foreground">
                        Lý do
                      </p>
                      <p className="mt-0.5 break-words text-tenant-foreground/80">
                        {reasonText}
                      </p>
                    </div>
                  ) : null}
                  {decisionNote ? (
                    <p className="break-words text-xs text-tenant-foreground/80">
                      Ghi chú quyết định: {decisionNote}
                    </p>
                  ) : null}
                  {request.inspection_note ? (
                    <p className="break-words text-xs text-tenant-foreground/80">
                      Ghi chú kiểm hàng: {request.inspection_note}
                    </p>
                  ) : null}
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-tenant-foreground">
                      Lịch sử xử lý
                    </p>
                    <RequestHistory request={request} />
                  </div>
                  {evidence.length > 0 ? (
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-tenant-foreground">
                        Bằng chứng
                      </p>
                      <ul className="flex flex-wrap gap-2">
                        {evidence.map((item, index) => (
                          <EvidencePreview
                            key={String(item.id ?? index)}
                            evidence={item}
                          />
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  {addressText || carrierText || trackingText ? (
                    <div className="rounded-lg border border-tenant-foreground/10 bg-tenant-background p-2 text-xs text-tenant-foreground/80">
                      <p className="font-semibold text-tenant-foreground">
                        Thông tin trả hàng
                      </p>
                      {addressText ? (
                        <p className="mt-0.5 break-words">
                          Địa chỉ trả hàng: {addressText}
                        </p>
                      ) : null}
                      {carrierText ? (
                        <p className="mt-0.5 break-words">
                          Đơn vị vận chuyển: {carrierText}
                        </p>
                      ) : null}
                      {trackingText ? (
                        <p className="mt-0.5 break-words">
                          Mã vận đơn: {trackingText}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                  {replacementCarrierText || replacementTracking ? (
                    <div className="rounded-lg border border-tenant-foreground/10 bg-tenant-background p-2 text-xs text-tenant-foreground/80">
                      <p className="font-semibold text-tenant-foreground">
                        Thông tin gửi hàng thay thế
                      </p>
                      {replacementCarrierText ? (
                        <p className="mt-0.5 break-words">
                          Đơn vị vận chuyển: {replacementCarrierText}
                        </p>
                      ) : null}
                      {replacementTracking ? (
                        <p className="mt-0.5 break-words">
                          Mã vận đơn: {replacementTracking}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                  {canRespondConversion ? (
                    <ConversionProposal
                      request={request}
                      saving={busy}
                      onRespond={(accept) =>
                        void handleRespondConversion(request, accept)
                      }
                    />
                  ) : null}
                  {canUpdateShipment && onUpdateShipment ? (
                    <ReturnShipmentEditor
                      request={request}
                      saving={busy}
                      onSave={(input) => void handleSaveShipment(request, input)}
                    />
                  ) : null}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      {error ? (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
        >
          {error}
        </p>
      ) : null}
    </section>
  );
}
