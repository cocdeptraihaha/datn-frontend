import api from "@/lib/api";
import { getAiSettings, type AiSettings } from "@/lib/aiAssistant";
import {
  parseAiLayoutResponse,
  parseTenantMediaRows,
  type AiLayoutMediaItem,
  type AiLayoutPayload,
  type AiLayoutResponse,
} from "@/page-builder/editor/ai-layout-model";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export async function fetchAiLayoutSettings(tenantId: string): Promise<AiSettings> {
  return getAiSettings(tenantId);
}

export async function fetchAiLayoutMedia(tenantId: string): Promise<AiLayoutMediaItem[]> {
  const response = await api.get("/admin/media", {
    params: { per_page: 100 },
    headers: { "X-Tenant-Id": tenantId },
  });
  return parseTenantMediaRows(response?.data);
}

export async function requestAiLayout(
  tenantId: string,
  payload: AiLayoutPayload,
): Promise<AiLayoutResponse> {
  const response = await api.post("/admin/ai/layout", payload, {
    headers: { "X-Tenant-Id": tenantId },
  });
  return parseAiLayoutResponse(response?.data);
}

const readServerMessage = (data: unknown): string | null => {
  if (!isRecord(data)) {
    return null;
  }
  if (isRecord(data.errors)) {
    for (const value of Object.values(data.errors)) {
      if (Array.isArray(value)) {
        const first = value.find(
          (entry): entry is string => typeof entry === "string" && entry.trim().length > 0,
        );
        if (first) {
          return first.trim();
        }
      } else if (typeof value === "string" && value.trim()) {
        return value.trim();
      }
    }
  }
  if (typeof data.message === "string" && data.message.trim()) {
    return data.message.trim();
  }
  return null;
};

export function describeAiLayoutError(error: unknown): string {
  if (error instanceof Error && error.name === "AiLayoutInputError") {
    return error.message;
  }

  const record = isRecord(error) ? error : null;
  const response = record && isRecord(record.response) ? record.response : null;
  const status = response && typeof response.status === "number" ? response.status : null;

  if (status === 429) {
    return "Bạn đã gửi quá nhiều yêu cầu cho trợ lý AI. Vui lòng thử lại sau ít phút.";
  }
  if (status === 503) {
    return "Trợ lý AI chưa được cấu hình hoặc tạm thời không khả dụng. Vui lòng thử lại sau.";
  }
  if (status === 402) {
    return readServerMessage(response?.data) || "AI thiết kế giao diện không thuộc gói cước hiện tại.";
  }
  if (status === 403) {
    return "Bạn không có quyền sử dụng tính năng bố cục AI này hoặc tính năng đang tắt.";
  }
  if (status === 401) {
    return "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
  }
  if (status === 422) {
    return (
      readServerMessage(response?.data) ||
      "Yêu cầu bố cục chưa hợp lệ. Vui lòng kiểm tra lại nội dung và thử lại."
    );
  }

  return "Không thể kết nối tới trợ lý AI. Vui lòng thử lại.";
}
