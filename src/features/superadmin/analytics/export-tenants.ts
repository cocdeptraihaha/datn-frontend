import api from "@/lib/api";
import { isApiUnavailable } from "@/lib/superadmin/api";
import { toast } from "sonner";
import { analyticsToIsoDate, parseExportFilename } from "./types";

export async function exportTenantsCsv(
  params: Record<string, string>,
  handlers: {
    setBusy: (busy: boolean) => void;
    setError: (message: string | null) => void;
    setMessage: (message: string | null) => void;
  },
): Promise<void> {
  const { setBusy, setError, setMessage } = handlers;
  setBusy(true);
  setError(null);
  setMessage(null);
  try {
    const response = await api.get("/superadmin/tenants/export", {
      params: { format: "csv", ...params },
      responseType: "blob",
    });
    const headers = (response.headers ?? {}) as Record<string, string | undefined>;
    const filename = parseExportFilename(headers["content-disposition"]) || `tenants-${analyticsToIsoDate(new Date())}.csv`;
    const partial = (headers["x-export-partial"] || "").toLowerCase() === "true";
    const rowCount = headers["x-export-rows"] ? Number(headers["x-export-rows"]) : null;
    const blob = response.data instanceof Blob ? response.data : new Blob([String(response.data)], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    const message = partial
      ? `Tệp xuất bị giới hạn một phần${rowCount !== null ? ` (${rowCount.toLocaleString("vi-VN")} dòng)` : ""}; hãy thu hẹp bộ lọc.`
      : `Đã xuất ${rowCount !== null ? `${rowCount.toLocaleString("vi-VN")} dòng` : "danh sách cửa hàng"} (CSV chống formula injection).`;
    setMessage(message);
    if (partial) toast.warning(message);
    else toast.success(message);
  } catch (error: unknown) {
    const message = isApiUnavailable(error)
      ? "API xuất danh sách cửa hàng chưa sẵn sàng (GET /superadmin/tenants/export)."
      : "Không xuất được danh sách cửa hàng.";
    console.error("[superadmin/analytics] export error", error);
    setError(message);
    toast.error(message);
  } finally {
    setBusy(false);
  }
}
