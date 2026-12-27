"use client";

import { useEffect, useId, useState } from "react";
import Image from "next/image";
import { Store as StoreIcon } from "lucide-react";
import { isAxiosError } from "axios";
import api from "@/lib/api";
import { unwrapData, unwrapList, unwrapMeta } from "@/lib/apiEnvelope";

export type StoreLogo = { id: number; url: string };
type Row = StoreLogo & { mime_type: string; disk: string; alt_text?: string };
const types = ["image/png", "image/jpeg", "image/webp"];
const button = "inline-flex min-h-10 cursor-pointer items-center rounded-md border px-3 text-sm disabled:opacity-50";

export default function StoreLogoField({ storeId, value, onChange, busy, onBusy }: {
  storeId: string; value: StoreLogo | null; onChange: (logo: StoreLogo | null) => void;
  busy: boolean; onBusy: (busy: boolean) => void;
}) {
  const inputId = useId();
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState<Row[]>([]);
  const [lastPage, setLastPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  function showPage(next: number) {
    setRows([]); setLoading(next > 0); setError(""); setPage(next);
  }
  useEffect(() => {
    if (!page) return;
    const controller = new AbortController();
    api.get("/admin/media", {
      headers: { "X-Tenant-Id": storeId }, params: { page, per_page: 24 }, signal: controller.signal,
    }).then(({ data }) => {
      if (controller.signal.aborted) return;
      setRows(unwrapList<Row>(data).filter(row => types.includes(row.mime_type) && ["public", "r2"].includes(row.disk)));
      setLastPage(unwrapMeta(data).last_page ?? 1);
    }).catch(() => {
      if (!controller.signal.aborted) setError("Không tải được thư viện ảnh.");
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [storeId, page]);

  async function upload(file: File) {
    setError("");
    if (!types.includes(file.type) || file.size > 2 * 1024 * 1024) {
      setError("Chọn ảnh PNG, JPEG hoặc WebP không quá 2 MB."); return;
    }
    onBusy(true);
    try {
      const data = new FormData(); data.append("file", file); data.append("purpose", "site_icon");
      const res = await api.post("/admin/media", data, {
        headers: { "Content-Type": "multipart/form-data", "X-Tenant-Id": storeId },
      });
      const row = unwrapData<Row>(res.data);
      if (!row?.id || !row.url) throw new Error();
      onChange({ id: row.id, url: row.url }); setPage(0);
    } catch (err) {
      const msg = isAxiosError(err) ? err.response?.data?.message : undefined;
      setError(typeof msg === "string" ? msg : "Tải logo thất bại. Vui lòng thử lại.");
    } finally { onBusy(false); }
  }
  return <fieldset disabled={busy} className="min-w-0 space-y-2">
    <legend className="mb-2 text-sm font-medium">Logo cửa hàng</legend>
    <div className="flex flex-wrap items-center gap-2">
      <span className="relative grid size-12 shrink-0 place-items-center rounded-md border bg-muted">
        {value ? <Image src={value.url} alt="Logo đã chọn" fill unoptimized sizes="48px" className="object-contain p-1" /> : <StoreIcon aria-hidden="true" className="size-5" />}
      </span>
      <label htmlFor={inputId} className={button + " focus-within:ring-2"}>{busy ? "Vui lòng đợi…" : "Tải ảnh"}
        <input id={inputId} aria-label="Tải ảnh logo" className="sr-only" type="file" accept={types.join(",")} onChange={e => {
          const file = e.target.files?.[0]; e.target.value = ""; if (file) void upload(file);
        }} />
      </label>
      <button className={button} type="button" aria-expanded={!!page} onClick={() => showPage(page ? 0 : 1)}>Thư viện ảnh</button>
      {value && <button className={button} type="button" onClick={() => onChange(null)}>Gỡ logo</button>}
    </div>
    {!!page && <div className="rounded-md border p-2">
      {loading ? <p role="status">Đang tải ảnh…</p> : <>
        {!rows.length && !error && <p className="text-sm">Không có ảnh phù hợp ở trang này.</p>}
        <div className="grid max-h-48 grid-cols-4 gap-1 overflow-y-auto">{rows.map(row =>
          <button key={row.id} type="button" aria-label={row.alt_text || `Ảnh ${row.id}`} onClick={() => { onChange({ id: row.id, url: row.url }); setPage(0); setError(""); }} className="relative aspect-square rounded border">
            <Image src={row.url} alt="" fill unoptimized sizes="64px" className="object-contain" />
          </button>)}</div>
        {lastPage > 1 && <div className="mt-2 flex items-center gap-2 text-sm">
          <button className={button} type="button" disabled={page <= 1} onClick={() => showPage(page - 1)}>Trước</button>
          {page}/{lastPage}<button className={button} type="button" disabled={page >= lastPage} onClick={() => showPage(page + 1)}>Sau</button>
        </div>}
      </>}
    </div>}
    {error && <p role="alert" className="text-sm text-[var(--app-danger)]">{error}</p>}
  </fieldset>;
}
