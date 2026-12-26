"use client";

import { useId } from "react";
import type { UseFormReturn } from "react-hook-form";
import { useQuery } from "@tanstack/react-query";
import {
  Check,
  Copy,
  Loader2,
  RefreshCw,
  Sparkles,
  Wand2,
  X,
} from "lucide-react";
import { getAiSettings } from "@/lib/aiAssistant";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { ProductFormValues } from "@/lib/product-form-schema";
import type { ProductCategory } from "./types";
import {
  DESCRIPTION_AI_LENGTH_OPTIONS,
  DESCRIPTION_AI_LIMITS,
  DESCRIPTION_AI_STYLE_OPTIONS,
  isDescriptionAssistantEnabled,
  type DescriptionAssistantMode,
} from "./description-assistant";
import { useDescriptionAssistant } from "./useDescriptionAssistant";
import AiMessageText from "@/features/ai/AiMessageText";

const PRIMARY_BUTTON_CLASS =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--app-primary)] px-4 py-2 text-sm font-medium text-[var(--app-primary-foreground)] shadow-sm transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-50";

const SECONDARY_BUTTON_CLASS =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-3.5 py-2 text-sm font-medium text-[var(--app-card-foreground)] transition-colors hover:bg-[var(--app-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-50";

function DescriptionAssistantPanel({
  form,
  categories,
  mode,
  tenantId,
}: {
  form: UseFormReturn<ProductFormValues>;
  categories: readonly ProductCategory[];
  mode: DescriptionAssistantMode;
  tenantId: string;
}) {
  const assistant = useDescriptionAssistant({ form, categories, mode, tenantId });
  const baseId = useId();
  const panelId = `${baseId}-panel`;
  const instructionsId = `${baseId}-instructions`;

  const {
    open,
    openPanel,
    closePanel,
    style,
    setStyle,
    length,
    setLength,
    instructions,
    setInstructions,
    preview,
    generating,
    error,
    applied,
    copyState,
    generate,
    applyPreview,
    copyPreview,
  } = assistant;

  return (
    <div className="space-y-2">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-[var(--app-muted-foreground)]">
          Gợi ý nội dung mô tả từ thông tin sản phẩm đang nhập.
        </p>
        <button
          type="button"
          onClick={open ? closePanel : openPanel}
          aria-expanded={open}
          aria-controls={panelId}
          className={cn(
            "inline-flex w-full items-center justify-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] sm:w-auto",
            open
              ? "border-[var(--app-primary)] bg-[var(--app-primary)] text-[var(--app-primary-foreground)] shadow-sm"
              : "border-[var(--app-border)] bg-[var(--app-card)] text-[var(--app-card-foreground)] hover:border-[var(--app-focus)] hover:text-[var(--app-primary)]",
          )}
        >
          <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
          Viết bằng AI
        </button>
      </div>

      {open ? (
        <section
          id={panelId}
          aria-label="Viết mô tả bằng AI"
          className="space-y-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] p-4 shadow-sm"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-2">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--app-primary)] text-[var(--app-primary-foreground)]">
                <Wand2 className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-[var(--app-card-foreground)]">
                  Viết mô tả bằng AI
                </h3>
                <p className="mt-0.5 text-xs leading-relaxed text-[var(--app-muted-foreground)]">
                  AI dùng tên, thương hiệu, danh mục, thông số, biến thể và mô tả hiện có trên
                  form để gợi ý nội dung.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={closePanel}
              aria-label="Đóng trợ lý viết mô tả"
              className="rounded-lg p-1.5 text-[var(--app-muted-foreground)] transition-colors hover:bg-[var(--app-muted)] hover:text-[var(--app-card-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <fieldset>
              <legend className="mb-1.5 text-xs font-semibold uppercase text-[var(--app-muted-foreground)]">
                Văn phong
              </legend>
              <div className="grid grid-cols-3 gap-2">
                {DESCRIPTION_AI_STYLE_OPTIONS.map((option) => {
                  const selected = style === option.value;
                  return (
                    <label
                      key={option.value}
                      className={cn(
                        "flex cursor-pointer items-center justify-center rounded-lg border px-1.5 py-2 text-center text-[11px] font-medium transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[var(--app-focus)] sm:px-2 sm:text-xs",
                        selected
                          ? "border-transparent bg-[var(--app-primary)] text-[var(--app-primary-foreground)] shadow-sm"
                          : "border-[var(--app-border)] bg-[var(--app-card)] text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)]",
                      )}
                    >
                      <input
                        type="radio"
                        name={`${baseId}-style`}
                        value={option.value}
                        checked={selected}
                        onChange={() => setStyle(option.value)}
                        className="sr-only"
                      />
                      {option.label}
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <fieldset>
              <legend className="mb-1.5 text-xs font-semibold uppercase text-[var(--app-muted-foreground)]">
                Độ dài
              </legend>
              <div className="grid grid-cols-3 gap-2">
                {DESCRIPTION_AI_LENGTH_OPTIONS.map((option) => {
                  const selected = length === option.value;
                  return (
                    <label
                      key={option.value}
                      className={cn(
                        "flex cursor-pointer items-center justify-center rounded-lg border px-1.5 py-2 text-center text-[11px] font-medium transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[var(--app-focus)] sm:px-2 sm:text-xs",
                        selected
                          ? "border-transparent bg-[var(--app-primary)] text-[var(--app-primary-foreground)] shadow-sm"
                          : "border-[var(--app-border)] bg-[var(--app-card)] text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)]",
                      )}
                    >
                      <input
                        type="radio"
                        name={`${baseId}-length`}
                        value={option.value}
                        checked={selected}
                        onChange={() => setLength(option.value)}
                        className="sr-only"
                      />
                      {option.label}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          </div>

          <div>
            <label
              htmlFor={instructionsId}
              className="mb-1 block text-xs font-semibold uppercase text-[var(--app-muted-foreground)]"
            >
              Yêu cầu thêm{" "}
              <span className="font-normal normal-case">(không bắt buộc)</span>
            </label>
            <Textarea
              id={instructionsId}
              variant="adminField"
              rows={2}
              value={instructions}
              maxLength={DESCRIPTION_AI_LIMITS.instructions}
              onChange={(event) => setInstructions(event.target.value)}
              placeholder="Ví dụ: nhấn mạnh chất liệu an toàn, giọng gần gũi, tránh từ ngữ kỹ thuật..."
              className="min-h-[72px] resize-y"
            />
            <div className="mt-1 flex items-center justify-between gap-2 text-xs text-[var(--app-muted-foreground)]">
              <span>Tối đa {DESCRIPTION_AI_LIMITS.instructions} ký tự.</span>
              <span>
                {instructions.length}/{DESCRIPTION_AI_LIMITS.instructions}
              </span>
            </div>
          </div>

          {error ? (
            <p
              role="alert"
              className="rounded-lg border border-[var(--app-border)] bg-[var(--app-muted)] px-3 py-2 text-sm text-[var(--app-danger)]"
            >
              {error}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void generate()}
              disabled={generating}
              className={cn(PRIMARY_BUTTON_CLASS, "w-full sm:w-auto")}
            >
              {generating ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : preview ? (
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              )}
              {generating ? "Đang viết mô tả..." : preview ? "Tạo lại" : "Tạo mô tả"}
            </button>
          </div>

          {preview ? (
            <div className="space-y-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-muted)] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-[var(--app-card-foreground)]">
                  Bản xem trước
                </h4>
                <span className="rounded-full border border-[var(--app-border)] bg-[var(--app-card)] px-2 py-0.5 text-[11px] font-medium text-[var(--app-muted-foreground)]">
                  Chưa lưu
                </span>
              </div>
              <AiMessageText text={preview} className="text-sm leading-relaxed text-[var(--app-card-foreground)]" />
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                <button
                  type="button"
                  onClick={() => void copyPreview()}
                  className={cn(SECONDARY_BUTTON_CLASS, "w-full sm:w-auto")}
                >
                  {copyState === "copied" ? (
                    <Check className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Copy className="h-4 w-4" aria-hidden="true" />
                  )}
                  {copyState === "copied" ? "Đã sao chép" : "Sao chép"}
                </button>
                <button
                  type="button"
                  onClick={applyPreview}
                  className={cn(PRIMARY_BUTTON_CLASS, "w-full sm:w-auto")}
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  Áp dụng vào mô tả
                </button>
              </div>
              {copyState === "error" ? (
                <p role="alert" className="text-xs text-[var(--app-danger)]">
                  Không thể sao chép tự động. Vui lòng chọn nội dung và sao chép thủ công.
                </p>
              ) : null}
              {applied ? (
                <p
                  role="status"
                  className="text-xs font-medium text-[var(--app-card-foreground)]"
                >
                  Đã điền vào ô mô tả. Sản phẩm chưa được lưu.
                </p>
              ) : null}
            </div>
          ) : null}

          <p className="text-xs leading-relaxed text-[var(--app-muted-foreground)]">
            Nội dung chỉ được điền vào form khi bạn bấm “Áp dụng vào mô tả”. Hệ thống không tự
            động lưu hoặc xuất bản sản phẩm.
          </p>
        </section>
      ) : null}
    </div>
  );
}

export default function ProductDescriptionAssistant({
  form,
  categories,
  mode,
}: {
  form: UseFormReturn<ProductFormValues>;
  categories: readonly ProductCategory[];
  mode: DescriptionAssistantMode;
}) {
  const { tenantId, can, loading: accessLoading } = useAdminAccess();
  const requiredPermission = mode === "create" ? "products.create" : "products.update";
  const hasPermission = Boolean(tenantId) && !accessLoading && can(requiredPermission);

  const settingsQuery = useQuery({
    queryKey: ["admin-ai-settings", tenantId],
    queryFn: () => getAiSettings(tenantId ?? ""),
    enabled: hasPermission && Boolean(tenantId),
    retry: false,
    staleTime: 60_000,
  });

  if (hasPermission && settingsQuery.data?.plan_features?.ai_admin === false) {
    return <p className="text-xs text-[var(--app-muted-foreground)]">Viết mô tả bằng AI không thuộc gói cước hiện tại.</p>;
  }
  const enabled =
    hasPermission && isDescriptionAssistantEnabled(settingsQuery.data, hasPermission);
  if (!enabled || !tenantId) return null;

  return (
    <DescriptionAssistantPanel
      key={`${tenantId}:${mode}`}
      form={form}
      categories={categories}
      mode={mode}
      tenantId={tenantId}
    />
  );
}
