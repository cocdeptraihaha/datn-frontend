"use client";

import { AlertCircle } from "lucide-react";
import { usePuck } from "@puckeditor/core";
import type { SitePageChange } from "@/page-builder/types";

export type BlockSelector = { zone: string; index: number };

const ROOT_ZONE = "root:default-zone";

const kindLabels: Record<SitePageChange["kind"], string> = {
  added: "Thêm",
  modified: "Sửa",
  removed: "Xóa",
  moved: "Di chuyển",
};

const blockTypeLabels: Record<string, string> = {
  HeroSection: "Hero",
  RichTextSection: "Văn bản",
  ImageSection: "Ảnh",
  ProductGrid: "Lưới sản phẩm",
  CategoryGrid: "Lưới danh mục",
  BenefitsSection: "Cam kết",
  ProductSearch: "Tìm kiếm",
  FaqSection: "FAQ",
  ImageGallery: "Thư viện ảnh",
  PromoBanner: "Banner",
  CampaignBanner: "Banner chiến dịch",
  IconCard: "Thẻ icon",
  GridSection: "Lưới bố cục",
  ProductGallery: "Thư viện ảnh sản phẩm",
  ProductHeading: "Tiêu đề sản phẩm",
  ProductPrice: "Giá sản phẩm",
  ProductVariants: "Chọn biến thể",
  ProductPurchase: "Mua hàng",
  ProductDescription: "Mô tả sản phẩm",
  ProductSpecs: "Thông số kỹ thuật",
  ProductReviews: "Đánh giá sản phẩm",
  ProductRelated: "Sản phẩm liên quan",
  CollectionListing: "Danh sách bộ sưu tập",
  StorySection: "Câu chuyện",
  TeamSection: "Đội ngũ",
  ContactSection: "Liên hệ",
  PolicySection: "Chính sách",
  TimelineSection: "Dòng thời gian",
  StatsSection: "Số liệu",
  TestimonialsSection: "Cảm nhận khách hàng",
  FaqCategories: "FAQ theo nhóm",
};

const fieldLabels: Record<string, string> = {
  title: "Tiêu đề",
  description: "Mô tả",
  eyebrow: "Nhãn nhỏ",
  content: "Nội dung",
  image: "Ảnh",
  iconImage: "Ảnh icon",
  icon: "Biểu tượng",
  storefrontBanners: "Banner cửa hàng",
  layout: "Bố cục",
  align: "Căn nội dung",
  ratio: "Tỷ lệ ảnh",
  mode: "Chế độ hiển thị",
  rows: "Dòng thông số",
  source: "Nguồn sản phẩm",
  limit: "Giới hạn",
  label: "Nhãn",
  group: "Nhóm",
  hidden: "Ẩn",
  emptyText: "Văn bản trống",
  perPage: "Số sản phẩm mỗi trang",
  showSidebar: "Hiện danh mục bên trái",
  showSort: "Hiện sắp xếp",
  showThumbnails: "Hiện ảnh nhỏ",
  showBrand: "Hiện thương hiệu",
  showCategory: "Hiện danh mục",
  showCompareAtPrice: "Hiện giá so sánh",
  showStock: "Hiện tình trạng kho",
  showSku: "Hiện mã SKU",
  showQuantity: "Hiện chọn số lượng",
  showBuyNow: "Hiện nút mua ngay",
  showAssurance: "Hiện cam kết",
  addLabel: "Nhãn thêm vào giỏ",
  buyLabel: "Nhãn mua ngay",
  "theme.primary": "Màu thương hiệu",
  "theme.accent": "Màu nhấn",
  "theme.background": "Nền trang",
  "theme.surface": "Nền thẻ",
  "theme.foreground": "Màu chữ",
};

const slotLabels: Record<string, string> = {
  column1: "Cột 1",
  column2: "Cột 2",
  column3: "Cột 3",
  column4: "Cột 4",
};

const fieldLabel = (field: string): string => {
  if (fieldLabels[field]) {
    return fieldLabels[field];
  }

  return field.replace(/\[\d+\]/g, "").split(".").pop() ?? field;
};
export function findBlockSelector(data: unknown, blockId: string): BlockSelector | null {
  const walk = (items: unknown[], zone: string): BlockSelector | null => {
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index] as { props?: Record<string, unknown> } | undefined;
      const props = item?.props;

      if (props?.id === blockId) {
        return { zone, index };
      }

      if (props) {
        for (const [key, value] of Object.entries(props)) {
          if (
            Array.isArray(value) &&
            value.length > 0 &&
            typeof value[0] === "object" &&
            value[0] !== null &&
            "type" in (value[0] as Record<string, unknown>)
          ) {
            const found = walk(value as unknown[], `${String(props.id)}:${key}`);
            if (found) {
              return found;
            }
          }
        }
      }
    }

    return null;
  };

  const content = (data as { content?: unknown[] } | undefined)?.content;

  return Array.isArray(content) ? walk(content, ROOT_ZONE) : null;
}

const segmentLabel = (segment: string): string =>
  slotLabels[segment] ?? blockTypeLabels[segment] ?? segment;

const describeChange = (change: SitePageChange): string => {
  const parents = change.path
    .filter((segment) => segment !== "root")
    .map(segmentLabel);
  const block = change.block_type ? blockTypeLabels[change.block_type] ?? change.block_type : null;

  if (block && parents[parents.length - 1] !== block) {
    parents.push(block);
  }

  const where = parents.join(" › ") || "Trang";
  const detail =
    change.fields.length > 0 ? ` · ${change.fields.map(fieldLabel).join(", ")}` : "";

  return `${where}${detail}`;
};
export default function UnpublishedChanges({
  changes,
  data,
  onSelect,
}: {
  changes: SitePageChange[];
  data: unknown;
  onSelect: (selector: BlockSelector) => void;
}) {
  if (changes.length === 0) {
    return null;
  }

  return (
    <details className="relative">
      <summary
        aria-label={`Có ${changes.length} thay đổi chưa xuất bản`}
        className="flex cursor-pointer list-none items-center gap-1.5 rounded-lg border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-2.5 py-1.5 text-xs font-semibold text-[var(--app-warning)] transition-colors hover:brightness-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--app-card)] [&::-webkit-details-marker]:hidden"
      >
        <AlertCircle className="h-3.5 w-3.5" aria-hidden />
        <span aria-hidden>!</span>
      </summary>

      <div className="absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-[var(--app-border)] bg-[var(--app-popover)] p-3 text-[var(--app-popover-foreground)] shadow-xl">
        <p className="text-sm font-semibold text-[var(--app-popover-foreground)]">Thay đổi chưa xuất bản</p>
        <p className="mt-0.5 text-xs text-[var(--app-muted-foreground)]">
          Bấm vào thay đổi còn tồn tại để chọn block tương ứng trong trình soạn thảo.
        </p>
        <ul className="mt-2 max-h-80 space-y-1 overflow-y-auto" role="list">
          {changes.map((change, index) => {
            const selector = change.block_id ? findBlockSelector(data, change.block_id) : null;

            const body = (
              <>
                <span className="shrink-0 rounded bg-[var(--app-accent)] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[var(--app-accent-foreground)]">
                  {kindLabels[change.kind]}
                </span>
                <span className="min-w-0 flex-1 text-left text-xs">
                  {describeChange(change)}
                </span>
              </>
            );

            return (
              <li key={`${change.kind}-${change.block_id ?? "root"}-${index}`}>
                {selector ? (
                  <button
                    type="button"
                    onClick={() => onSelect(selector)}
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-[var(--app-popover-foreground)] transition-colors hover:bg-[var(--app-accent)] hover:text-[var(--app-accent-foreground)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
                  >
                    {body}
                  </button>
                ) : (
                  <div className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-[var(--app-muted-foreground)]">
                    {body}
                    {change.block_id ? (
                      <span className="shrink-0 text-[10px] text-[var(--app-muted-foreground)]">
                        {change.kind === "removed" ? "đã xóa" : "không còn"}
                      </span>
                    ) : null}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </details>
  );
}
export function EditorUnpublishedChanges({ changes }: { changes: SitePageChange[] }) {
  const { appState, dispatch } = usePuck();

  return (
    <UnpublishedChanges
      changes={changes}
      data={appState.data}
      onSelect={(selector) => {
        dispatch({ type: "setUi", ui: { itemSelector: selector } });
      }}
    />
  );
}