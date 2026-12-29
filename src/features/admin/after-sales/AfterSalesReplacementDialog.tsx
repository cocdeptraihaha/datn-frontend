"use client";

import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import AdminFormDialog from "@/components/admin/AdminFormDialog";
import { getApiErrorMessage, getFieldError } from "@/components/admin/paymentOperations";
import { formatMoney, parseVndAmount } from "@/lib/format";
import {
  hasAllowedAction,
  requestCode,
} from "./after-sales-utils";
import { proposeAfterSalesConversion, shipAfterSalesExchange } from "./api";
import {
  AfterSalesItemsTable,
  AfterSalesStatusBadge,
  afterSalesDangerButtonClass,
  afterSalesInputClass,
  afterSalesPrimaryButtonClass,
  afterSalesSecondaryButtonClass,
} from "./AfterSalesShared";
import { useAfterSalesDetail } from "./useAfterSalesDetail";
import type { AfterSalesRequestRow } from "./types";

const CARRIERS = ["GHN", "GHTK", "Viettel Post", "VNPost", "J&T Express"];
const OTHER_CARRIER = "__other__";

const formatAddress = (
  address: Record<string, unknown> | null | undefined,
): string => {
  if (!address) return "—";
  const parts = [address.street, address.ward, address.city, address.province]
    .filter((part) => part && String(part).trim() !== "");
  if (parts.length === 0) {
    const fallback = address.address ?? address.address_line1;
    if (fallback) return String(fallback);
    return "—";
  }
  const name = address.name ? String(address.name) : "";
  const phone = address.phone ? String(address.phone) : "";
  return [name, phone, parts.join(", ")].filter(Boolean).join(" – ");
};

export default function AfterSalesReplacementDialog({
  tenantId,
  request,
  isOwner,
  onClose,
  onChanged,
}: {
  tenantId: string;
  request: AfterSalesRequestRow;
  isOwner: boolean;
  onClose: () => void;
  onChanged?: () => void | Promise<void>;
}) {
  const queryClient = useQueryClient();
  const detailQuery = useAfterSalesDetail(tenantId, request.id);
  const row = detailQuery.data ?? request;
  const [carrierChoice, setCarrierChoice] = useState("");
  const [customCarrier, setCustomCarrier] = useState("");
  const [tracking, setTracking] = useState("");
  const [busy, setBusy] = useState<"ship" | "convert" | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [convertOpen, setConvertOpen] = useState(false);
  const [editedConvertAmount, setEditedConvertAmount] = useState<string | null>(null);
  const proposalInFlight = useRef(false);
  const [convertNote, setConvertNote] = useState("");

  const carrier =
    carrierChoice === OTHER_CARRIER ? customCarrier.trim() : carrierChoice.trim();
  const conversionPending = row.conversion?.status === "pending";
  const hasActionList = Array.isArray(row.allowed_actions);
  const canShip =
    !hasActionList || hasAllowedAction(row, "ship_replacement");
  const canPropose = isOwner && !conversionPending && hasAllowedAction(row, "propose_conversion");
  // The server computes the cap from inspected goods and remaining refundable
  // payment; a missing/invalid cap never falls back to selected or original value.
  const rawCap = detailQuery.isFetching || detailQuery.isError ? null : detailQuery.data?.conversion_max_refund_dong;
  const conversionMax = typeof rawCap === "number" && Number.isSafeInteger(rawCap) && rawCap >= 0 ? rawCap : null;
  const convertAmount = editedConvertAmount ?? (conversionMax !== null && conversionMax > 0 ? String(conversionMax) : "");
  const parsedConversionAmount = parseVndAmount(convertAmount);
  const canSubmitConversion = canPropose && conversionMax !== null && conversionMax > 0 &&
    parsedConversionAmount !== null && parsedConversionAmount >= 1 && parsedConversionAmount <= conversionMax;
  const invalidConversionAmount = conversionMax !== null && conversionMax > 0 &&
    (parsedConversionAmount === null || parsedConversionAmount < 1 || parsedConversionAmount > conversionMax);

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin", "after-sales"] }),
      queryClient.invalidateQueries({ queryKey: ["admin", "orders"] }),
      queryClient.invalidateQueries({ queryKey: ["admin", "products"] }),
    ]);
    await onChanged?.();
  };

  const submit = async () => {
    if (busy || conversionPending || !canShip) return;
    if (carrier === "") {
      setFormError("Vui lòng chọn đơn vị vận chuyển.");
      return;
    }
    if (tracking.trim() === "") {
      setFormError("Vui lòng nhập mã vận đơn.");
      return;
    }
    setBusy("ship");
    setFormError(null);
    try {
      await shipAfterSalesExchange(row.id, tenantId, {
        carrier,
        tracking_number: tracking.trim(),
      });
      await refresh();
      toast.success("Đã gửi hàng thay thế.");
      onClose();
    } catch (error: unknown) {
      console.error("[admin-after-sales] ship replacement failed", error);
      const message = getApiErrorMessage(
        error,
        "Không thể xác nhận gửi hàng thay thế.",
      );
      setFormError(message);
      toast.error(message);
    } finally {
      setBusy(null);
    }
  };

  const submitConversion = async () => {
    if (busy || proposalInFlight.current || !canSubmitConversion || parsedConversionAmount === null) return;
    proposalInFlight.current = true;
    // Preserve the attempted amount if the server returns a lower cap; never silently reduce it.
    setEditedConvertAmount(String(parsedConversionAmount));
    setBusy("convert");
    setFormError(null);
    try {
      await proposeAfterSalesConversion(
        row.id,
        parsedConversionAmount,
        tenantId,
        convertNote.trim() === "" ? undefined : convertNote.trim(),
      );
      await refresh();
      toast.success("Đã gửi đề nghị chuyển sang trả hàng và hoàn tiền.");
      onClose();
    } catch (error: unknown) {
      const message = getFieldError(error, "refund_amount_dong") ?? getApiErrorMessage(
        error,
        "Không thể gửi đề nghị chuyển hình thức.",
      );
      setFormError(message);
      toast.error(message);
      // The cap may have changed since this dialog was opened.
      await detailQuery.refetch();
    } finally {
      proposalInFlight.current = false;
      setBusy(null);
    }
  };

  return (
    <AdminFormDialog
      titleId="after-sales-replacement-title"
      title="Thông tin đổi hàng"
      description={
        <span className="flex flex-wrap items-center gap-2">
          <span>Yêu cầu {requestCode(row)}</span>
          <AfterSalesStatusBadge status={row.status} />
        </span>
      }
      onClose={onClose}
      busy={busy !== null}
      panelClassName="max-h-[90vh] max-w-2xl overflow-y-auto"
    >
      <div className="mt-4 space-y-4">
        <AfterSalesItemsTable items={row.items} showReplacement />

        <div className="rounded-lg border border-[var(--app-border)] bg-[var(--app-muted)] p-3 text-xs">
          <p className="font-semibold text-[var(--app-card-foreground)]">
            Địa chỉ nhận hàng
          </p>
          <p className="mt-1 break-words text-[var(--app-muted-foreground)]">
            {formatAddress(
              row.exchange_order?.shipping_address ?? row.shipping_address,
            )}
          </p>
        </div>

        {conversionPending ? (
          <div className="rounded-lg border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] p-3 text-xs text-[var(--app-warning)]">
            Đang chờ khách phản hồi đề nghị chuyển sang trả hàng và hoàn tiền
            {row.conversion?.proposed_amount_dong != null
              ? ` (${formatMoney(Number(row.conversion.proposed_amount_dong))})`
              : ""}
            .
          </div>
        ) : null}

        <div>
          <label
            htmlFor="after-sales-replacement-carrier"
            className="mb-1 block text-xs font-semibold text-[var(--app-card-foreground)]"
          >
            Đơn vị vận chuyển
          </label>
          <select
            id="after-sales-replacement-carrier"
            value={carrierChoice}
            onChange={(event) => {
              setCarrierChoice(event.target.value);
              setFormError(null);
            }}
            disabled={busy !== null || conversionPending || !canShip}
            className={afterSalesInputClass}
          >
            <option value="">Chọn đơn vị</option>
            {CARRIERS.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
            <option value={OTHER_CARRIER}>Khác</option>
          </select>
          {carrierChoice === OTHER_CARRIER ? (
            <input
              type="text"
              value={customCarrier}
              onChange={(event) => {
                setCustomCarrier(event.target.value);
                setFormError(null);
              }}
              disabled={busy !== null || conversionPending || !canShip}
              aria-label="Tên đơn vị vận chuyển khác"
              placeholder="Nhập tên đơn vị vận chuyển"
              className={`mt-2 ${afterSalesInputClass}`}
            />
          ) : null}
        </div>

        <div>
          <label
            htmlFor="after-sales-replacement-tracking"
            className="mb-1 block text-xs font-semibold text-[var(--app-card-foreground)]"
          >
            Mã vận đơn
          </label>
          <input
            id="after-sales-replacement-tracking"
            type="text"
            value={tracking}
            onChange={(event) => {
              setTracking(event.target.value);
              setFormError(null);
            }}
            disabled={busy !== null || conversionPending || !canShip}
            placeholder="Nhập mã vận đơn"
            className={afterSalesInputClass}
          />
        </div>

        {formError ? (
          <p role="alert" className="text-xs text-[var(--app-danger)]">
            {formError}
          </p>
        ) : null}

        <div className="flex flex-col-reverse gap-2 border-t border-[var(--app-border)] pt-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={busy !== null}
            className={afterSalesSecondaryButtonClass}
          >
            Hủy
          </button>
          {canShip ? (
            <button
              type="button"
              onClick={() => void submit()}
              disabled={busy !== null || conversionPending || !canShip}
              className={afterSalesPrimaryButtonClass}
            >
              {busy === "ship" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : null}
              Xác nhận gửi hàng
            </button>
          ) : null}
        </div>

        {canPropose ? (
          <div className="space-y-3 border-t border-[var(--app-border)] pt-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[var(--app-card-foreground)]">
                Không còn sản phẩm thay thế?
              </p>
              <button
                type="button"
                onClick={() => {
                  setConvertOpen((current) => !current);
                  setEditedConvertAmount(null);
                  setFormError(null);
                }}
                disabled={busy !== null || conversionMax === null || conversionMax === 0}
                className={afterSalesDangerButtonClass}
              >
                Đề nghị trả hàng và hoàn tiền
              </button>
            </div>
            {conversionMax === null ? (
              <p role="status" className="mt-2 text-xs text-[var(--app-muted-foreground)]">
                {detailQuery.isFetching ? "Đang xác định mức hoàn tối đa…" : "Chưa xác định được mức hoàn tối đa. Vui lòng mở lại yêu cầu để kiểm tra."}
              </p>
            ) : (
              <p className="mt-2 text-xs text-[var(--app-muted-foreground)]">
                Mức hoàn tối đa: <strong>{formatMoney(conversionMax)}</strong>
                {conversionMax === 0 ? ". Không có khoản tiền đủ điều kiện để đề nghị hoàn." : ". Tính theo hàng đã nhận và phần thanh toán còn được hoàn."}
              </p>
            )}
            {convertOpen ? (
              <div className="space-y-2 rounded-lg border border-[var(--app-border)] p-3">
                <div>
                  <label
                    htmlFor="after-sales-convert-amount"
                    className="mb-1 block text-xs font-semibold text-[var(--app-card-foreground)]"
                  >
                    Số tiền hoàn đề xuất (VND)
                  </label>
                  <input
                    id="after-sales-convert-amount"
                    type="text"
                    inputMode="numeric"
                    value={convertAmount}
                    onChange={(event) => {
                      setEditedConvertAmount(event.target.value);
                      setFormError(null);
                    }}
                    disabled={busy !== null || conversionMax === null || conversionMax === 0}
                    aria-invalid={invalidConversionAmount}
                    aria-describedby={invalidConversionAmount ? "conversion-amount-error" : undefined}
                    className={afterSalesInputClass}
                  />
                  {invalidConversionAmount ? (
                    <p id="conversion-amount-error" role="alert" className="mt-1 text-xs text-[var(--app-danger)]">Nhập số tiền từ 1 đ đến {formatMoney(conversionMax)}.</p>
                  ) : null}
                </div>
                <div>
                  <label
                    htmlFor="after-sales-convert-note"
                    className="mb-1 block text-xs font-semibold text-[var(--app-card-foreground)]"
                  >
                    Ghi chú
                  </label>
                  <textarea
                    id="after-sales-convert-note"
                    value={convertNote}
                    onChange={(event) => setConvertNote(event.target.value)}
                    rows={2}
                    disabled={busy !== null || conversionMax === null || conversionMax === 0}
                    className={afterSalesInputClass}
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => void submitConversion()}
                    disabled={busy !== null || !canSubmitConversion}
                    className={afterSalesPrimaryButtonClass}
                  >
                    {busy === "convert" ? (
                      <Loader2
                        className="h-3.5 w-3.5 animate-spin"
                        aria-hidden="true"
                      />
                    ) : null}
                    Gửi đề nghị
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </AdminFormDialog>
  );
}
