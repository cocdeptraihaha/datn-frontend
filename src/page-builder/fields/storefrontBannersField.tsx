"use client";

import { useMemo, useState } from "react";
import type { StorefrontBanner, StorefrontBannerPlacement, CampaignSlide } from "@/page-builder/types";
import { queryKeys } from "@/lib/queries";
import { unwrapList } from "@/lib/apiEnvelope";
import api from "@/lib/api";
import { useQuery } from "@tanstack/react-query";
import CompactStorefrontBanner from "@/components/storefront/CompactStorefrontBanner";

const placements: { value: StorefrontBannerPlacement; label: string }[] = [
  { value: "above-header", label: "Trên header" },
  { value: "below-header", label: "Dưới header" },
  { value: "category", label: "Trang danh mục" },
  { value: "footer", label: "Trước footer" },
  { value: "sticky", label: "Sticky" },
  { value: "popup", label: "Popup" },
];

const presets = ["discount", "new", "bestseller", "trust", "seasonal"] as const;

const presetDefaults: Record<string, Partial<CampaignSlide>> = {
  discount: { eyebrow: "Giảm giá", title: "Ưu đãi đến 50%", description: "Săn deal cuối tuần trước khi hết hàng.", ctaLabel: "Mua ngay" },
  new: { eyebrow: "Mới ra mắt", title: "Bộ sưu tập mới", description: "Khám phá xu hướng mới nhất vừa cập bến.", ctaLabel: "Khám phá" },
  bestseller: { eyebrow: "Bán chạy", title: "Top sản phẩm được yêu thích", description: "Khách hàng đánh giá cao và mua nhiều nhất.", ctaLabel: "Xem ngay" },
  trust: { eyebrow: "Yên tâm mua sắm", title: "Chính hãng 100%", description: "Cam kết chất lượng và bảo hành đầy đủ.", ctaLabel: "Tìm hiểu" },
  seasonal: { eyebrow: "Mùa này", title: "Gợi ý theo mùa", description: "Chọn sản phẩm phù hợp với thời tiết hiện tại.", ctaLabel: "Khám phá" },
};

const IMAGE_MIME_TYPES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);

type MediaRow = {
  id: number;
  label: string;
  url: string;
  alt_text?: string | null;
  mime_type?: string | null;
};

function defaultContent(): CampaignSlide {
  return { preset: "discount", eyebrow: "", title: "", description: "", ctaLabel: "", ctaHref: "", desktopImage: null, mobileImage: null };
}

function defaultBanner(): StorefrontBanner {
  return { id: crypto.randomUUID(), placement: "below-header", categorySlug: undefined, delay: 0, content: defaultContent() };
}

type StorefrontBannersFieldProps = {
  value?: StorefrontBanner[];
  onChange: (value: StorefrontBanner[]) => void;
  readOnly?: boolean;
};

export default function StorefrontBannersField({ value = [], onChange, readOnly }: StorefrontBannersFieldProps) {
  const [active, setActive] = useState(0);
  const [media, setMedia] = useState<MediaRow[]>([]);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [mediaTarget, setMediaTarget] = useState<{ index: number; field: "desktopImage" | "mobileImage" } | null>(null);
  const [mediaQuery, setMediaQuery] = useState("");
  const banners = Array.isArray(value) ? value : [];

  const params = { per_page: 100 };
  const categories = useQuery({
    queryKey: queryKeys.adminCategories(params),
    queryFn: async () => (await api.get("/admin/categories", { params })).data,
  });
  const categoryList = useMemo(
    () => unwrapList<{ id: number; name: string; slug: string }>(categories.data),
    [categories.data],
  );

  const openMedia = async (index: number, field: "desktopImage" | "mobileImage") => {
    setMediaTarget({ index, field });
    setMediaOpen(true);
    await fetchMedia("");
  };

  const fetchMedia = async (query: string) => {
    try {
      const res = await api.get("/admin/media", { params: { per_page: 100, search: query || undefined } });
      const rows: MediaRow[] = unwrapList<MediaRow>(res.data);
      setMedia(rows.filter((row) => IMAGE_MIME_TYPES.has(row.mime_type ?? "")));
    } catch {
      setMedia([]);
    }
  };

  const selectMedia = (row: MediaRow) => {
    if (!mediaTarget) return;
    updateContent(mediaTarget.index, {
      [mediaTarget.field]: {
        mediaId: row.id,
        alt: row.alt_text ?? undefined,
        media: { url: row.url, alt_text: row.alt_text, mime_type: row.mime_type },
      },
    });
    setMediaOpen(false);
    setMediaTarget(null);
  };

  const updateBanner = (index: number, patch: Partial<StorefrontBanner>) => {
    const next = [...banners];
    next[index] = { ...next[index], ...patch };
    onChange(next);
  };

  const updateContent = (index: number, patch: Partial<CampaignSlide>) => {
    const next = [...banners];
    next[index] = { ...next[index], content: { ...next[index].content, ...patch } };
    onChange(next);
  };

  const applyPreset = (index: number, preset: string) => {
    const seeded = presetDefaults[preset] ?? {};
    updateContent(index, { preset, ...seeded });
  };

  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-500">Banner hiển thị trên storefront. Chỉ trang chủ mới có thể thiết lập banner cửa hàng.</p>

      <div className="space-y-2">
        {banners.map((banner, index) => (
          <details
            key={banner.id}
            className="rounded-lg border border-slate-200 bg-white"
            open={index === active}
            onToggle={() => setActive(index)}
          >
            <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2 text-xs font-semibold text-slate-700">
              <span>{banner.content.title || `Banner ${index + 1}`}</span>
              <span className="text-[10px] font-normal text-slate-400">
                {placements.find((p) => p.value === banner.placement)?.label ?? banner.placement}
              </span>
            </summary>
            <div className="space-y-3 border-t border-slate-100 p-3">
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-[10px] font-medium text-slate-600">ID</span>
                  <input
                    type="text"
                    value={banner.id}
                    readOnly={readOnly}
                    onChange={(event) => updateBanner(index, { id: event.target.value })}
                    className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] font-medium text-slate-600">Vị trí</span>
                  <select
                    value={banner.placement}
                    disabled={readOnly}
                    onChange={(event) => updateBanner(index, { placement: event.target.value as StorefrontBannerPlacement })}
                    className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                  >
                    {placements.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-[10px] font-medium text-slate-600">Danh mục (slug)</span>
                  <select
                    value={banner.categorySlug ?? ""}
                    disabled={readOnly}
                    onChange={(event) => {
                      const value = event.target.value;
                      updateBanner(index, { categorySlug: value ? value : undefined });
                    }}
                    className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                  >
                    <option value="">Tất cả danh mục</option>
                    {categoryList.map((cat) => (
                      <option key={cat.slug} value={cat.slug}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] font-medium text-slate-600">Delay (giây)</span>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={banner.delay ?? 0}
                    disabled={readOnly}
                    onChange={(event) => updateBanner(index, { delay: Number(event.target.value) })}
                    className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-[10px] font-medium text-slate-600">Preset</span>
                  <select
                    value={banner.content.preset}
                    disabled={readOnly}
                    onChange={(event) => applyPreset(index, event.target.value)}
                    className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                  >
                    {presets.map((preset) => (
                      <option key={preset} value={preset}>
                        {preset}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] font-medium text-slate-600">Nhãn nhỏ</span>
                  <input
                    type="text"
                    value={banner.content.eyebrow ?? ""}
                    disabled={readOnly}
                    onChange={(event) => updateContent(index, { eyebrow: event.target.value })}
                    className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                  />
                </label>
              </div>
              <label className="space-y-1">
                <span className="text-[10px] font-medium text-slate-600">Tiêu đề</span>
                <input
                  type="text"
                  value={banner.content.title ?? ""}
                  disabled={readOnly}
                  onChange={(event) => updateContent(index, { title: event.target.value })}
                  className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] font-medium text-slate-600">Mô tả</span>
                <textarea
                  value={banner.content.description ?? ""}
                  disabled={readOnly}
                  onChange={(event) => updateContent(index, { description: event.target.value })}
                  className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                  rows={2}
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-[10px] font-medium text-slate-600">CTA</span>
                  <input
                    type="text"
                    value={banner.content.ctaLabel ?? ""}
                    disabled={readOnly}
                    onChange={(event) => updateContent(index, { ctaLabel: event.target.value })}
                    className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] font-medium text-slate-600">Liên kết CTA</span>
                  <input
                    type="text"
                    value={banner.content.ctaHref ?? ""}
                    disabled={readOnly}
                    onChange={(event) => updateContent(index, { ctaHref: event.target.value })}
                    className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={readOnly}
                  onClick={() => openMedia(index, "desktopImage")}
                  className="text-left text-xs text-slate-700 hover:text-slate-900 disabled:opacity-40"
                >
                  {banner.content.desktopImage ? `Desktop: ${banner.content.desktopImage.alt || "Ảnh"}` : "Chọn ảnh desktop"}
                </button>
                <button
                  type="button"
                  disabled={readOnly}
                  onClick={() => openMedia(index, "mobileImage")}
                  className="text-left text-xs text-slate-700 hover:text-slate-900 disabled:opacity-40"
                >
                  {banner.content.mobileImage ? `Mobile: ${banner.content.mobileImage.alt || "Ảnh"}` : "Chọn ảnh mobile"}
                </button>
              </div>
              <button
                type="button"
                disabled={readOnly}
                onClick={() => onChange(banners.filter((_, i) => i !== index))}
                className="text-xs text-red-600 hover:text-red-700 disabled:opacity-40"
              >
                Xóa banner
              </button>

              <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-2">
                <p className="text-[10px] font-medium text-slate-500">Xem trước</p>
                {banner.placement === "above-header" || banner.placement === "below-header" ? (
                  <div className="mt-1">
                    <CompactStorefrontBanner content={banner.content} />
                  </div>
                ) : (
                  <>
                    <p className="truncate text-xs font-semibold">{banner.content.title || "Chưa có tiêu đề"}</p>
                    {banner.content.desktopImage?.media?.url ? (
                      <img
                        src={banner.content.desktopImage.media.url}
                        alt={banner.content.desktopImage.alt || ""}
                        className="mt-1 h-16 w-full rounded object-cover"
                      />
                    ) : null}
                  </>
                )}
              </div>
            </div>
          </details>
        ))}
      </div>

      {mediaOpen ? (
        <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-lg">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold">Chọn ảnh</span>
            <button type="button" onClick={() => setMediaOpen(false)} className="text-xs text-slate-500">
              Đóng
            </button>
          </div>
          <input
            type="text"
            placeholder="Tìm ảnh..."
            value={mediaQuery}
            onChange={(event) => {
              setMediaQuery(event.target.value);
              fetchMedia(event.target.value);
            }}
            className="mb-2 w-full rounded border border-slate-300 px-2 py-1 text-xs"
          />
          <div className="grid max-h-40 grid-cols-4 gap-2 overflow-y-auto">
            {media.map((row) => (
              <button
                key={row.id}
                type="button"
                onClick={() => selectMedia(row)}
                className="relative aspect-square overflow-hidden rounded border border-slate-200"
              >
                <img src={row.url} alt={row.alt_text || ""} className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <button
        type="button"
        disabled={readOnly}
        onClick={() => onChange([...banners, defaultBanner()])}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-40"
      >
        Thêm banner
      </button>
    </div>
  );
}
