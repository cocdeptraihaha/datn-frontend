"use client";

import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Store,
} from "lucide-react";
import { AuthHeading } from "@/components/auth/auth-ui";
import { themeKeys } from "@/page-builder/theme";
import type { StoreThemeKit } from "@/page-builder/theme-kits";
import { actionPrimaryClass, actionSecondaryClass } from "./styles";
import type { CreatedStore, ThemeSetupStatus } from "./types";

type SuccessStepProps = {
  createdStore: CreatedStore;
  doneKit: StoreThemeKit;
  themeStatus: ThemeSetupStatus;
  themeError: string | null;
  onRetryTheme: () => void;
  onSkipTheme?: () => void;
  onGoAdmin: () => void;
};

export default function SuccessStep({
  createdStore,
  doneKit,
  themeStatus,
  themeError,
  onRetryTheme,
  onSkipTheme,
  onGoAdmin,
}: SuccessStepProps) {
  const themeBusy =
    themeStatus === "idle" || themeStatus === "saving" || themeStatus === "publishing";
  const themeDone = themeStatus === "done";

  return (
    <>
      <AuthHeading
        title={themeDone ? "Cửa hàng của bạn đã sẵn sàng!" : "Cửa hàng đã được tạo"}
        subtitle={
          themeDone
            ? "Giao diện ban đầu đã được áp dụng và xuất bản cho trang chủ."
            : "Bạn có thể theo dõi tiến độ thiết lập giao diện bên dưới."
        }
      />

      <div className="mt-6 space-y-4">
        <div className="rounded-2xl border border-ml-hairline bg-ml-surface-soft p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ml-ink text-ml-mint">
              <Store className="h-5 w-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="break-words text-base font-semibold text-ml-ink">
                {createdStore.storeName}
              </p>
              <a
                href={createdStore.storeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-0.5 block break-all text-[13px] text-ml-slate underline decoration-ml-hairline underline-offset-4 transition-colors hover:text-ml-ink"
              >
                {createdStore.storeUrl.replace(/^https?:\/\//, "")}
              </a>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-dashed border-ml-hairline pt-3 text-xs text-ml-slate">
            <span>Giao diện: {doneKit.name}</span>
            <span aria-hidden="true">·</span>
            <span className="flex items-center gap-1.5" aria-hidden="true">
              {themeKeys.map((key) => (
                <span
                  key={key}
                  className="h-3.5 w-3.5 rounded-full border border-ml-hairline"
                  style={{ backgroundColor: doneKit.palette[key] }}
                />
              ))}
            </span>
          </div>
        </div>

        {themeBusy ? (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-2 rounded-xl border border-ml-hairline bg-ml-canvas px-4 py-3 text-sm text-ml-slate"
          >
            <Loader2
              className="h-4 w-4 shrink-0 animate-spin text-ml-ink"
              aria-hidden
            />
            {themeStatus === "publishing"
              ? "Đang xuất bản trang chủ..."
              : "Đang lưu giao diện ban đầu cho trang chủ..."}
          </div>
        ) : null}

        {themeDone ? (
          <div className="flex items-start gap-2 rounded-xl border border-ml-hairline bg-ml-canvas px-4 py-3 text-sm text-ml-ink">
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0 text-ml-mint-deep"
              aria-hidden
            />
            <span>
              Đã áp dụng giao diện <strong>{doneKit.name}</strong> và xuất bản trang chủ.
              Bạn có thể đổi giao diện bất cứ lúc nào trong trình chỉnh sửa trang chủ.
            </span>
          </div>
        ) : null}

        {themeStatus === "error" ? (
          <div
            role="alert"
            className="space-y-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
          >
            <span className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>{themeError ?? "Không hoàn tất được giao diện trang chủ."}</span>
            </span>
            {createdStore.tenantId ? (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onRetryTheme}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-rose-200 bg-white px-4 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-offset-2 sm:min-h-10"
                >
                  <Loader2
                    className={`h-3.5 w-3.5 ${themeBusy ? "animate-spin" : "hidden"}`}
                    aria-hidden
                  />
                  Thử lại thiết lập giao diện
                </button>
                {onSkipTheme ? (
                  <button
                    type="button"
                    onClick={onSkipTheme}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-rose-200 bg-white px-4 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-offset-2 sm:min-h-10"
                  >
                    Bỏ qua và chọn gói
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="grid gap-3 pt-1 sm:grid-cols-2">
          <a
            href={createdStore.storeUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-disabled={themeBusy || undefined}
            onClick={(event) => {
              if (themeBusy) {
                event.preventDefault();
              }
            }}
            className={`${actionPrimaryClass} ${
              themeBusy ? "pointer-events-none opacity-60" : ""
            }`}
          >
            Mở cửa hàng
            <ExternalLink className="h-4 w-4" aria-hidden />
          </a>
          <button
            type="button"
            onClick={onGoAdmin}
            disabled={themeBusy}
            className={actionSecondaryClass}
          >
            Vào trang quản trị
            <ArrowRight className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </div>
    </>
  );
}
