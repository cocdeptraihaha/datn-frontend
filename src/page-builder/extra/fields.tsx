import type { Field } from "@puckeditor/core";
import api from "@/lib/api";
import { unwrapList } from "@/lib/apiEnvelope";
import type { MediaValue } from "@/page-builder/types";

type MediaRow = {
  id: number;
  label?: string;
  url: string;
  alt_text?: string | null;
  mime_type?: string | null;
  path?: string | null;
};

const IMAGE_MIME_TYPES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);

export const contentMediaField = {
  type: "external" as const,
  label: "Ảnh từ thư viện",
  placeholder: "Chọn ảnh JPEG, PNG hoặc WebP",
  showSearch: true,
  fetchList: async ({ query }: { query: string }) => {
    const res = await api.get("/admin/media", {
      params: { per_page: 100, search: query || undefined },
    });
    const rows: MediaRow[] = unwrapList<MediaRow>(res.data);

    return rows
      .filter((row) => IMAGE_MIME_TYPES.has(row.mime_type ?? ""))
      .map((row) => ({
        id: row.id,
        label: row.alt_text || row.path || `Media #${row.id}`,
        url: row.url,
        alt_text: row.alt_text,
        mime_type: row.mime_type,
      }));
  },
  mapProp: (item: MediaRow): MediaValue => ({
    mediaId: item.id,
    alt: item.alt_text ?? undefined,
    media: {
      url: item.url,
      alt_text: item.alt_text,
      mime_type: item.mime_type,
    },
  }),
  getItemSummary: (item: { alt?: string; media?: { url?: string } } | null) =>
    item?.alt || item?.media?.url || "Ảnh đã chọn",
};

export const headingStyleField = {
  type: "select" as const,
  label: "Kiểu tiêu đề",
  options: [
    { label: "Hiện đại (không chân)", value: "sans" },
    { label: "Cổ điển (có chân)", value: "serif" },
  ],
};

export const contentIconField: Field<string> = {
  type: "select",
  label: "Biểu tượng",
  options: [
    { value: "map-pin", label: "Địa điểm" },
    { value: "phone", label: "Điện thoại" },
    { value: "mail", label: "Email" },
    { value: "clock", label: "Thời gian" },
    { value: "message", label: "Tin nhắn" },
    { value: "store", label: "Cửa hàng" },
    { value: "globe", label: "Trang web" },
    { value: "truck", label: "Giao hàng" },
    { value: "shield", label: "Bảo vệ" },
    { value: "heart", label: "Yêu thích" },
    { value: "leaf", label: "Tự nhiên" },
    { value: "package", label: "Đóng gói" },
    { value: "star", label: "Nổi bật" },
    { value: "users", label: "Cộng đồng" },
    { value: "sparkles", label: "Sáng tạo" },
  ],
};
