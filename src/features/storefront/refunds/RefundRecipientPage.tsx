"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { CheckCircle2, LockKeyhole } from "lucide-react";
import { formatMoney } from "@/lib/format";

type RefundContext = {
  store_name: string;
  order_number: string;
  amount_dong: number;
};

type View =
  | { kind: "loading" | "invalid" | "retry" | "success" }
  | { kind: "form"; context: RefundContext };

type Reply = { kind: "ok"; data: unknown } | { kind: "invalid" | "validation" | "retry" };

const inputClass = "mt-1 block min-h-11 w-full rounded-lg border border-tenant-foreground/30 bg-tenant-surface px-3 text-tenant-foreground focus-visible:outline-2 focus-visible:outline-tenant-primary";
const buttonClass = "min-h-11 w-full rounded-lg bg-tenant-primary px-4 text-sm font-semibold text-tenant-primary-foreground disabled:opacity-50";

function takeLinkToken(): string | null {
  const hash = window.location.hash;
  const token = /^#token=([a-f0-9]{64})$/.exec(hash)?.[1] ?? null;
  // Never retain an email bearer token in the current browser history entry.
  // Only this component's in-memory ref will hold it until submit or navigation.
  if (hash || window.location.search) {
    window.history.replaceState(window.history.state, "", window.location.pathname);
  }
  return token;
}

function isRefundContext(value: unknown): value is RefundContext {
  if (typeof value !== "object" || value === null) return false;
  const data = value as Partial<RefundContext>;
  return typeof data.store_name === "string" && data.store_name.trim().length > 0 &&
    typeof data.order_number === "string" && data.order_number.trim().length > 0 &&
    typeof data.amount_dong === "number" && Number.isSafeInteger(data.amount_dong) && data.amount_dong >= 0;
}

async function requestLink(
  action: "inspect" | "submit",
  shopHost: string,
  body: Record<string, unknown>,
  signal: AbortSignal,
): Promise<Reply> {
  // No authenticated Axios client or query/mutation cache: bank details and the
  // one-time token must not leave this page in logs, storage, or headers.
  if (window.location.hostname !== shopHost ||
    (window.location.protocol !== "https:" && !shopHost.endsWith(".localhost"))) return { kind: "invalid" };

  try {
    const base = new URL(
      process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000/api",
      window.location.origin,
    );
    const localDevelopment = shopHost.endsWith(".localhost") &&
      (base.hostname === "localhost" || base.hostname === "127.0.0.1" || base.hostname.endsWith(".localhost"));
    if ((base.protocol !== "https:" && !(localDevelopment && base.protocol === "http:")) ||
      base.username || base.password || base.search || base.hash) return { kind: "retry" };

    const endpoint = `${base.origin}${base.pathname.replace(/\/+$/, "")}/refund-recipient-links/${action}`;
    const response = await fetch(endpoint, {
      method: "POST",
      credentials: "omit",
      cache: "no-store",
      redirect: "error",
      referrerPolicy: "no-referrer",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "X-Tenant-Host": shopHost,
      },
      body: JSON.stringify(body),
      signal,
    });
    // Do not parse or display server error payloads, which could include
    // request data. Invalid, expired, used and wrong-tenant links look alike.
    if ([401, 403, 404, 409, 410].includes(response.status)) return { kind: "invalid" };
    if ([400, 422].includes(response.status)) return { kind: action === "inspect" ? "invalid" : "validation" };
    if (!response.ok) return { kind: "retry" };

    const result = await response.json() as { data?: unknown } | null;
    return { kind: "ok", data: result?.data };
  } catch {
    return { kind: "retry" };
  }
}

export default function RefundRecipientPage({ shopHost }: { shopHost: string }) {
  const token = useRef<string | null>(null);
  const inspectRequest = useRef<AbortController | null>(null);
  const submitRequest = useRef<AbortController | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);
  const [view, setView] = useState<View>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    inspectRequest.current = controller;
    if (token.current === null) token.current = takeLinkToken();
    const rawToken = token.current;
    const check = async () => {
      if (!rawToken || window.location.hostname !== shopHost) {
        token.current = null;
        setView({ kind: "invalid" });
        return;
      }
      const result = await requestLink("inspect", shopHost, { token: rawToken }, controller.signal);
      if (controller.signal.aborted || token.current !== rawToken) return;
      if (result.kind === "ok" && isRefundContext(result.data)) {
        setView({ kind: "form", context: result.data });
      } else if (result.kind === "invalid") {
        token.current = null;
        setView({ kind: "invalid" });
      } else {
        setView({ kind: "retry" });
      }
    };
    void check();
    return () => controller.abort();
  }, [attempt, shopHost]);

  useEffect(() => {
    const hide = () => {
      // A browser can restore the document from its back-forward cache.
      // Erase the bearer token and uncontrolled form values before it does.
      token.current = null;
      formRef.current?.reset();
      inspectRequest.current?.abort();
      submitRequest.current?.abort();
    };
    const show = (event: PageTransitionEvent) => {
      if (event.persisted) {
        setSaving(false);
        setError("");
        setView({ kind: "invalid" });
      }
    };
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", show);
    return () => {
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", show);
      submitRequest.current?.abort();
    };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const rawToken = token.current;
    if (submitRequest.current || !rawToken || view.kind !== "form") return;

    const fields = new FormData(event.currentTarget);
    const field = (name: string) => String(fields.get(name) ?? "").trim();
    const bank = field("bank_name");
    const number = field("bank_account_number");
    const holder = field("bank_account_holder");
    if (!bank || bank.length > 120 || !holder || holder.length > 120 ||
        !/^[0-9]{4,34}$/.test(number) || fields.get("confirmed") !== "on") {
      setError("Kiểm tra lại ngân hàng, số tài khoản (4–34 chữ số), tên chủ tài khoản và ô xác nhận.");
      return;
    }

    const controller = new AbortController();
    submitRequest.current = controller;
    setSaving(true);
    setError("");
    try {
      const result = await requestLink("submit", shopHost, {
        token: rawToken,
        bank_name: bank,
        bank_account_number: number,
        bank_account_holder: holder,
        confirmed: true,
      }, controller.signal);
      if (controller.signal.aborted) return;
      if (result.kind === "ok" && typeof result.data === "object" && result.data !== null &&
        (result.data as { submitted?: unknown }).submitted === true) {
        token.current = null;
        setView({ kind: "success" });
      } else if (result.kind === "invalid") {
        token.current = null;
        setView({ kind: "invalid" });
      } else if (result.kind === "validation") {
        setError("Thông tin chưa hợp lệ. Vui lòng kiểm tra lại rồi gửi.");
      } else {
        setError("Chưa xác nhận được thông tin đã lưu. Bạn có thể thử lại hoặc liên hệ cửa hàng để kiểm tra.");
      }
    } finally {
      if (!controller.signal.aborted) setSaving(false);
      if (submitRequest.current === controller) submitRequest.current = null;
    }
  }

  return (
    <main className="min-h-screen bg-tenant-background px-4 py-10 text-tenant-foreground sm:py-16">
      <div className="mx-auto max-w-lg space-y-6 rounded-2xl border border-tenant-foreground/10 bg-tenant-surface p-5 shadow-sm sm:p-8">
        <header className="space-y-2">
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-tenant-primary">
            <LockKeyhole aria-hidden="true" className="size-4" /> Liên kết bảo mật
          </span>
          <h1 className="text-2xl font-bold">Thông tin nhận hoàn tiền</h1>
          <p className="text-sm text-tenant-foreground/70 break-all">{shopHost}</p>
        </header>

        {view.kind === "loading" && <p role="status">Đang xác minh liên kết…</p>}
        {view.kind === "invalid" && (
          <p role="alert" className="text-sm">
            Liên kết không còn hợp lệ. Hãy mở lại email hoặc liên hệ cửa hàng để được cấp liên kết mới nếu cần.
          </p>
        )}
        {view.kind === "retry" && (
          <div className="space-y-4 text-sm">
            <p role="alert">Chưa thể xác minh liên kết lúc này. Vui lòng thử lại.</p>
            <button type="button" className={buttonClass} onClick={() => {
              setView({ kind: "loading" });
              setAttempt((previous) => previous + 1);
            }}>Thử lại</button>
          </div>
        )}
        {view.kind === "success" && (
          <div role="status" className="flex items-start gap-3 rounded-lg border border-tenant-foreground/15 p-4">
            <CheckCircle2 aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-tenant-primary" />
            <div className="space-y-2">
              <p className="font-semibold">Đã gửi thông tin nhận hoàn tiền.</p>
              <p className="text-sm">Cửa hàng sẽ kiểm tra và xử lý khoản hoàn. Việc gửi thông tin không đồng nghĩa tiền đã được chuyển.</p>
            </div>
          </div>
        )}
        {view.kind === "form" && (
          <>
            <dl className="space-y-2 rounded-lg border border-tenant-foreground/15 bg-tenant-background p-4 text-sm">
              <div><dt className="text-tenant-foreground/70">Cửa hàng</dt><dd className="break-words font-semibold">{view.context.store_name}</dd></div>
              <div><dt className="text-tenant-foreground/70">Đơn hàng</dt><dd className="break-all font-semibold">{view.context.order_number}</dd></div>
              <div><dt className="text-tenant-foreground/70">Khoản hoàn đang xử lý</dt><dd className="font-semibold">{formatMoney(view.context.amount_dong)}</dd></div>
            </dl>
            <form ref={formRef} onSubmit={submit} method="post" autoComplete="off" aria-label="Tài khoản nhận hoàn tiền" className="space-y-4 text-sm">
              <p>Cung cấp tài khoản ngân hàng để cửa hàng xem xét hoàn tiền. Không nhập số thẻ, mật khẩu hay mã OTP.</p>
              <fieldset disabled={saving} className="space-y-4">
                <label className="block font-medium">Tên ngân hàng
                  <input className={inputClass} name="bank_name" maxLength={120} required />
                </label>
                <label className="block font-medium">Số tài khoản
                  <input className={inputClass} name="bank_account_number" type="text" inputMode="numeric"
                    pattern="[0-9]{4,34}" minLength={4} maxLength={34} title="Từ 4 đến 34 chữ số" required />
                </label>
                <label className="block font-medium">Tên chủ tài khoản
                  <input className={inputClass} name="bank_account_holder" maxLength={120} required />
                </label>
                <label className="flex items-start gap-2">
                  <input name="confirmed" type="checkbox" required className="mt-1" />
                  Tôi đã kiểm tra và xác nhận đây là tài khoản nhận khoản hoàn của đơn này.
                </label>
                <button type="submit" className={buttonClass}>{saving ? "Đang gửi…" : "Gửi thông tin nhận hoàn tiền"}</button>
              </fieldset>
              {error && <p role="alert">{error}</p>}
            </form>
          </>
        )}
      </div>
    </main>
  );
}
