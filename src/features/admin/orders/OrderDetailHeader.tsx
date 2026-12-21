"use client";

import { ArrowLeft } from "lucide-react";
import type { CodEvidenceKind } from "@/lib/payment-form-schema";
import {
  OrderDetailFinancialBadge,
  OrderDetailFulfillmentBadge,
  OrderDetailStatusBadge,
} from "./OrderDetailBadges";

export default function OrderDetailHeader({
  typedOrder,
  identifier,
  allowedActions,
  isUpdating,
  returnPanelOpen,
  onBack,
  onUpdateStatus,
  onOpenCod,
  onRefused,
  onToggleReturn,
}: {
  typedOrder: Record<string, unknown>;
  identifier: string | string[] | undefined;
  allowedActions: string[];
  isUpdating: boolean;
  returnPanelOpen: boolean;
  onBack: () => void;
  onUpdateStatus: (updates: {
    status?: string;
    fulfillment_status?: string;
  }) => void;
  onOpenCod: (kind: CodEvidenceKind) => void;
  onRefused: () => void;
  onToggleReturn: () => void;
}) {
  return (
    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
      <div className="flex items-center gap-4">
        <button
          onClick={onBack}
          className="p-2 hover:bg-[var(--app-muted)] rounded-full transition-colors"
        >
          <ArrowLeft className="w-5 h-5 text-[var(--app-muted-foreground)]" />
        </button>
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-[26px] font-semibold tracking-tight text-[var(--app-card-foreground)]">
              Order #
              {(typedOrder.order_number as string) || identifier}
            </h1>
          </div>
          <div className="flex items-center gap-3 mt-2">
            <span className="text-sm font-medium text-[var(--app-muted-foreground)]">
              Status:
            </span>
            <OrderDetailStatusBadge status={typedOrder.status as string} />
            <span className="text-sm font-medium text-[var(--app-muted-foreground)] ml-2">
              Payment:
            </span>
            <OrderDetailFinancialBadge
              status={typedOrder.financial_status as string}
            />
            <span className="text-sm font-medium text-[var(--app-muted-foreground)] ml-2">
              Fulfillment:
            </span>
            <OrderDetailFulfillmentBadge
              status={typedOrder.fulfillment_status as string}
            />
          </div>
          <p className="text-sm text-[var(--app-muted-foreground)] mt-1">
            Placed on{" "}
            {new Date(typedOrder.created_at as string).toLocaleString()}
          </p>
        </div>
      </div>

      {/* Actions — driven by the backend's allowed_actions so the UI never
          offers a transition (or a bare "mark paid") the API would reject. */}
      <div className="flex flex-wrap gap-2 justify-end">
        {isUpdating ? (
          <span
            role="status"
            className="self-center text-sm font-medium text-[var(--app-muted-foreground)]"
          >
            Đang lưu...
          </span>
        ) : null}
        {allowedActions.includes("confirm") && (
          <button
            disabled={isUpdating}
            onClick={() => onUpdateStatus({ status: "confirmed" })}
            className="px-4 py-2 bg-[var(--app-primary)] text-[var(--app-primary-foreground)] rounded-md text-sm font-medium hover:bg-[var(--app-primary-hover)] transition-colors"
          >
            Confirm Order
          </button>
        )}
        {allowedActions.includes("complete") && (
          <button
            disabled={isUpdating}
            onClick={() => onUpdateStatus({ status: "completed" })}
            className="px-4 py-2 bg-[var(--app-primary)] text-[var(--app-primary-foreground)] rounded-md text-sm font-medium hover:bg-[var(--app-primary-hover)] transition-colors"
          >
            Mark Completed
          </button>
        )}
        {allowedActions.includes("cancel") && (
          <button
            disabled={isUpdating}
            onClick={() => onUpdateStatus({ status: "cancelled" })}
            className="px-4 py-2 bg-[var(--app-card)] border border-[var(--app-danger-border)] text-[var(--app-danger)] rounded-md text-sm font-medium hover:bg-[var(--app-danger-bg)] transition-colors"
          >
            Cancel Order
          </button>
        )}
        {allowedActions.includes("dispatch") && (
          <button
            disabled={isUpdating}
            onClick={() =>
              onUpdateStatus({ fulfillment_status: "fulfilled" })
            }
            className="px-4 py-2 bg-[var(--app-primary)] text-[var(--app-primary-foreground)] rounded-md text-sm font-medium hover:bg-[var(--app-primary-hover)] transition-colors"
          >
            Bắt đầu giao hàng
          </button>
        )}
        {allowedActions.includes("mark_delivered") && (
          <button
            disabled={isUpdating}
            onClick={() =>
              onUpdateStatus({ fulfillment_status: "delivered" })
            }
            className="px-4 py-2 bg-[var(--app-primary)] text-[var(--app-primary-foreground)] rounded-md text-sm font-medium hover:bg-[var(--app-primary-hover)] transition-colors"
          >
            Xác nhận đã giao
          </button>
        )}
        {allowedActions.includes("record_cod_collection") && (
          <button
            disabled={isUpdating}
            onClick={() => onOpenCod("collection")}
            className="px-4 py-2 bg-[var(--app-card)] border border-[var(--app-input)] text-[var(--app-card-foreground)] rounded-md text-sm font-medium hover:bg-[var(--app-muted)] transition-colors"
          >
            Đã thu tiền từ khách
          </button>
        )}
        {allowedActions.includes("record_cod_remittance") && (
          <button
            disabled={isUpdating}
            onClick={() => onOpenCod("remittance")}
            className="px-4 py-2 bg-[var(--app-primary)] text-[var(--app-primary-foreground)] rounded-md text-sm font-medium hover:bg-[var(--app-primary-hover)] transition-colors"
          >
            Shop đã nhận tiền
          </button>
        )}
        {allowedActions.includes("cancel") &&
          ["unfulfilled", "shipped"].includes(
            typedOrder.fulfillment_status as string,
          ) &&
          typedOrder.status === "confirmed" && (
            <button
              disabled={isUpdating}
              onClick={onRefused}
              className="px-4 py-2 bg-[var(--app-card)] border border-[var(--app-danger-border)] text-[var(--app-danger)] rounded-md text-sm font-medium hover:bg-[var(--app-danger-bg)] transition-colors"
            >
              Report Refused (Báo Bom Hàng)
            </button>
          )}
        {allowedActions.includes("return_to_inventory") && (
          <button
            type="button"
            disabled={isUpdating}
            aria-expanded={returnPanelOpen}
            onClick={onToggleReturn}
            className="px-4 py-2 bg-[var(--app-primary)] text-[var(--app-primary-foreground)] rounded-md text-sm font-medium hover:bg-[var(--app-primary-hover)] transition-colors"
          >
            Trả hàng về kho
          </button>
        )}
      </div>
    </div>
  );
}
