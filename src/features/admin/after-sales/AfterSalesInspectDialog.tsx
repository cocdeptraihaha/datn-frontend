"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import AdminFormDialog from "@/components/admin/AdminFormDialog";
import { getApiErrorMessage } from "@/components/admin/paymentOperations";
import {
  isReturnRefundType,
  itemDisplayLabel,
  requestCode,
} from "./after-sales-utils";
import { inspectAfterSalesRequest } from "./api";
import {
  AfterSalesItemsTable,
  AfterSalesStatusBadge,
  afterSalesInputClass,
  afterSalesPrimaryButtonClass,
  afterSalesSecondaryButtonClass,
} from "./AfterSalesShared";
import { useAfterSalesDetail } from "./useAfterSalesDetail";
import type { AfterSalesRequestRow } from "./types";

export default function AfterSalesInspectDialog({
  tenantId,
  request,
  canRestock,
  onClose,
  onChanged,
}: {
  tenantId: string;
  request: AfterSalesRequestRow;
  canRestock: boolean;
  onClose: () => void;
  onChanged?: () => void | Promise<void>;
}) {
  const queryClient = useQueryClient();
  const detailQuery = useAfterSalesDetail(tenantId, request.id);
  const row = detailQuery.data ?? request;
  const items = useMemo(() => row.items ?? [], [row.items]);

  const [received, setReceived] = useState<Record<string, string>>({});
  const [restock, setRestock] = useState<Record<string, boolean>>({});
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const initializedRef = useRef("");

  const signature = items
    .map((item) => `${String(item.order_item_id)}:${item.quantity}`)
    .join("|");

  useEffect(() => {
    if (signature === initializedRef.current) return;
    initializedRef.current = signature;
    const next: Record<string, string> = {};
    for (const item of items) {
      next[String(item.order_item_id)] = String(item.quantity ?? 0);
    }
    setReceived(next);
  }, [signature, items]);

  const validation = (() => {
    let invalidQuantity = false;
    let mismatch = false;
    let nonRestocked = false;
    let totalReceived = 0;
    for (const item of items) {
      const key = String(item.order_item_id);
      const raw = (received[key] ?? "").trim();
      const quantity = Number(raw);
      const requested = Number(item.quantity ?? 0);
      if (
        raw === "" ||
        !Number.isInteger(quantity) ||
        quantity < 0 ||
        quantity > requested
      ) {
        invalidQuantity = true;
        break;
      }
      totalReceived += quantity;
      if (quantity !== requested) mismatch = true;
      if (quantity > 0 && !restock[key]) nonRestocked = true;
    }
    if (invalidQuantity) return "Số lượng nhận không hợp lệ.";
    if (
      isReturnRefundType(row.type) &&
      items.length > 0 &&
      totalReceived <= 0
    ) {
      return "Cần nhận ít nhất một sản phẩm để tiếp tục.";
    }
    if ((mismatch || nonRestocked) && note.trim() === "") {
      return "Vui lòng ghi chú kiểm hàng khi số lượng nhận khác yêu cầu hoặc hàng không nhập lại kho.";
    }
    return null;
  })();

  const submit = async () => {
    if (busy) return;
    if (validation) {
      setFormError(validation);
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      await inspectAfterSalesRequest(row.id, tenantId, {
        lines: items.map((item) => {
          const key = String(item.order_item_id);
          const quantity = Number(received[key] ?? 0);
          return {
            order_item_id: item.order_item_id,
            received_quantity: quantity,
            restock: canRestock && quantity > 0 && Boolean(restock[key]),
          };
        }),
        ...(note.trim() !== "" ? { inspection_note: note.trim() } : {}),
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", "after-sales"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "orders"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "products"] }),
        queryClient.invalidateQueries({
          queryKey: ["admin", "inventory/levels"],
        }),
      ]);
      await onChanged?.();
      toast.success("Đã kiểm hàng và cập nhật yêu cầu.");
      onClose();
    } catch (error: unknown) {
      console.error("[admin-after-sales] inspect failed", error);
      const message = getApiErrorMessage(
        error,
        "Không thể xác nhận kiểm hàng.",
      );
      setFormError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminFormDialog
      titleId="after-sales-inspect-title"
      title="Xác nhận nhận hàng trả về"
      description={
        <span className="flex flex-wrap items-center gap-2">
          <span>Yêu cầu {requestCode(row)}</span>
          <AfterSalesStatusBadge status={row.status} />
        </span>
      }
      onClose={onClose}
      busy={busy}
      panelClassName="max-h-[90vh] max-w-2xl overflow-y-auto"
    >
      <div className="mt-4 space-y-4">
        {row.return_carrier || row.return_tracking_number ? (
          <div className="rounded-lg border border-[var(--app-border)] bg-[var(--app-muted)] p-3 text-xs text-[var(--app-muted-foreground)]">
            <p className="font-semibold text-[var(--app-card-foreground)]">
              Thông tin vận chuyển trả hàng
            </p>
            {row.return_carrier ? (
              <p className="mt-1">Đơn vị vận chuyển: {row.return_carrier}</p>
            ) : null}
            {row.return_tracking_number ? (
              <p>Mã vận đơn: {row.return_tracking_number}</p>
            ) : null}
          </div>
        ) : null}

        <AfterSalesItemsTable
          items={items}
          showReplacement={false}
          showReceived={false}
        />

        <div className="space-y-2">
          <p className="text-xs font-semibold text-[var(--app-card-foreground)]">
            Số lượng thực nhận và nhập lại kho
          </p>
          {items.map((item) => {
            const key = String(item.order_item_id);
            const name = itemDisplayLabel(item);
            const requested = Number(item.quantity ?? 0);
            const quantity = Number(received[key] ?? 0);
            return (
              <div
                key={key}
                className="flex flex-col gap-2 rounded-lg border border-[var(--app-border)] p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 text-xs">
                  <p className="font-semibold text-[var(--app-card-foreground)]">
                    {name}
                  </p>
                  <p className="text-[var(--app-muted-foreground)]">
                    SL yêu cầu: {requested}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex items-center gap-2 text-xs text-[var(--app-card-foreground)]">
                    <span>SL nhận</span>
                    <input
                      type="number"
                      min={0}
                      max={requested}
                      step={1}
                      value={received[key] ?? ""}
                      disabled={busy}
                      aria-label={`SL nhận ${name}`}
                      onChange={(event) => {
                        setReceived((current) => ({
                          ...current,
                          [key]: event.target.value,
                        }));
                        setFormError(null);
                      }}
                      className="w-20 rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-2 py-1.5 text-right text-sm text-[var(--app-card-foreground)] focus:border-[var(--app-focus)] focus:outline-none focus:ring-2 focus:ring-[var(--app-focus)] disabled:opacity-60"
                    />
                  </label>
                  <label className="flex items-center gap-1.5 text-xs text-[var(--app-card-foreground)]">
                    <input
                      type="checkbox"
                      checked={Boolean(restock[key])}
                      disabled={busy || quantity <= 0 || !canRestock}
                      aria-label={`Nhập lại kho ${name}`}
                      onChange={(event) =>
                        setRestock((current) => ({
                          ...current,
                          [key]: event.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-[var(--app-primary)]"
                    />
                    Nhập lại kho
                  </label>
                </div>
              </div>
            );
          })}
          {!canRestock ? (
            <p className="text-[11px] text-[var(--app-muted-foreground)]">
              Bạn không có quyền nhập lại kho; hãy ghi chú kiểm hàng nếu có hàng
              trả về.
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="after-sales-inspection-note"
            className="mb-1 block text-xs font-semibold text-[var(--app-card-foreground)]"
          >
            Ghi chú kiểm hàng
          </label>
          <textarea
            id="after-sales-inspection-note"
            value={note}
            onChange={(event) => {
              setNote(event.target.value);
              setFormError(null);
            }}
            rows={2}
            disabled={busy}
            placeholder="Tình trạng sản phẩm trả về, sai lệch nếu có…"
            className={afterSalesInputClass}
          />
        </div>

        {formError ?? validation ? (
          <p role="alert" className="text-xs text-[var(--app-danger)]">
            {formError ?? validation}
          </p>
        ) : null}

        <div className="flex flex-col-reverse gap-2 border-t border-[var(--app-border)] pt-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className={afterSalesSecondaryButtonClass}
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={() => void submit()}
            disabled={busy}
            className={afterSalesPrimaryButtonClass}
          >
            {busy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : null}
            Xác nhận nhận hàng
          </button>
        </div>
      </div>
    </AdminFormDialog>
  );
}
