"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import AiMessageText from "@/features/ai/AiMessageText";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Loader2,
  MessageCircle,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { buildAiMemberScope, getAiSettings } from "@/lib/aiAssistant";
import { queryKeys } from "@/lib/query-keys";
import { useAccessToken } from "@/lib/useAccessToken";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import {
  MAX_AI_MESSAGE_LENGTH,
  adminTopicLinks,
  buildMerchantSuggestions,
  effectiveChatCapabilities,
} from "../contract";
import { useAiChat } from "../useAiChat";
import MerchantAiOverview from "./MerchantAiOverview";
import { useMerchantAiOverview } from "./useMerchantAiOverview";
import type { AiChatMessage } from "../types";

const ASSISTANT_OPEN_INTENT_EVENT = "merchant-ai:open-intent";

const dispatchAssistantOpenIntent = (open: boolean) => {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<boolean>(ASSISTANT_OPEN_INTENT_EVENT, { detail: open }),
  );
};

const clearAssistantOpenIntent = () => dispatchAssistantOpenIntent(false);

const AssistantBubble = ({
  message,
  can,
}: {
  message: AiChatMessage;
  can: (permission: string) => boolean;
}) => {
  const links = adminTopicLinks(message.topic ?? null, can);
  const isEmpty = message.kind === "empty";
  const isRefusal = message.kind === "refusal";
  const text =
    message.text.trim() ||
    (isEmpty ? "Không tìm thấy dữ liệu phù hợp." : "Trợ lý chưa có câu trả lời.");

  return (
    <div className="min-w-0 max-w-[92%] space-y-2">
      <div
        className={`rounded-2xl border px-3.5 py-2.5 text-sm leading-relaxed ${
          isRefusal
            ? "border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning)]"
            : isEmpty
              ? "border-dashed border-[var(--app-border)] bg-[var(--app-muted)] text-[var(--app-muted-foreground)]"
              : "border-[var(--app-border)] bg-[var(--app-card)] text-[var(--app-card-foreground)]"
        }`}
      >
        {isRefusal ? (
          <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide">
            Ngoài phạm vi hỗ trợ
          </span>
        ) : null}
        {isEmpty ? (
          <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide">
            Chưa có dữ liệu phù hợp
          </span>
        ) : null}
        <AiMessageText text={text} />
      </div>

      {links.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-[var(--app-muted-foreground)]">
            Trang quản trị liên quan:
          </span>
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-2.5 py-1.5 text-xs font-semibold text-[var(--app-card-foreground)] transition-colors hover:border-[var(--app-focus)] hover:text-[var(--app-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
            >
              {link.label}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
};

function MerchantAiAssistantSession({
  tenantId,
  sessionKey,
  configured,
  capabilities,
  hidden,
  accessLoading,
  openRequested,
  onOpenRequested,
}: {
  tenantId: string;
  sessionKey: string;
  configured: boolean;
  capabilities: readonly string[];
  hidden: boolean;
  accessLoading: boolean;
  openRequested: boolean;
  onOpenRequested: () => void;
}) {
  const { can } = useAdminAccess();
  const panelId = useId();
  const inputId = useId();
  const launcherRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const [openState, setOpenState] = useState(false);
  const open = openState || openRequested;

  const suggestions = useMemo(() => buildMerchantSuggestions(capabilities).filter((suggestion) => configured || !["descriptions", "promotion_ideas"].includes(suggestion.topic)), [capabilities, configured]);
  const chatHeaders = useMemo(() => ({ "X-Tenant-Id": tenantId }), [tenantId]);
  const { messages, draft, setDraft, pending, error, send } = useAiChat({
    endpoint: "/admin/ai/chat",
    errorScope: "merchant",
    headers: chatHeaders,
  });

  const visible = !hidden && !accessLoading;
  const overview = useMerchantAiOverview(tenantId, `${sessionKey}:${panelId}`, open && visible);

  useEffect(() => {
    if (open && visible) {
      inputRef.current?.focus();
    }
  }, [open, visible]);

  useEffect(() => {
    if (!open || !visible) return;
    const log = logRef.current;
    if (!log) return;
    if (messages.length === 0 && !pending) return;
    log.scrollTop = log.scrollHeight;
  }, [open, visible, messages.length, pending]);

  if (!visible) {
    return null;
  }

  const closePanel = () => {
    setOpenState(false);
    if (openRequested) onOpenRequested();
    launcherRef.current?.focus();
  };

  const togglePanel = () => {
    if (open) {
      setOpenState(false);
      if (openRequested) onOpenRequested();
      return;
    }
    setOpenState(true);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (pending) return;
    await send();
  };

  const handleSuggestion = (prompt: string) => {
    if (pending) return;
    void send(prompt);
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
          className="fixed bottom-36 right-4 z-40 mb-[env(safe-area-inset-bottom)] flex max-h-[min(36rem,calc(100dvh_-_10rem_-_env(safe-area-inset-bottom)))] w-[min(24.375rem,calc(100vw_-_2rem))] min-w-0 flex-col overflow-hidden rounded-3xl border border-[var(--app-border)] bg-[var(--app-card)] text-[var(--app-card-foreground)] shadow-2xl sm:right-6 max-sm:z-50"
        >
          <div className="flex shrink-0 items-center gap-3 border-b border-[var(--app-border)] bg-[var(--app-card)] px-4 py-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--app-accent)] text-[var(--app-accent-foreground)]">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <h2
                id={`${panelId}-title`}
                className="truncate text-sm font-bold text-[var(--app-card-foreground)]"
              >
                Trợ lý AI
              </h2>
              <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-[var(--app-muted-foreground)]">
                <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
                Chỉ đọc dữ liệu
              </p>
            </div>
            <button
              type="button"
              onClick={closePanel}
              aria-label="Đóng trợ lý AI"
              title="Đóng trợ lý AI"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--app-muted-foreground)] transition-colors hover:bg-[var(--app-muted)] hover:text-[var(--app-card-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] max-sm:h-11 max-sm:w-11"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div
            ref={logRef}
            role="log"
            aria-live="polite"
            aria-relevant="additions"
            aria-busy={pending}
            className="min-h-0 min-w-0 flex-1 space-y-3 overflow-y-auto bg-[var(--app-canvas)] px-3.5 py-3"
          >
            <MerchantAiOverview query={overview} capabilities={capabilities} can={can} />
            {!configured && <p className="text-xs text-[var(--app-muted-foreground)]">Câu hỏi tự do cần cấu hình AI. Tóm tắt và tra cứu nhanh vẫn dùng được.</p>}
            {messages.length === 0 && configured ? (
              <div className="break-words rounded-2xl border border-[var(--app-border)] bg-[var(--app-card)] px-3.5 py-3 text-sm leading-relaxed text-[var(--app-muted-foreground)]">
                Hỏi tôi về sản phẩm, tồn kho, đơn hàng, doanh thu hoặc khuyến mãi. Tôi chỉ đọc
                dữ liệu và không tự thay đổi cửa hàng.
              </div>
            ) : null}

            {(messages.length === 0 || !configured) && suggestions.length > 0 && !pending ? (
              <div className="flex flex-wrap gap-2">
                {suggestions.map((suggestion) => (
                  <button
                    key={suggestion.prompt}
                    type="button"
                    onClick={() => handleSuggestion(suggestion.prompt)}
                    disabled={pending}
                    className="max-w-full rounded-full border border-[var(--app-border)] bg-[var(--app-muted)] px-3 py-1.5 text-left text-xs font-medium text-[var(--app-card-foreground)] transition-colors hover:border-[var(--app-focus)] hover:text-[var(--app-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-60 max-sm:min-h-10 max-sm:text-sm"
                  >
                    {suggestion.label}
                  </button>
                ))}
              </div>
            ) : null}

            {messages.map((message) =>
              message.role === "user" ? (
                <div key={message.id} className="flex justify-end">
                  <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl bg-[var(--app-primary)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--app-primary-foreground)]">
                    {message.text}
                  </p>
                </div>
              ) : (
                <AssistantBubble key={message.id} message={message} can={can} />
              ),
            )}

            {pending ? (
              <div
                role="status"
                className="flex w-fit items-center gap-2 rounded-2xl border border-[var(--app-border)] bg-[var(--app-card)] px-3.5 py-2.5 text-sm text-[var(--app-muted-foreground)]"
              >
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Đang trả lời...
              </div>
            ) : null}
          </div>

          {error ? (
            <p
              role="alert"
              className="shrink-0 break-words border-t border-[var(--app-border)] bg-[var(--app-danger-bg)] px-3.5 py-2 text-xs font-medium text-[var(--app-danger)] max-sm:text-sm"
            >
              {error}
            </p>
          ) : null}

          {configured && <form
            onSubmit={handleSubmit}
            className="flex min-w-0 shrink-0 items-end gap-2 border-t border-[var(--app-border)] bg-[var(--app-card)] p-3"
          >
            <label htmlFor={inputId} className="sr-only">
              Câu hỏi cho trợ lý AI
            </label>
            <textarea
              ref={inputRef}
              id={inputId}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  if (!pending) void send();
                }
              }}
              rows={1}
              maxLength={MAX_AI_MESSAGE_LENGTH}
              placeholder="Nhập câu hỏi (tối đa 500 ký tự)..."
              className="min-h-11 min-w-0 max-h-24 flex-1 resize-none rounded-xl border border-[var(--app-input)] bg-[var(--app-canvas)] px-3 py-2.5 text-base leading-snug text-[var(--app-card-foreground)] outline-none transition-colors placeholder:text-[var(--app-muted-foreground)] focus:border-[var(--app-focus)] focus:bg-[var(--app-card)] focus:ring-2 focus:ring-[var(--app-focus)] sm:text-sm"
            />
            <button
              type="submit"
              disabled={pending || draft.trim().length === 0}
              aria-label="Gửi"
              title="Gửi"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--app-primary)] text-[var(--app-primary-foreground)] transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--app-card)] disabled:cursor-not-allowed disabled:opacity-50 max-sm:h-12 max-sm:w-12"
            >
              {pending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </form>}
        </section>
      ) : null}

      <button
        ref={launcherRef}
        type="button"
        onClick={togglePanel}
        aria-label={open ? "Ẩn trợ lý AI" : "Mở trợ lý AI"}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-haspopup="dialog"
        className="fixed bottom-20 right-4 z-40 mb-[env(safe-area-inset-bottom)] inline-flex h-12 w-12 items-center justify-center rounded-full bg-[var(--app-primary)] text-[var(--app-primary-foreground)] shadow-xl transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--app-canvas)] sm:right-6 max-sm:z-50"
      >
        {open ? (
          <X className="h-5 w-5" aria-hidden="true" />
        ) : (
          <MessageCircle className="h-5 w-5" aria-hidden="true" />
        )}
        <span className="sr-only">Trợ lý AI</span>
      </button>
    </>
  );
}

/**
 * Persistent merchant assistant widget. The session is keyed by tenant,
 * member role/permissions/session token and the effective AI scope so identity
 * changes, disabling the assistant or removing permissions reset the
 * conversation and invalidate stale in-flight responses. Closing the panel or
 * navigating between normal admin pages keeps the session mounted.
 */
export default function MerchantAiAssistant({ hidden = false }: { hidden?: boolean }) {
  const pathname = usePathname() ?? "";
  const normalizedPathname = pathname.replace(/\/+$/, "") || "/";
  const { tenantId, role, permissions, loading } = useAdminAccess();
  const accessToken = useAccessToken();
  const memberScope = buildAiMemberScope({ role, permissions, token: accessToken });
  const [openRequested, setOpenRequested] = useState(false);

  const settingsQuery = useQuery({
    queryKey: queryKeys.adminAiSettings(tenantId, memberScope),
    queryFn: () => getAiSettings(tenantId ?? ""),
    enabled: !loading && Boolean(tenantId),
    retry: false,
    staleTime: 60_000,
  });

  const settings = settingsQuery.data ?? null;
  const capabilities = useMemo(
    () => effectiveChatCapabilities(settings?.capabilities ?? []),
    [settings],
  );

  useEffect(() => {
    const handleOpenIntent = (event: Event) => {
      setOpenRequested((event as CustomEvent<unknown>).detail === true);
    };
    window.addEventListener(ASSISTANT_OPEN_INTENT_EVENT, handleOpenIntent);
    return () => window.removeEventListener(ASSISTANT_OPEN_INTENT_EVENT, handleOpenIntent);
  }, []);

  useEffect(() => {
    if (normalizedPathname !== "/admin") return;
    if (typeof window === "undefined") return;
    try {
      const url = new URL(window.location.href);
      if (!url.searchParams.getAll("assistant").includes("open")) return;
      url.searchParams.delete("assistant");
      const nextUrl = `${url.pathname}${url.search}${url.hash}`;
      window.history.replaceState(window.history.state, "", nextUrl);
      dispatchAssistantOpenIntent(true);
    } catch {
      // Ignore malformed or unavailable history state; the widget still works normally.
    }
  }, [normalizedPathname]);

  const ready =
    !loading &&
    Boolean(tenantId) &&
    !settingsQuery.isError &&
    settings !== null &&
    settings.settings.merchant &&
    settings.plan_features?.ai_admin !== false &&
    capabilities.length > 0;

  useEffect(() => {
    if (!openRequested) return;
    if (!loading && (!tenantId || !settingsQuery.isPending) && !ready) {
      dispatchAssistantOpenIntent(false);
    }
  }, [openRequested, loading, tenantId, settingsQuery.isPending, ready]);

  if (
    !tenantId ||
    settingsQuery.isError ||
    !settings ||
    !settings.settings.merchant ||
    settings.plan_features?.ai_admin === false ||
    capabilities.length === 0
  ) {
    return null;
  }

  const sessionKey = `${tenantId}:${memberScope}:${settings.configured ? "1" : "0"}:${
    settings.settings.merchant ? "1" : "0"
  }:${capabilities.join(",")}`;

  return (
    <MerchantAiAssistantSession
      key={sessionKey}
      tenantId={tenantId}
      sessionKey={sessionKey}
      configured={settings.configured}
      capabilities={capabilities}
      hidden={hidden}
      accessLoading={loading}
      openRequested={openRequested}
      onOpenRequested={clearAssistantOpenIntent}
    />
  );
}
