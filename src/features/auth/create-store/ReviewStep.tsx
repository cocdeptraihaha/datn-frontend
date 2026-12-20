"use client";

import type { FormEvent } from "react";
import { ArrowLeft, ArrowRight, Loader2 } from "lucide-react";
import { AuthHeading } from "@/components/auth/auth-ui";
import ThemeKitPreview from "@/page-builder/theme-kit-preview";
import { themeKeyLabels, themeKeys } from "@/page-builder/theme";
import type { StoreThemeKit } from "@/page-builder/theme-kits";
import { primaryButtonClass, secondaryButtonClass } from "./styles";

type ReviewStepProps = {
  storeNameValue: string;
  fullPreviewUrl: string;
  selectedKit: StoreThemeKit;
  previewStoreName: string;
  submitError: string | null;
  creating: boolean;
  onEditInfo: () => void;
  onEditTheme: () => void;
  onBackTheme: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
};

export default function ReviewStep({
  storeNameValue,
  fullPreviewUrl,
  selectedKit,
  previewStoreName,
  submitError,
  creating,
  onEditInfo,
  onEditTheme,
  onBackTheme,
  onSubmit,
}: ReviewStepProps) {
  return (
    <>
      <AuthHeading
        title="Xem lại thông tin cửa hàng"
        subtitle="Kiểm tra tên, địa chỉ và giao diện trước khi tạo cửa hàng."
      />
      <form className="mt-6 space-y-4" noValidate onSubmit={onSubmit}>
        <section
          aria-label="Thông tin cửa hàng"
          className="rounded-2xl border border-ml-hairline p-4 sm:p-5"
        >
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-sm font-semibold text-ml-ink">Thông tin cửa hàng</h2>
            <button
              type="button"
              onClick={onEditInfo}
              disabled={creating}
              className="rounded-md text-xs font-medium text-ml-ink underline decoration-ml-hairline underline-offset-4 hover:decoration-ml-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ml-mint focus-visible:ring-offset-2 disabled:opacity-50"
            >
              Sửa
            </button>
          </div>
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            <div className="min-w-0">
              <dt className="text-xs text-ml-slate">Tên cửa hàng</dt>
              <dd className="mt-0.5 break-words font-medium text-ml-ink">
                {storeNameValue.trim()}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs text-ml-slate">Địa chỉ cửa hàng</dt>
              <dd className="mt-0.5 break-all font-mono text-[13px] text-ml-ink">
                {fullPreviewUrl}
              </dd>
            </div>
          </dl>
        </section>

        <section
          aria-label="Giao diện cửa hàng"
          className="rounded-2xl border border-ml-hairline p-4 sm:p-5"
        >
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-sm font-semibold text-ml-ink">Giao diện ban đầu</h2>
            <button
              type="button"
              onClick={onEditTheme}
              disabled={creating}
              className="rounded-md text-xs font-medium text-ml-ink underline decoration-ml-hairline underline-offset-4 hover:decoration-ml-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ml-mint focus-visible:ring-offset-2 disabled:opacity-50"
            >
              Đổi giao diện
            </button>
          </div>
          <div className="mt-3 grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div className="min-w-0 space-y-2">
              <p className="text-sm font-semibold text-ml-ink">{selectedKit.name}</p>
              <p className="text-[13px] leading-[1.5] text-ml-slate">
                {selectedKit.description}
              </p>
              <ul className="grid grid-cols-1 gap-1.5 text-[11px] text-ml-slate">
                {themeKeys.map((key) => (
                  <li key={key} className="flex items-center gap-2">
                    <span
                      className="h-3.5 w-3.5 shrink-0 rounded-full border border-ml-hairline"
                      style={{ backgroundColor: selectedKit.palette[key] }}
                    />
                    <span className="min-w-0 break-words">
                      {themeKeyLabels[key]}: {selectedKit.palette[key].toUpperCase()}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <ThemeKitPreview
              kit={selectedKit}
              storeName={previewStoreName}
              storeUrl={fullPreviewUrl}
            />
          </div>
        </section>

        <div className="rounded-xl border border-ml-hairline bg-ml-surface-soft px-4 py-3 text-[13px] leading-[1.5] text-ml-slate">
          Sau khi tạo, trang chủ sẽ được lưu và xuất bản với giao diện{" "}
          <strong className="font-medium text-ml-ink">{selectedKit.name}</strong>. Bạn có
          thể chỉnh sửa lại nội dung và bảng màu trong trình chỉnh sửa trang chủ.
        </div>

        <div className="rounded-xl border border-ml-hairline bg-ml-canvas px-4 py-3 text-[13px] leading-[1.5] text-ml-slate">
          Nếu tài khoản đủ điều kiện dùng thử, thời gian dùng thử sẽ bắt đầu ngay khi
          bạn gửi tạo cửa hàng, kể cả khi cần chỉnh sửa lại thông tin cửa hàng. Tài
          khoản đã dùng thử sẽ không được cấp thêm thời gian dùng thử.
        </div>

        {submitError ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
          >
            {submitError}
          </div>
        ) : null}

        <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:justify-between">
          <button
            type="button"
            onClick={onBackTheme}
            disabled={creating}
            className={secondaryButtonClass}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Quay lại giao diện
          </button>
          <button
            type="submit"
            disabled={creating}
            aria-busy={creating || undefined}
            className={primaryButtonClass}
          >
            {creating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                Đang tạo cửa hàng...
              </>
            ) : (
              <>
                Tạo cửa hàng ngay
                <ArrowRight className="h-4 w-4" aria-hidden />
              </>
            )}
          </button>
        </div>
      </form>
    </>
  );
}
