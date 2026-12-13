"use client";
import { useId, useRef, useState, type FormEvent, type MouseEventHandler, type ReactNode } from "react";
import { isAxiosError } from "axios";
import { ArrowRightLeft, LoaderCircle, Pencil, Trash2 } from "lucide-react";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";

type Store = { id: string; name: string; domain: string | null };
const BTN = "min-h-11 rounded-md border px-3 py-2 text-sm font-medium focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 disabled:opacity-50";
const INPUT = "w-full rounded-md border border-slate-300 bg-transparent px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-emerald-500";

function StoreIconButton({ label, title, className, onClick, disabled, children }: {
  label: string;
  title: string;
  className: string;
  onClick: MouseEventHandler<HTMLButtonElement>;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={`group relative inline-flex size-11 shrink-0 items-center justify-center rounded-lg border focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:opacity-50 ${className}`}
    >
      {children}
      <span aria-hidden="true" className="pointer-events-none invisible absolute top-full right-0 z-10 mt-1 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-xs font-medium text-slate-50 group-hover:visible group-focus-visible:visible">
        {title}
      </span>
    </button>
  );
}

function errorMessage(error: unknown): string {
  if (isAxiosError(error)) {
    const message = (error.response?.data as { message?: unknown } | undefined)?.message;
    if (typeof message === "string" && message.trim()) return message;
  }
  return "Không thể lưu thay đổi. Vui lòng thử lại.";
}

export default function StoreManagementActions({ store, onRenamed, onDeleted, onSwitch, switchPending, switchDisabled }: {
  store: Store;
  onRenamed: (store: Store) => void;
  onDeleted: (id: string) => void;
  onSwitch?: () => void;
  switchPending: boolean;
  switchDisabled: boolean;
}) {
  const [mode, setMode] = useState<"rename" | "delete" | null>(null);
  const [name, setName] = useState(store.name);
  const [confirmation, setConfirmation] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const inputId = useId();
  const dialogTrigger = useRef<HTMLButtonElement>(null);

  function open(next: "rename" | "delete" | null) {
    setName(store.name); setConfirmation(""); setError(""); setMode(next);
  }
  function close() {
    if (!pending) { setMode(null); setError(""); }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    if (mode === "rename") {
      const value = name.trim();
      if (!value) return setError("Tên cửa hàng không được để trống.");
      setPending(true); setError("");
      try {
        const res = await api.patch(`/auth/stores/${encodeURIComponent(store.id)}`, { name: value }, { timeout: 15000 });
        const updated = unwrapData<Store>(res.data);
        setMode(null); onRenamed(updated);
      } catch (err) { setError(errorMessage(err)); } finally { setPending(false); }
    } else if (mode === "delete") {
      if (confirmation !== store.name) return setError("Tên xác nhận không khớp.");
      setPending(true); setError("");
      try {
        await api.delete(`/auth/stores/${encodeURIComponent(store.id)}`, { data: { confirmation_name: confirmation }, timeout: 30000 });
        setMode(null); onDeleted(store.id);
      } catch (err) { setError(errorMessage(err)); } finally { setPending(false); }
    }
  }

  return (
    <div className="flex shrink-0 flex-wrap justify-end gap-2">
      {onSwitch ? (
        <StoreIconButton
          label={`${switchPending ? "Đang chuyển sang" : "Chuyển sang"} ${store.name}`}
          title={switchPending ? "Đang chuyển…" : "Chuyển sang"}
          className="border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 [html[data-app-theme=dark]_&]:border-emerald-800 [html[data-app-theme=dark]_&]:bg-emerald-950 [html[data-app-theme=dark]_&]:text-emerald-200 [html[data-app-theme=dark]_&]:hover:bg-emerald-900"
          onClick={onSwitch}
          disabled={switchDisabled}
        >
          {switchPending ? <LoaderCircle aria-hidden="true" className="size-4 motion-safe:animate-spin" /> : <ArrowRightLeft aria-hidden="true" className="size-4" />}
        </StoreIconButton>
      ) : null}
      <StoreIconButton
        label={`Đổi tên ${store.name}`}
        title="Đổi tên"
        className="border-slate-300 text-slate-700 hover:bg-slate-100"
        onClick={(event) => { dialogTrigger.current = event.currentTarget; open("rename"); }}
      >
        <Pencil aria-hidden="true" className="size-4" />
      </StoreIconButton>
      <StoreIconButton
        label={`Xóa cửa hàng ${store.name}`}
        title="Xóa cửa hàng"
        className="border-red-200 text-red-700 hover:bg-red-50 [html[data-app-theme=dark]_&]:border-red-900 [html[data-app-theme=dark]_&]:text-red-300 [html[data-app-theme=dark]_&]:hover:bg-red-950"
        onClick={(event) => { dialogTrigger.current = event.currentTarget; open("delete"); }}
      >
        <Trash2 aria-hidden="true" className="size-4" />
      </StoreIconButton>
      <Dialog open={mode !== null} onOpenChange={(value) => { if (!value) close(); }}>
        <DialogContent
          className="sm:max-w-md"
          onCloseAutoFocus={(event) => {
            if (dialogTrigger.current?.isConnected) {
              event.preventDefault();
              dialogTrigger.current.focus();
            }
          }}
        >
          {mode !== null && (
            <form onSubmit={submit} className="space-y-4">
              <DialogTitle>{mode === "rename" ? "Đổi tên cửa hàng" : "Xóa cửa hàng"}</DialogTitle>
              {mode === "rename" ? (
                <>
                  <DialogDescription>Cập nhật tên hiển thị của cửa hàng.</DialogDescription>
                  <label htmlFor={inputId} className="block text-sm font-medium text-slate-700">Tên cửa hàng</label>
                  <input id={inputId} type="text" maxLength={180} value={name} onChange={(e) => setName(e.target.value)} disabled={pending} className={INPUT} />
                </>
              ) : (
                <>
                  <DialogDescription>
                    Bạn sắp xóa vĩnh viễn dữ liệu kể cả đơn hàng của <strong>{store.name}</strong>
                    {store.domain ? ` (${store.domain})` : ""}. Ghi nhận gói cấp tài khoản vẫn được giữ.
                  </DialogDescription>
                  <label htmlFor={inputId} className="block text-sm font-medium text-slate-700">Nhập chính xác tên cửa hàng để xác nhận</label>
                  <input id={inputId} type="text" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} disabled={pending} className={INPUT} />
                </>
              )}
              {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
              <DialogFooter>
                <button type="button" onClick={close} disabled={pending} className={`${BTN} border-slate-300 text-slate-700`}>Hủy</button>
                <button type="submit" disabled={pending || (mode === "delete" ? confirmation !== store.name : !name.trim())} className={`${BTN} ${mode === "rename" ? "border-emerald-700 bg-emerald-700 text-white" : "border-red-700 bg-red-700 text-white"}`}>
                  {pending ? (mode === "rename" ? "Đang lưu..." : "Đang xóa...") : mode === "rename" ? "Lưu" : "Xóa cửa hàng"}
                </button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
