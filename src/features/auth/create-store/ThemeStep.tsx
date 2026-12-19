"use client";

import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { AuthHeading } from "@/components/auth/auth-ui";
import ThemeKitPreview from "@/page-builder/theme-kit-preview";
import { themeKeyLabels, themeKeys } from "@/page-builder/theme";
import {
  themeKits,
  type StoreThemeKit,
  type StoreThemeKitId,
} from "@/page-builder/theme-kits";
import { primaryButtonClass, secondaryButtonClass } from "./styles";

type ThemeStepProps = {
  selectedKitId: StoreThemeKitId;
  selectedKit: StoreThemeKit;
  previewStoreName: string;
  fullPreviewUrl: string;
  domainSuffix: string;
  creating: boolean;
  onSelectKit: (kitId: StoreThemeKitId) => void;
  onBack: () => void;
  onNext: () => void;
};

export default function ThemeStep({
  selectedKitId,
  selectedKit,
  previewStoreName,
  fullPreviewUrl,
  domainSuffix,
  creating,
  onSelectKit,
  onBack,
  onNext,
}: ThemeStepProps) {
  return (
    <>
      <AuthHeading
        title="Chọn giao diện ban đầu"
        subtitle="Bạn có thể đổi lại bất cứ lúc nào trong trình chỉnh sửa trang chủ."
      />
      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
        <div className="min-w-0 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-ml-ink">Bộ giao diện</h2>
            <span className="text-xs text-ml-slate">Chọn 1 trong 3</span>
          </div>
          <div role="radiogroup" aria-label="Chọn bộ giao diện" className="space-y-3">
            {themeKits.map((kit) => {
              const active = selectedKitId === kit.id;
              return (
                <div key={kit.id} className="relative">
                  <input
                    id={`theme-kit-${kit.id}`}
                    type="radio"
                    name="theme-kit"
                    value={kit.id}
                    checked={active}
                    disabled={creating}
                    onChange={() => onSelectKit(kit.id)}
                    className="peer sr-only"
                  />
                  <label
                    htmlFor={`theme-kit-${kit.id}`}
                    className={`flex cursor-pointer flex-col gap-2 rounded-2xl border p-4 transition-colors peer-checked:border-ml-ink peer-checked:bg-ml-surface peer-checked:ring-2 peer-checked:ring-ml-ink peer-focus-visible:ring-2 peer-focus-visible:ring-ml-mint peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-ml-canvas ${
                      active
                        ? "border-ml-ink bg-ml-surface"
                        : "border-ml-hairline bg-ml-canvas hover:border-ml-ink/40"
                    }`}
                  >
                    <span className="flex items-start justify-between gap-3">
                      <span className="min-w-0">
                        <span className="block break-words text-base font-semibold text-ml-ink">
                          {kit.name}
                        </span>
                        <span className="mt-0.5 block text-xs text-ml-steel">
                          {kit.tagline}
                        </span>
                      </span>
                      {active ? (
                        <Check
                          className="mt-0.5 h-4 w-4 shrink-0 text-ml-ink"
                          aria-hidden
                        />
                      ) : null}
                    </span>
                    <span className="block text-[13px] leading-[1.5] text-ml-slate">
                      {kit.description}
                    </span>
                    <span className="flex items-center gap-1.5" aria-hidden="true">
                      {themeKeys.map((key) => (
                        <span
                          key={key}
                          title={themeKeyLabels[key]}
                          className="h-4 w-4 rounded-full border border-ml-hairline"
                          style={{ backgroundColor: kit.palette[key] }}
                        />
                      ))}
                    </span>
                  </label>
                </div>
              );
            })}
          </div>
        </div>

        <div className="min-w-0 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-ml-ink">
              Xem trước · {selectedKit.name}
            </h2>
            <span className="truncate rounded-full bg-ml-surface px-2.5 py-1 text-[11px] text-ml-slate">
              {domainSuffix}
            </span>
          </div>
          <ThemeKitPreview
            kit={selectedKit}
            storeName={previewStoreName}
            storeUrl={fullPreviewUrl}
          />
          <p className="text-[13px] leading-[1.5] text-ml-slate">
            Ảnh xem trước mô phỏng bố cục và bảng màu. Sản phẩm, danh mục trên trang thật
            lấy từ dữ liệu cửa hàng sau khi xuất bản.
          </p>
        </div>
      </div>

      <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
        <button
          type="button"
          onClick={onBack}
          disabled={creating}
          className={secondaryButtonClass}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Quay lại thông tin
        </button>
        <button
          type="button"
          onClick={onNext}
          disabled={creating}
          className={primaryButtonClass}
        >
          Tiếp tục: Xem lại
          <ArrowRight className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </>
  );
}
