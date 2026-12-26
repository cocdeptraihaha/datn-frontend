"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import AiMessageText from "@/features/ai/AiMessageText";
import Image from "next/image";
import { useParams, usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  ChevronRight,
  ImageOff,
  Loader2,
  MessageCircle,
  Package,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import customerApi, { getCustomerToken } from "@/lib/customerApi";
import { formatMoney } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import { useCustomerAuth } from "@/components/storefront/CustomerAuthProvider";
import {
  MAX_AI_MESSAGE_LENGTH,
  STOREFRONT_SUGGESTIONS,
  aiProductHref,
  parseStorefrontStatus,
} from "../contract";
import { useAiChat } from "../useAiChat";
import type { AiChatMessage, AiChatProduct } from "../types";

const isExcludedRoute = (pathname: string): boolean =>
  pathname.startsWith("/checkout") ||
  pathname.startsWith("/admin") ||
  pathname.startsWith("/superadmin");

const ProductChatCard = ({
  product,
  ordinal,
  onNavigate,
}: {
  product: AiChatProduct;
  ordinal: number;
  onNavigate: () => void;
}) => (
  <li>
    <Link
      href={aiProductHref(product)}
      onClick={onNavigate}
      className="group flex items-center gap-3 rounded-2xl border border-tenant-foreground/10 bg-tenant-surface p-2.5 text-tenant-foreground shadow-sm transition-colors hover:border-tenant-primary/40 hover:bg-tenant-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary"
    >
      <span className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-tenant-background">
        {product.image_url ? (
          <Image
            src={product.image_url}
            alt={product.name}
            width={56}
            height={56}
            unoptimized
            className="h-full w-full object-cover"
          />
        ) : (
          <ImageOff className="h-5 w-5 text-tenant-foreground/35" aria-hidden="true" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 block break-words text-sm font-semibold leading-snug">
          <span className="mr-1 font-mono text-xs sf-muted" aria-label={`Sản phẩm thứ ${ordinal}`}>{ordinal}.</span>
          {product.name}
        </span>
        <span className="mt-1 block text-sm font-bold tracking-tight text-tenant-foreground">
          {formatMoney(product.price)}
        </span>
      </span>
      <ChevronRight
        className="h-4 w-4 shrink-0 text-tenant-foreground/40 transition-transform group-hover:translate-x-0.5"
        aria-hidden="true"
      />
    </Link>
  </li>
);

const AssistantMessage = ({
  message,
  onNavigate,
}: {
  message: AiChatMessage;
  onNavigate: () => void;
}) => {
  const products = message.products ?? [];
  const isEmpty = message.kind === "empty";
  const text =
    message.text.trim() ||
    (isEmpty ? "Không tìm thấy thông tin phù hợp." : "Trợ lý chưa có câu trả lời.");

  return (
    <div className="min-w-0 max-w-[92%] space-y-2">
      <div
        className={`rounded-2xl border px-3.5 py-2.5 text-sm leading-relaxed ${
          message.kind === "refusal"
            ? "border-tenant-foreground/15 bg-tenant-background text-tenant-foreground"
            : "border-tenant-foreground/10 bg-tenant-surface text-tenant-foreground"
        }`}
      >
        {message.kind === "refusal" ? (
          <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-tenant-foreground/55">
            Ngoài phạm vi hỗ trợ
          </span>
        ) : null}
        {isEmpty ? (
          <span className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-tenant-foreground/55">
            <Package className="h-3.5 w-3.5" aria-hidden="true" />
            Chưa có kết quả
          </span>
        ) : null}
        <AiMessageText text={text} />
      </div>

      {products.length > 0 ? (
        <ul className="space-y-2" aria-label="Sản phẩm liên quan">
          {products.map((product, index) => (
            <ProductChatCard key={product.id} product={product} ordinal={index + 1} onNavigate={onNavigate} />
          ))}
        </ul>
      ) : null}
    </div>
  );
};

function StorefrontChatWidgetSession({
  tenantKey,
  hidden,
}: {
  tenantKey: string;
  hidden: boolean;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const inputId = useId();
  const launcherRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const statusQuery = useQuery({
    queryKey: queryKeys.aiStorefrontStatus(tenantKey),
    queryFn: async () => parseStorefrontStatus((await customerApi.get("/ai/storefront/status")).data),
    enabled: !hidden,
    retry: false,
    staleTime: 60_000,
  });

  const { messages, draft, setDraft, pending, error, send, clear } = useAiChat({
    endpoint: "/ai/storefront/chat",
    errorScope: "storefront",
  });

  useEffect(() => {
    if (open) {
      inputRef.current?.focus();
    }
  }, [open]);

  useEffect(() => {
    if (open) messagesEndRef.current?.scrollIntoView?.({ block: "nearest" });
  }, [open, messages.length, pending]);

  const statusEnabled = statusQuery.data === true;
  if (hidden || !statusEnabled) {
    return null;
  }

  const closePanel = () => {
    setOpen(false);
    launcherRef.current?.focus();
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (pending) return;
    await send();
  };

  const handleSuggestion = (suggestion: string) => {
    if (pending) return;
    void send(suggestion);
  };

  return (
    <>
      {open ? (
        <section
          id={panelId}
          role="dialog"
          aria-modal="false"
          aria-labelledby={`${panelId}-title`}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.stopPropagation();
              closePanel();
            }
          }}
          className="fixed bottom-36 left-4 z-40 mb-[env(safe-area-inset-bottom)] flex max-h-[min(36rem,calc(100dvh_-_10rem_-_env(safe-area-inset-bottom)))] w-[min(24rem,calc(100vw_-_2rem))] min-w-0 flex-col overflow-hidden rounded-3xl border border-tenant-foreground/10 bg-tenant-surface text-tenant-foreground shadow-2xl shadow-tenant-foreground/20 sm:left-6"
        >
          <div className="flex shrink-0 items-center gap-3 border-b border-tenant-foreground/10 bg-tenant-surface px-4 py-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-tenant-primary text-tenant-primary-foreground">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <h2
                id={`${panelId}-title`}
                className="truncate text-sm font-bold text-tenant-foreground"
              >
                Trợ lý sản phẩm
              </h2>
              <p className="truncate text-xs sf-muted">
                Hỏi về sản phẩm, giá và so sánh
              </p>
            </div>
            <button
              type="button"
              onClick={() => { clear(); inputRef.current?.focus(); }}
              aria-label="Bắt đầu cuộc trò chuyện mới"
              title="Bắt đầu cuộc trò chuyện mới"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-tenant-foreground/60 transition-colors hover:bg-tenant-background hover:text-tenant-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary max-sm:h-11 max-sm:w-11"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={closePanel}
              aria-label="Đóng trợ lý sản phẩm"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-tenant-foreground/60 transition-colors hover:bg-tenant-background hover:text-tenant-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary max-sm:h-11 max-sm:w-11"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div
            role="log"
            aria-live="polite"
            aria-relevant="additions"
            aria-busy={pending}
            className="min-h-0 min-w-0 flex-1 space-y-3 overflow-y-auto bg-tenant-background/60 px-3.5 py-3"
          >
            {messages.length === 0 ? (
              <div className="rounded-2xl border border-tenant-foreground/10 bg-tenant-surface px-3.5 py-3 text-sm leading-relaxed text-tenant-foreground">
                Xin chào! Tôi có thể tìm sản phẩm theo danh mục và khoảng giá, xem giá và so sánh. Sau khi tìm, bạn có thể hỏi “cái thứ hai” hoặc “loại rẻ hơn” trong vòng 15 phút.
              </div>
            ) : null}

            {messages.length === 0 && !pending ? (
              <div className="flex flex-wrap gap-2">
                {STOREFRONT_SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => handleSuggestion(suggestion)}
                    disabled={pending}
                    className="max-w-full rounded-full border border-tenant-foreground/15 bg-tenant-background px-3 py-1.5 text-left text-xs font-medium text-tenant-foreground transition-colors hover:border-tenant-primary/50 hover:bg-tenant-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary disabled:cursor-not-allowed disabled:opacity-60 max-sm:min-h-10 max-sm:text-sm"
                  >
                    {suggestion}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => { setDraft("Tìm sản phẩm dưới "); inputRef.current?.focus(); }}
                  className="rounded-full border border-tenant-foreground/15 bg-tenant-background px-3 py-1.5 text-left text-xs font-medium text-tenant-foreground transition-colors hover:border-tenant-primary/50 hover:bg-tenant-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary max-sm:min-h-10 max-sm:text-sm"
                >
                  Nhập ngân sách khác
                </button>
                <button
                  type="button"
                  onClick={() => { setDraft("Tìm sản phẩm từ "); inputRef.current?.focus(); }}
                  className="rounded-full border border-tenant-foreground/15 bg-tenant-background px-3 py-1.5 text-left text-xs font-medium text-tenant-foreground transition-colors hover:border-tenant-primary/50 hover:bg-tenant-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary max-sm:min-h-10 max-sm:text-sm"
                >
                  Nhập khoảng giá
                </button>
              </div>
            ) : null}

            {messages.map((message) =>
              message.role === "user" ? (
                <div key={message.id} className="flex justify-end">
                  <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl bg-tenant-primary px-3.5 py-2.5 text-sm leading-relaxed text-tenant-primary-foreground">
                    {message.text}
                  </p>
                </div>
              ) : (
                <AssistantMessage
                  key={message.id}
                  message={message}
                  onNavigate={() => setOpen(false)}
                />
              ),
            )}

            {!pending && messages.at(-1)?.role === "assistant" && (messages.at(-1)?.products?.length ?? 0) > 0 ? (
              <div className="flex flex-wrap gap-2" aria-label="Gợi ý câu hỏi tiếp theo">
                {[
                  "Loại rẻ hơn",
                  ...((messages.at(-1)?.products?.length ?? 0) >= 2 ? ["Cái thứ hai", "So sánh cái thứ nhất và thứ hai"] : []),
                ].map((suggestion) => (
                  <button key={suggestion} type="button" onClick={() => handleSuggestion(suggestion)}
                    className="max-w-full rounded-full border border-tenant-foreground/15 bg-tenant-background px-3 py-1.5 text-xs font-medium text-left text-tenant-foreground hover:border-tenant-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary max-sm:min-h-10">
                    {suggestion}
                  </button>
                ))}
              </div>
            ) : null}
            {pending ? (
              <div
                role="status"
                className="flex items-center gap-2 rounded-2xl border border-tenant-foreground/10 bg-tenant-surface px-3.5 py-2.5 text-sm sf-muted"
              >
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Đang trả lời...
              </div>
            ) : null}
            <div ref={messagesEndRef} aria-hidden="true" />
          </div>

          {error ? (
            <p
              role="alert"
              className="shrink-0 border-t border-tenant-foreground/10 bg-tenant-background px-3.5 py-2 text-xs font-medium text-tenant-foreground max-sm:text-sm"
            >
              {error}
            </p>
          ) : null}

          <form
            onSubmit={handleSubmit}
            className="flex min-w-0 shrink-0 items-end gap-2 border-t border-tenant-foreground/10 bg-tenant-surface p-3"
          >
            <label htmlFor={inputId} className="sr-only">
              Nhập câu hỏi cho trợ lý sản phẩm
            </label>
            <textarea
              ref={inputRef}
              id={inputId}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  if (!pending) void send();
                }
              }}
              rows={1}
              maxLength={MAX_AI_MESSAGE_LENGTH}
              placeholder="Ví dụ: từ 500k đến 1tr..."
              className="min-h-11 min-w-0 max-h-24 flex-1 resize-none rounded-xl border border-tenant-foreground/15 bg-tenant-background px-3 py-2.5 text-base leading-snug text-tenant-foreground outline-none transition-colors placeholder:text-tenant-foreground/45 focus:border-tenant-primary focus:ring-2 focus:ring-tenant-primary/25 sm:text-sm"
            />
            <button
              type="submit"
              disabled={pending || draft.trim().length === 0}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-tenant-primary text-tenant-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-surface disabled:cursor-not-allowed disabled:opacity-50 max-sm:h-12 max-sm:w-12"
              aria-label="Gửi câu hỏi"
            >
              {pending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </form>
        </section>
      ) : null}

      <button
        ref={launcherRef}
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-label={open ? "Ẩn trợ lý sản phẩm" : "Mở trợ lý sản phẩm"}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        className="fixed bottom-20 left-4 z-40 mb-[env(safe-area-inset-bottom)] inline-flex h-12 w-12 items-center justify-center rounded-full bg-tenant-primary text-tenant-primary-foreground shadow-xl shadow-tenant-primary/25 transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-background sm:left-6 max-sm:h-12 max-sm:w-12"
      >
        {open ? (
          <X className="h-5 w-5" aria-hidden="true" />
        ) : (
          <MessageCircle className="h-5 w-5" aria-hidden="true" />
        )}
        <span className="sr-only">Trợ lý sản phẩm</span>
      </button>
    </>
  );
}

/**
 * Remounts the chat session for each store host and customer account so the
 * conversation, open panel and drafts never leak across sessions.
 */
export default function StorefrontChatWidget() {
  const pathname = usePathname() ?? "";
  const params = useParams();
  const storeParam = (params as { store?: string | string[] } | null)?.store;
  const storeSlug = typeof storeParam === "string" ? storeParam : "";
  const hostname = typeof window === "undefined" ? "" : window.location.hostname;
  const tenantKey = `${storeSlug}@${hostname}`;
  const { account, loading } = useCustomerAuth();
  // Sanctum’s numeric token ID identifies a login session, without placing
  // the secret portion of its bearer credential in a React key or chat.
  const tokenId = /^(\d+)\|/.exec(getCustomerToken() ?? "")?.[1] ?? "guest";
  const resetKey = `${tenantKey}:${account?.id ?? "guest"}:${tokenId}`;

  return (
    <StorefrontChatWidgetSession
      key={resetKey}
      tenantKey={tenantKey}
      hidden={loading || isExcludedRoute(pathname)}
    />
  );
}
