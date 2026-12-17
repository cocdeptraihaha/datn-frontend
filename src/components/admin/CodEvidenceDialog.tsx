"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { ModalOverlay } from "@/components/ui/ModalOverlay";
import FormFieldError from "@/components/admin/FormFieldError";
import {
  buildCodEvidencePayload,
  codEvidenceSchema,
  formatCodAmountInput,
  mapCodApiErrors,
  type CodEvidenceFormValues,
  type CodEvidenceKind,
} from "@/lib/payment-form-schema";

export type CodEvidenceConfirmPayload = {
  reference: string | null;
  amountDong: number;
};

const COPY: Record<
  CodEvidenceKind,
  { title: string; description: string; referenceLabel: string; amountLabel: string }
> = {
  collection: {
    title: "Ghi nhận khách đã trả tiền",
    description:
      "Khách trả tiền cho shipper. Sự kiện này chỉ ghi bằng chứng, chưa đánh dấu đơn đã thanh toán.",
    referenceLabel: "Mã/biên nhận shipper đã thu tiền (có thể để trống)",
    amountLabel: "Số tiền khách đã trả (VND)",
  },
  remittance: {
    title: "Ghi nhận shop đã nhận tiền",
    description:
      "Shop đã nhận tiền từ shipper. Sự kiện này đánh dấu đơn đã thanh toán.",
    referenceLabel: "Mã chứng từ shop đã nhận tiền (có thể để trống)",
    amountLabel: "Số tiền shop đã nhận (VND)",
  },
};

/**
 * Shared evidence dialog for the two separate COD money events (customer ->
 * courier collection, courier -> shop remittance). Replaces the duplicated
 * `window.prompt` flow so the amount and reference are validated inline and a
 * 422 keeps the dialog open with the entered values.
 */
export default function CodEvidenceDialog({
  kind,
  defaultAmountDong,
  onClose,
  onConfirm,
}: {
  kind: CodEvidenceKind;
  defaultAmountDong: number;
  onClose: () => void;
  onConfirm: (payload: CodEvidenceConfirmPayload) => Promise<void>;
}) {
  const copy = COPY[kind];
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<CodEvidenceFormValues>({
    resolver: zodResolver(codEvidenceSchema),
    defaultValues: {
      reference: "",
      amount: formatCodAmountInput(defaultAmountDong),
    },
    mode: "onTouched",
  });

  const onSubmit = async (values: CodEvidenceFormValues) => {
    if (submitting) return;
    setSubmitting(true);

    const payload = buildCodEvidencePayload(values);
    try {
      await onConfirm(payload);
      onClose();
    } catch (error: unknown) {
      const data = (
        error as {
          response?: {
            data?: { message?: string; errors?: Record<string, string[] | string> };
          };
        }
      ).response?.data;

      const mapped = mapCodApiErrors(data?.errors);
      if (mapped.amount) setError("amount", { type: "server", message: mapped.amount });
      if (mapped.reference) {
        setError("reference", { type: "server", message: mapped.reference });
      }

      toast.error(
        data?.message ||
          mapped.unmapped[0] ||
          (mapped.amount || mapped.reference
            ? "Vui lòng kiểm tra lại các trường được đánh dấu."
            : "Không thể ghi nhận sự kiện COD"),
      );
      setSubmitting(false);
    }
  };

  return (
    <ModalOverlay
      onClose={() => {
        if (!submitting) onClose();
      }}
      className="z-[60] bg-[var(--app-overlay)] backdrop-blur-sm"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cod-evidence-title"
        className="relative w-full max-w-md rounded-2xl border border-[var(--app-border)] bg-[var(--app-popover)] p-6 text-[var(--app-popover-foreground)] shadow-2xl"
      >
        <button
          type="button"
          onClick={() => {
            if (!submitting) onClose();
          }}
          aria-label="Đóng"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-[var(--app-muted-foreground)] hover:bg-[var(--app-muted)] hover:text-[var(--app-popover-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
        >
          <X className="h-5 w-5" />
        </button>

        <h3 id="cod-evidence-title" className="mb-1 text-lg font-bold text-[var(--app-popover-foreground)]">{copy.title}</h3>
        <p className="mb-4 text-xs text-[var(--app-muted-foreground)]">{copy.description}</p>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <div>
            <label htmlFor="cod-reference" className="mb-1 block text-xs font-bold uppercase text-[var(--app-popover-foreground)]">
              {copy.referenceLabel}
            </label>
            <input
              id="cod-reference"
              type="text"
              aria-invalid={errors.reference ? true : undefined}
              aria-describedby={errors.reference ? "cod-reference-error" : undefined}
              {...register("reference")}
              className="w-full rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-3 py-2 text-sm text-[var(--app-card-foreground)] focus:border-[var(--app-focus)] focus:outline-none focus:ring-2 focus:ring-[var(--app-focus)]"
            />
            <FormFieldError id="cod-reference-error" message={errors.reference?.message} />
          </div>

          <div>
            <label htmlFor="cod-amount" className="mb-1 block text-xs font-bold uppercase text-[var(--app-popover-foreground)]">
              {copy.amountLabel}
            </label>
            <input
              id="cod-amount"
              type="text"
              inputMode="numeric"
              aria-invalid={errors.amount ? true : undefined}
              aria-describedby={errors.amount ? "cod-amount-error" : undefined}
              {...register("amount")}
              className="w-full rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-3 py-2 text-sm font-semibold text-[var(--app-card-foreground)] focus:border-[var(--app-focus)] focus:outline-none focus:ring-2 focus:ring-[var(--app-focus)]"
            />
            <FormFieldError id="cod-amount-error" message={errors.amount?.message} />
          </div>

          <div className="flex justify-end gap-2 border-t border-[var(--app-border)] pt-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-lg px-4 py-2 text-xs font-semibold text-[var(--app-muted-foreground)] transition-colors hover:bg-[var(--app-muted)] hover:text-[var(--app-popover-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:opacity-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--app-danger)] px-4 py-2 text-xs font-semibold text-[var(--app-card)] shadow-sm transition-colors hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:opacity-50"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {submitting ? "Đang lưu..." : "Xác nhận"}
            </button>
          </div>
        </form>
      </div>
    </ModalOverlay>
  );
}
