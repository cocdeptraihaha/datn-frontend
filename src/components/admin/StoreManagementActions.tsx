"use client";
import { useId, useRef, useState, type FormEvent, type MouseEventHandler, type ReactNode } from "react";
import { isAxiosError } from "axios";
import { ArrowRightLeft, LoaderCircle, Pencil, Trash2 } from "lucide-react";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";

import type { Store } from "@/features/admin/stores/useMerchantStores";
import StoreLogoField, { type StoreLogo } from "@/features/admin/stores/StoreLogoField";
const BTN = "min-h-11 rounded-md border px-3 py-2 text-sm font-medium focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2 disabled:opacity-50";
const INPUT = "w-full rounded-md border border-[var(--app-input)] bg-[var(--app-card)] px-3 py-2 text-sm text-[var(--app-card-foreground)] placeholder:text-[var(--app-muted-foreground)] focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]";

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
      className={`group relative inline-flex size-11 shrink-0 items-center justify-center rounded-lg border focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--app-card)] disabled:opacity-50 ${className}`}
    >
      {children}
      <span aria-hidden="true" className="pointer-events-none invisible absolute top-full right-0 z-10 mt-1 whitespace-nowrap rounded-md bg-[var(--app-card-foreground)] px-2 py-1 text-xs font-medium text-[var(--app-card)] group-hover:visible group-focus-visible:visible">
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
  const [logo, setLogo] = useState<StoreLogo | null>(null);
  const [uploading, setUploading] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const inputId = useId();
  const dialogTrigger = useRef<HTMLButtonElement>(null);

  function open(next: "rename" | "delete" | null) {
    setLogo(store.logo_media_id && store.logo_url ? { id: store.logo_media_id, url: store.logo_url } : null);
    setName(store.name); setConfirmation(""); setError(""); setMode(next);
  }
  function close() {
    if (!pending && !uploading) { setMode(null); setError(""); }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending || uploading) return;
    if (mode === "rename") {
      const value = name.trim();
      if (!value) return setError("Tên cửa hàng không được để trống.");
      setPending(true); setError("");
      try {
        const logoId = logo?.id ?? null;
        const changes = logoId === (store.logo_media_id ?? null) ? { name: value } : { name: value, logo_media_id: logoId };
        const res = await api.patch(`/auth/stores/${encodeURIComponent(store.id)}`, changes, { timeout: 15000 });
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
          className="border-[var(--app-accent)] bg-[var(--app-accent)] text-[var(--app-accent-foreground)] hover:border-[var(--app-primary)]"
          onClick={onSwitch}
          disabled={switchDisabled}
        >
          {switchPending ? <LoaderCircle aria-hidden="true" className="size-4 motion-safe:animate-spin" /> : <ArrowRightLeft aria-hidden="true" className="size-4" />}
        </StoreIconButton>
      ) : null}
      <button
        type="button"
        className={BTN + " inline-flex items-center gap-2 hover:bg-[var(--app-muted)]"}
        aria-label={`Sửa tên và logo ${store.name}`}
        onClick={(event) => { dialogTrigger.current = event.currentTarget; open("rename"); }}
      ><Pencil aria-hidden="true" className="size-4" />Sửa tên và logo</button>
      <StoreIconButton
        label={`Xóa cửa hàng ${store.name}`}
        title="Xóa cửa hàng"
        className="border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger)] hover:border-[var(--app-danger)]"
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
              <DialogTitle>{mode === "rename" ? "Sửa tên và logo" : "Xóa cửa hàng"}</DialogTitle>
              {mode === "rename" ? (
                <>
                  <DialogDescription className="sr-only">Cập nhật thông tin hiển thị của cửa hàng.</DialogDescription>
                  <label htmlFor={inputId} className="block text-sm font-medium text-[var(--app-card-foreground)]">Tên cửa hàng</label>
                  <input id={inputId} type="text" maxLength={180} value={name} onChange={(e) => setName(e.target.value)} disabled={pending || uploading} className={INPUT} />
                  <StoreLogoField storeId={store.id} value={logo} onChange={setLogo} busy={uploading || pending} onBusy={setUploading} />
                </>
              ) : (
                <>
                  <DialogDescription>
                    Bạn sắp xóa vĩnh viễn dữ liệu kể cả đơn hàng của <strong>{store.name}</strong>
                    {store.domain ? ` (${store.domain})` : ""}. Ghi nhận gói cấp tài khoản vẫn được giữ.
                  </DialogDescription>
                  <label htmlFor={inputId} className="block text-sm font-medium text-[var(--app-card-foreground)]">Nhập chính xác tên cửa hàng để xác nhận</label>
                  <input id={inputId} type="text" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} disabled={pending || uploading} className={INPUT} />
                </>
              )}
              {error && <p role="alert" className="text-sm text-[var(--app-danger)]">{error}</p>}
              <DialogFooter>
                <button type="button" onClick={close} disabled={pending || uploading} className={`${BTN} border-[var(--app-border)] text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)]`}>Hủy</button>
                <button type="submit" disabled={pending || uploading || (mode === "delete" ? confirmation !== store.name : !name.trim())} className={`${BTN} ${mode === "rename" ? "border-[var(--app-primary)] bg-[var(--app-primary)] text-[var(--app-primary-foreground)] hover:bg-[var(--app-primary-hover)]" : "border-[var(--app-danger)] bg-[var(--app-danger)] text-[var(--app-card)] hover:opacity-90"}`}>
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
