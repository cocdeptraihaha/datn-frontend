"use client";

import type { RefObject } from "react";
import { ArrowLeft, UploadCloud } from "lucide-react";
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
  rmaFileCount,
  rmaInputRef,
  onBack,
  onUpdateStatus,
  onOpenCod,
  onRefused,
  onRmaFiles,
  onRMA,
}: {
  typedOrder: Record<string, unknown>;
  identifier: string | string[] | undefined;
  allowedActions: string[];
  rmaFileCount: number;
  rmaInputRef: RefObject<HTMLInputElement | null>;
  onBack: () => void;
  onUpdateStatus: (updates: {
    status?: string;
    fulfillment_status?: string;
  }) => void;
  onOpenCod: (kind: CodEvidenceKind) => void;
  onRefused: () => void;
  onRmaFiles: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRMA: () => void;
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
        {allowedActions.includes("confirm") && (
          <button
            onClick={() => onUpdateStatus({ status: "confirmed" })}
            className="px-4 py-2 bg-[var(--app-primary)] text-[var(--app-primary-foreground)] rounded-md text-sm font-medium hover:bg-[var(--app-primary-hover)] transition-colors"
          >
            Confirm Order
          </button>
        )}
        {allowedActions.includes("complete") && (
          <button
            onClick={() => onUpdateStatus({ status: "completed" })}
            className="px-4 py-2 bg-[var(--app-primary)] text-[var(--app-primary-foreground)] rounded-md text-sm font-medium hover:bg-[var(--app-primary-hover)] transition-colors"
          >
            Mark Completed
          </button>
        )}
        {allowedActions.includes("cancel") && (
          <button
            onClick={() => onUpdateStatus({ status: "cancelled" })}
            className="px-4 py-2 bg-[var(--app-card)] border border-[var(--app-danger-border)] text-[var(--app-danger)] rounded-md text-sm font-medium hover:bg-[var(--app-danger-bg)] transition-colors"
          >
            Cancel Order
          </button>
        )}
        {allowedActions.includes("dispatch") && (
          <button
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
            onClick={() => onOpenCod("collection")}
            className="px-4 py-2 bg-[var(--app-card)] border border-[var(--app-input)] text-[var(--app-card-foreground)] rounded-md text-sm font-medium hover:bg-[var(--app-muted)] transition-colors"
          >
            Đã thu tiền từ khách
          </button>
        )}
        {allowedActions.includes("record_cod_remittance") && (
          <button
            onClick={() => onOpenCod("remittance")}
            className="px-4 py-2 bg-[var(--app-primary)] text-[var(--app-primary-foreground)] rounded-md text-sm font-medium hover:bg-[var(--app-primary-hover)] transition-colors"
          >
            Shop đã nhận tiền
          </button>
        )}
        {["unfulfilled", "shipped"].includes(
          typedOrder.fulfillment_status as string,
        ) &&
          typedOrder.status === "confirmed" && (
            <button
              onClick={onRefused}
              className="px-4 py-2 bg-[var(--app-card)] border border-[var(--app-danger-border)] text-[var(--app-danger)] rounded-md text-sm font-medium hover:bg-[var(--app-danger-bg)] transition-colors"
            >
              Report Refused (Báo Bom Hàng)
            </button>
          )}
        {["delivered", "shipped", "fulfilled"].includes(
          typedOrder.fulfillment_status as string,
        ) && (
          <>
            <button
              type="button"
              onClick={() => rmaInputRef.current?.click()}
              className="px-4 py-2 bg-[var(--app-card)] border border-[var(--app-info-border)] text-[var(--app-info)] rounded-md text-sm font-medium hover:bg-[var(--app-info-bg)] transition-colors inline-flex items-center gap-1.5"
            >
              <UploadCloud className="w-4 h-4" />
              Ảnh minh chứng ({rmaFileCount})
            </button>
            <input
              ref={rmaInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={onRmaFiles}
              className="hidden"
            />
            <button
              onClick={onRMA}
              className="px-4 py-2 bg-[var(--app-primary)] text-[var(--app-primary-foreground)] rounded-md text-sm font-medium hover:bg-[var(--app-primary-hover)] transition-colors"
            >
              Return to Inventory (RMA)
            </button>
          </>
        )}
      </div>
    </div>
  );
}
