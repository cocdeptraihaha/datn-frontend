"use client";

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import AiMessageText from "@/features/ai/AiMessageText";
import {
  AlertTriangle,
  Loader2,
  RefreshCw,
  Send,
  Sparkles,
  Undo2,
} from "lucide-react";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import type { AiSettings } from "@/lib/aiAssistant";
import {
  AI_LAYOUT_ACTION_SETTING_KEY,
  AI_LAYOUT_MAX_PROMPT,
  buildAiLayoutChange,
  buildAiLayoutContext,
  collectTopLevelBlocks,
  isAiLayoutActionAllowedForPage,
  layoutDataSignature,
  type AiLayoutAction,
  type AiLayoutPage,
  type AiLayoutPayload,
  type AiLayoutResponse,
} from "@/page-builder/editor/ai-layout-model";
import {
  describeAiLayoutError,
  fetchAiLayoutSettings,
  requestAiLayout,
} from "@/page-builder/editor/ai-layout-service";
import type { SitePageData } from "@/page-builder/types";

const ALL_ACTIONS: readonly AiLayoutAction[] = ["create", "reorder", "colors", "copy"];

const isAiLayoutAction = (value: unknown): value is AiLayoutAction =>
  typeof value === "string" && (ALL_ACTIONS as readonly string[]).includes(value);

/** Measure wrapped content without growing the editor canvas or its sidebar. */
function resizePromptInput(textarea: HTMLTextAreaElement, panel: HTMLElement | null, header: HTMLElement | null, composer: HTMLElement | null) {
  if (textarea.clientWidth === 0) return; // Hidden plugin tab; resize on reveal.
  const previousScroll = textarea.scrollTop;
  const caretAtEnd = textarea.ownerDocument.activeElement === textarea &&
    textarea.selectionStart === textarea.value.length &&
    textarea.selectionEnd === textarea.value.length;

  // Clear the last measured height so deletions and resets shrink as well.
  // The CSS min/max height owns the responsive cap.
  textarea.style.height = "auto";
  textarea.style.overflowY = "hidden";
  const borderHeight = textarea.offsetHeight - textarea.clientHeight;
  const naturalHeight = textarea.scrollHeight + borderHeight;
  // On phones Puck uses a short, shared bottom drawer rather than a full
  // viewport-height sidebar. Reserve the pinned header, composer chrome and
  // a little scrollable conversation area; never push Send below the drawer.
  const form = textarea.parentElement;
  const chromeHeight = composer && form ? composer.offsetHeight - form.offsetHeight : 0;
  const panelLimit = panel && header && composer
    ? Math.max(40, panel.clientHeight - header.offsetHeight - chromeHeight - Math.min(48, Math.round(panel.clientHeight * 0.12)))
    : naturalHeight;
  textarea.style.height = `${Math.min(naturalHeight, panelLimit)}px`;
  const isCapped = textarea.scrollHeight > textarea.clientHeight + 1;
  textarea.style.overflowY = isCapped ? "auto" : "hidden";
  textarea.scrollTop = isCapped ? (caretAtEnd ? textarea.scrollHeight : previousScroll) : 0;
}

type RequestResult = {
  id: string;
  action: AiLayoutAction;
  response: AiLayoutResponse;
  nextData: SitePageData;
  baseData: SitePageData;
  baseSignature: string;
  summary: string;
  changed: boolean;
};

type UndoSnapshot = {
  previousData: SitePageData;
  appliedSignature: string;
  proposalId: string;
  pageKey: string;
  tenantId: string | null;
};

type ChatMessage =
  | { id: string; role: "user"; text: string }
  | { id: string; role: "assistant"; kind: "proposal"; proposal: RequestResult }
  | { id: string; role: "assistant"; kind: "error"; text: string };

export type AiLayoutPanelProps = {
  currentData: SitePageData;
  getDraftData: () => SitePageData | null;
  onApplyDraft: (nextData: SitePageData) => void;
  page?: AiLayoutPage;
  pageKey?: string;
  onClose?: () => void;
};

type SessionProps = {
  tenantId: string | null;
  accessLoading: boolean;
  hasPagePermission: boolean;
  page: AiLayoutPage;
  pageKey: string;
  currentData: SitePageData;
  getDraftData: () => SitePageData | null;
  onApplyDraft: (nextData: SitePageData) => void;
};

function AiLayoutPanelSession({
  tenantId,
  accessLoading,
  hasPagePermission,
  page,
  pageKey,
  currentData,
  getDraftData,
  onApplyDraft,
}: SessionProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const headerRef = useRef<HTMLDivElement | null>(null);
  const composerRef = useRef<HTMLDivElement | null>(null);
  const promptCountId = useId();
  const logRef = useRef<HTMLDivElement | null>(null);

  const [settings, setSettings] = useState<AiSettings | null>(null);
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [settingsReload, setSettingsReload] = useState(0);

  const [prompt, setPrompt] = useState("");
  const [pending, setPending] = useState(false);
  const pendingRef = useRef(false);
  const sequenceRef = useRef(0);
  const messageIdRef = useRef(0);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [appliedProposalId, setAppliedProposalId] = useState<string | null>(null);
  const [undo, setUndo] = useState<UndoSnapshot | null>(null);
  const [undoConfirmProposalId, setUndoConfirmProposalId] = useState<string | null>(null);

  const canFetchSettings = Boolean(!accessLoading && tenantId && hasPagePermission);

  useEffect(() => {
    if (!canFetchSettings || !tenantId) {
      return;
    }

    let active = true;
    fetchAiLayoutSettings(tenantId)
      .then((loaded) => {
        if (!active) return;
        setSettings(loaded);
        setSettingsError(null);
      })
      .catch((loadError) => {
        if (!active) return;
        setSettings(null);
        setSettingsError(describeAiLayoutError(loadError));
      })
      .finally(() => {
        if (active) setSettingsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [canFetchSettings, settingsReload, tenantId]);

  useEffect(
    () => () => {
      sequenceRef.current += 1;
      pendingRef.current = false;
    },
    [],
  );

  useEffect(() => {
    const log = logRef.current;
    if (!log) return;
    if (messages.length === 0 && !pending) return;
    log.scrollTop = log.scrollHeight;
  }, [messages, pending]);

  const draftSignature = useMemo(() => layoutDataSignature(currentData), [currentData]);
  const sourceCollection = useMemo(() => collectTopLevelBlocks(currentData), [currentData]);

  const availableActions = useMemo(
    () =>
      settings && settings.plan_features?.ai_puck !== false
        ? ALL_ACTIONS.filter(
            (action) =>
              isAiLayoutActionAllowedForPage(page, action) &&
              settings.settings[AI_LAYOUT_ACTION_SETTING_KEY[action]] === true,
          )
        : [],
    [page, settings],
  );

  const assistantReady = Boolean(
    !accessLoading &&
      hasPagePermission &&
      tenantId &&
      settings?.configured &&
      settings.settings.merchant && settings.plan_features?.ai_puck !== false,
  );

  const settingsStillLoading = canFetchSettings && settingsLoading;
  const loadingAccessOrSettings =
    accessLoading || (settingsStillLoading && !settings && !settingsError);

  useLayoutEffect(() => {
    if (textareaRef.current) resizePromptInput(textareaRef.current, panelRef.current, headerRef.current, composerRef.current);
  }, [prompt, loadingAccessOrSettings, settingsError, error]);

  useLayoutEffect(() => {
    const textarea = textareaRef.current;
    const form = textarea?.parentElement;
    const panel = panelRef.current;
    const header = headerRef.current;
    const composer = composerRef.current;
    if (!textarea || !form || !panel || !header || !composer) return;
    const resize = () => resizePromptInput(textarea, panel, header, composer);
    const readLayout = () => [form.clientWidth, panel.clientHeight, header.offsetHeight, composer.offsetHeight - form.offsetHeight].join(":");
    let layout = readLayout();
    // React only to width/available space/chrome changes, not the textarea's
    // own height, preventing a resize-observer loop while typing.
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => {
      const next = readLayout();
      if (next !== layout) {
        layout = next;
        resize();
      }
    });
    [form, panel, header, composer].forEach((element) => observer?.observe(element));
    window.addEventListener("resize", resize);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", resize);
    };
  }, [loadingAccessOrSettings, settingsError]);

  let unavailableReason: string | null = null;
  if (!accessLoading && !settingsStillLoading && !settingsError) {
    if (!hasPagePermission) {
      unavailableReason = "Bạn không có quyền thiết kế trang của cửa hàng.";
    } else if (!tenantId) {
      unavailableReason = "Chưa xác định được cửa hàng đang quản lý.";
    } else if (!settings) {
      unavailableReason = "Không tải được cài đặt trợ lý AI.";
    } else if (settings.plan_features?.ai_puck === false) {
      unavailableReason = "AI thiết kế giao diện không thuộc gói cước hiện tại.";
    } else if (!settings.configured) {
      unavailableReason = "Trợ lý AI chưa được cấu hình.";
    } else if (!settings.settings.merchant) {
      unavailableReason = "Trợ lý AI cho merchant đang tắt.";
    } else if (availableActions.length === 0) {
      unavailableReason = page !== "home" && settings.settings.layout_colors
        ? "AI đổi màu dùng chung chỉ hoạt động ở trang chủ. Mở Màu sắc trên thanh công cụ để chỉnh."
        : "Chưa bật tính năng bố cục AI nào.";
    }
  }

  const blockReason =
    assistantReady && availableActions.length > 0 ? sourceCollection.error : null;

  const canGenerate =
    assistantReady &&
    !pending &&
    availableActions.length > 0 &&
    !blockReason &&
    prompt.trim().length > 0 &&
    prompt.trim().length <= AI_LAYOUT_MAX_PROMPT;

  const latestProposalId = useMemo(() => {
    for (let index = messages.length - 1; index >= 0; index -= 1) {
      const message = messages[index];
      if (message.role === "assistant" && message.kind === "proposal") {
        return message.proposal.id;
      }
    }
    return null;
  }, [messages]);

  const handleRetrySettings = () => {
    setSettings(null);
    setSettingsError(null);
    setSettingsLoading(true);
    setSettingsReload((value) => value + 1);
  };

  const appendMessage = (message: ChatMessage) => {
    setMessages((current) => [...current, message]);
  };

  const handleGenerate = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!canGenerate || pendingRef.current || !tenantId) {
      return;
    }
    const trimmedPrompt = prompt.trim();
    if (!trimmedPrompt) {
      setError("Vui lòng nhập yêu cầu.");
      return;
    }
    if (trimmedPrompt.length > AI_LAYOUT_MAX_PROMPT) {
      setError(`Yêu cầu tối đa ${AI_LAYOUT_MAX_PROMPT} ký tự.`);
      return;
    }

    const baseData = getDraftData() ?? currentData;
    const baseCollection = collectTopLevelBlocks(baseData);
    if (baseCollection.error) {
      setError(baseCollection.error);
      return;
    }
    const baseSignature = layoutDataSignature(baseData);
    const sequence = ++sequenceRef.current;
    const userMessageId = `user-${++messageIdRef.current}`;

    pendingRef.current = true;
    setPending(true);
    setError(null);
    setUndoConfirmProposalId(null);
    setPrompt("");
    appendMessage({ id: userMessageId, role: "user", text: trimmedPrompt });

    try {
      const payload: AiLayoutPayload = {
        action: "auto",
        page,
        prompt: trimmedPrompt,
        blocks: baseCollection.blocks,
        context: buildAiLayoutContext(baseData),
      };
      const response = await requestAiLayout(tenantId, payload);
      if (sequence !== sequenceRef.current) {
        return;
      }
      const responseAction: unknown = response.action;
      if (!isAiLayoutAction(responseAction)) {
        setPrompt((current) => (current.length > 0 ? current : trimmedPrompt));
        appendMessage({
          id: `assistant-${++messageIdRef.current}`,
          role: "assistant",
          kind: "error",
          text: "Phản hồi AI thiếu hành động hợp lệ.",
        });
        return;
      }
      if (
        !isAiLayoutActionAllowedForPage(page, responseAction) ||
        !availableActions.includes(responseAction)
      ) {
        setPrompt((current) => (current.length > 0 ? current : trimmedPrompt));
        appendMessage({
          id: `assistant-${++messageIdRef.current}`,
          role: "assistant",
          kind: "error",
          text: "Thao tác AI đề xuất không được phép.",
        });
        return;
      }
      const change = buildAiLayoutChange({
        action: responseAction,
        page,
        baseData,
        response,
        selectedMediaIds: [],
        mediaLibrary: [],
      });
      if (sequence !== sequenceRef.current) {
        return;
      }
      const proposalId = `proposal-${++messageIdRef.current}`;
      appendMessage({
        id: `assistant-${++messageIdRef.current}`,
        role: "assistant",
        kind: "proposal",
        proposal: {
          id: proposalId,
          action: responseAction,
          response,
          nextData: change.data,
          baseData,
          baseSignature,
          summary: change.summary,
          changed: change.changed,
        },
      });
    } catch (requestError) {
      if (sequence !== sequenceRef.current) {
        return;
      }
      setPrompt((current) => (current.length > 0 ? current : trimmedPrompt));
      appendMessage({
        id: `assistant-${++messageIdRef.current}`,
        role: "assistant",
        kind: "error",
        text: describeAiLayoutError(requestError),
      });
    } finally {
      if (sequence === sequenceRef.current) {
        pendingRef.current = false;
        setPending(false);
      }
    }
  };

  const handleApply = (proposal: RequestResult) => {
    if (!proposal || pending || appliedProposalId === proposal.id || !proposal.changed) {
      return;
    }
    if (!assistantReady) {
      return;
    }
    const latest = getDraftData() ?? currentData;
    if (layoutDataSignature(latest) !== proposal.baseSignature) {
      setError("Bản nháp đã thay đổi, hãy tạo lại.");
      return;
    }
    setError(null);
    setUndoConfirmProposalId(null);
    onApplyDraft(proposal.nextData);
    setUndo({
      previousData: proposal.baseData,
      appliedSignature: layoutDataSignature(proposal.nextData),
      proposalId: proposal.id,
      pageKey,
      tenantId,
    });
    setAppliedProposalId(proposal.id);
  };

  const isUndoSnapshotInScope = (snapshot: UndoSnapshot, proposalId: string) =>
    snapshot.proposalId === proposalId &&
    snapshot.pageKey === pageKey &&
    snapshot.tenantId === tenantId;

  const restoreUndoSnapshot = (snapshot: UndoSnapshot) => {
    setError(null);
    setUndoConfirmProposalId(null);
    onApplyDraft(snapshot.previousData);
    setUndo(null);
    setAppliedProposalId(null);
  };

  const handleUndo = (proposalId: string) => {
    if (
      !undo ||
      pending ||
      appliedProposalId !== proposalId ||
      !isUndoSnapshotInScope(undo, proposalId)
    ) {
      return;
    }
    const latest = getDraftData() ?? currentData;
    if (layoutDataSignature(latest) !== undo.appliedSignature) {
      setError(null);
      setUndoConfirmProposalId(proposalId);
      return;
    }
    restoreUndoSnapshot(undo);
  };

  const handleConfirmUndo = (proposalId: string) => {
    if (
      !undo ||
      pending ||
      appliedProposalId !== proposalId ||
      undoConfirmProposalId !== proposalId ||
      !isUndoSnapshotInScope(undo, proposalId)
    ) {
      return;
    }
    restoreUndoSnapshot(undo);
  };

  const handleCancelUndo = () => {
    setUndoConfirmProposalId(null);
    setError(null);
  };

  const disclosure = (
    <>
      <p className="mt-1 text-[11px] leading-snug text-[var(--app-muted-foreground)]">
        Toàn bộ cây khối của bản nháp (mã, loại, thứ tự và nội dung ngắn),
        cùng dữ liệu sản phẩm, danh mục và ảnh thu nhỏ được cấp quyền có thể được gửi tới Gemini
        để tạo gợi ý bố cục.
      </p>
      {page !== "home" ? (
        <p className="mt-1 text-[11px] leading-snug text-[var(--app-muted-foreground)]">
          Màu sắc dùng chung toàn cửa hàng được chỉnh tại trang chủ qua Màu sắc trên thanh công cụ.
        </p>
      ) : null}
    </>
  );
  return (
    <div
      ref={panelRef}
      data-testid="ai-layout-panel"
      className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[var(--app-card)] text-[var(--app-card-foreground)]"
    >
      <div ref={headerRef} className="shrink-0 border-b border-[var(--app-border)] px-3 py-2.5 max-sm:py-1.5">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--app-card-foreground)]">
          <Sparkles className="h-4 w-4 shrink-0 text-[var(--app-primary)]" aria-hidden />
          Trợ lý AI
        </h2>
        <div className="hidden sm:block">{disclosure}</div>
      </div>

      {loadingAccessOrSettings ? (
        <div
          role="status"
          className="m-3 flex items-center justify-center gap-2 text-xs text-[var(--app-muted-foreground)]"
        >
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          Đang tải...
        </div>
      ) : settingsError ? (
        <div
          role="alert"
          className="m-3 flex flex-col items-start gap-2 rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] p-3 text-xs text-[var(--app-danger)]"
        >
          <p className="min-w-0">{settingsError}</p>
          <button
            type="button"
            onClick={handleRetrySettings}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--app-card-foreground)] hover:bg-[var(--app-accent)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden />
            Thử lại
          </button>
        </div>
      ) : (
        <>
          <div
            ref={logRef}
            role="log"
            aria-live="polite"
            aria-relevant="additions"
            aria-busy={pending}
            className="min-h-0 min-w-0 flex-1 space-y-2.5 overflow-y-auto bg-[var(--app-canvas)] px-3 py-3"
          >
            <div className="sm:hidden">{disclosure}</div>
            {unavailableReason ? (
              <div
                role="status"
                className="flex items-start gap-2 rounded-xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-3 py-2 text-xs text-[var(--app-warning)]"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <div className="min-w-0 space-y-1">
                  <p>{unavailableReason}</p>
                  {hasPagePermission && tenantId ? (
                    <Link
                      href="/admin/ai/settings"
                      className="inline-flex font-semibold underline underline-offset-2 hover:no-underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
                    >
                      Mở Cài đặt AI
                    </Link>
                  ) : null}
                </div>
              </div>
            ) : null}

            {messages.map((message) => {
              if (message.role === "user") {
                return (
                  <div key={message.id} className="flex justify-end">
                    <p className="max-w-[88%] whitespace-pre-wrap break-words rounded-2xl bg-[var(--app-primary)] px-3 py-2 text-xs leading-relaxed text-[var(--app-primary-foreground)]">
                      {message.text}
                    </p>
                  </div>
                );
              }

              if (message.kind === "error") {
                return (
                  <div key={message.id} className="flex justify-start">
                    <div
                      role="alert"
                      className="min-w-0 max-w-[92%] rounded-2xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3 py-2 text-xs leading-relaxed text-[var(--app-danger)]"
                    >
                      <AiMessageText text={message.text} />
                    </div>
                  </div>
                );
              }

              const { proposal } = message;
              if (proposal.id !== latestProposalId) {
                return (
                  <div key={message.id} className="flex justify-start">
                    <div
                      data-testid="ai-layout-assistant-reply"
                      className="min-w-0 max-w-[92%] rounded-2xl border border-[var(--app-border)] bg-[var(--app-card)] px-3 py-2 text-xs leading-relaxed text-[var(--app-card-foreground)]"
                    >
                      <AiMessageText text={proposal.summary} />
                    </div>
                  </div>
                );
              }

              const isApplied = appliedProposalId === proposal.id;
              const isStale = !isApplied && proposal.baseSignature !== draftSignature;
              const canRequestUndo = Boolean(
                undo &&
                  undo.proposalId === proposal.id &&
                  undo.pageKey === pageKey &&
                  undo.tenantId === tenantId &&
                  isApplied &&
                  !pending,
              );
              const hasSubsequentEdits = Boolean(
                canRequestUndo && undo && draftSignature !== undo.appliedSignature,
              );
              const isConfirmingUndo =
                undoConfirmProposalId === proposal.id && hasSubsequentEdits;

              return (
                <div key={message.id} className="min-w-0 space-y-1.5">
                  <div className="flex justify-start">
                    <div
                      data-testid="ai-layout-assistant-reply"
                      className="min-w-0 max-w-[92%] rounded-2xl border border-[var(--app-border)] bg-[var(--app-card)] px-3 py-2 text-xs leading-relaxed text-[var(--app-card-foreground)]"
                    >
                      <AiMessageText text={proposal.summary} />
                    </div>
                  </div>
                  <div className="min-w-0 space-y-1.5 pl-0.5">
                    {isStale ? (
                      <p role="alert" className="text-[11px] text-[var(--app-warning)]">
                        Bản nháp đã thay đổi, hãy tạo lại.
                      </p>
                    ) : null}
                    {isApplied ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleUndo(proposal.id)}
                          disabled={!canRequestUndo || pending}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--app-card-foreground)] hover:bg-[var(--app-accent)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-55"
                        >
                          <Undo2 className="h-3.5 w-3.5" aria-hidden />
                          Hoàn tác
                        </button>
                        {isConfirmingUndo ? (
                          <div
                            role="alertdialog"
                            aria-label="Xác nhận hoàn tác thay đổi AI"
                            className="space-y-1.5 rounded-lg border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] p-2 text-[11px] text-[var(--app-warning)]"
                          >
                            <p className="flex items-start gap-1.5 leading-relaxed">
                              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                              <span>Bản nháp đã sửa sau khi áp dụng. Bỏ các chỉnh sửa đó?</span>
                            </p>
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleConfirmUndo(proposal.id)}
                                disabled={pending}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--app-primary)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--app-primary-foreground)] hover:bg-[var(--app-primary-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-55"
                              >
                                Xác nhận hoàn tác
                              </button>
                              <button
                                type="button"
                                onClick={handleCancelUndo}
                                disabled={pending}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--app-card-foreground)] hover:bg-[var(--app-accent)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-55"
                              >
                                Hủy
                              </button>
                            </div>
                          </div>
                        ) : null}
                      </>
                    ) : proposal.changed ? (
                      <button
                        type="button"
                        onClick={() => handleApply(proposal)}
                        disabled={isStale || pending || !assistantReady}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--app-primary)] px-3 py-1.5 text-[11px] font-semibold text-[var(--app-primary-foreground)] transition-colors hover:bg-[var(--app-primary-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-55"
                      >
                        Áp dụng thử
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })}

            {pending ? (
              <div
                role="status"
                className="flex w-fit items-center gap-2 px-1 text-xs text-[var(--app-muted-foreground)]"
              >
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                Đang xử lý...
              </div>
            ) : null}
          </div>

          <div ref={composerRef} className="shrink-0 space-y-2 border-t border-[var(--app-border)] bg-[var(--app-card)] p-3 max-sm:space-y-1.5 max-sm:p-2">
            {blockReason ? (
              <p role="status" className="text-[11px] text-[var(--app-warning)]">
                {blockReason}
              </p>
            ) : null}

            {error ? (
              <p role="alert" className="text-[11px] text-[var(--app-danger)]">
                {error}
              </p>
            ) : null}

            <form onSubmit={(event) => void handleGenerate(event)} className="flex min-w-0 items-end gap-1.5">
              <textarea
                ref={textareaRef}
                aria-label="Mô tả mong muốn"
                aria-describedby={promptCountId}
                value={prompt}
                onChange={(event) => setPrompt(event.target.value.slice(0, AI_LAYOUT_MAX_PROMPT))}
                onKeyDown={(event) => {
                  if (
                    event.key === "Enter" &&
                    !event.shiftKey &&
                    !event.nativeEvent.isComposing
                  ) {
                    event.preventDefault();
                    void handleGenerate();
                  }
                }}
                rows={1}
                wrap="soft"
                maxLength={AI_LAYOUT_MAX_PROMPT}
                disabled={!assistantReady || pending || Boolean(unavailableReason)}
                placeholder="Nhập yêu cầu..."
                aria-invalid={error ? true : undefined}
                className="min-h-10 min-w-0 max-h-[min(11rem,32dvh)] flex-1 resize-none overflow-x-hidden overflow-y-hidden overscroll-y-contain rounded-xl border border-[var(--app-input)] bg-[var(--app-card)] px-2.5 py-2 text-base leading-snug text-[var(--app-card-foreground)] outline-none transition-colors placeholder:text-[var(--app-muted-foreground)] focus:border-[var(--app-focus)] focus:ring-2 focus:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-60 sm:max-h-[min(9rem,32dvh)] sm:text-xs"
              />
              <button
                type="submit"
                disabled={!canGenerate}
                aria-label="Gửi yêu cầu"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--app-primary)] text-[var(--app-primary-foreground)] transition-colors hover:bg-[var(--app-primary-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {pending ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                ) : (
                  <Send className="h-4 w-4" aria-hidden />
                )}
              </button>
            </form>
            <p id={promptCountId} data-testid="ai-layout-prompt-count" className="text-right text-[10px] leading-none tabular-nums text-[var(--app-muted-foreground)]">
              {prompt.length.toLocaleString("vi-VN")}/{AI_LAYOUT_MAX_PROMPT.toLocaleString("vi-VN")} ký tự
            </p>
          </div>
        </>
      )}
    </div>
  );
}

/**
 * Native Puck sidebar plugin panel. The session is keyed by tenant, role,
 * permissions, page permission and page identity so switching store, losing a
 * permission or switching pages resets the conversation and invalidates stale
 * in-flight responses. Switching Puck plugin tabs keeps the same key and the
 * conversation remains mounted.
 */
export default function AiLayoutPanel({
  currentData,
  getDraftData,
  onApplyDraft,
  page = "home",
  pageKey = "home",
}: AiLayoutPanelProps) {
  const { tenantId, role, permissions, loading: accessLoading, can } = useAdminAccess();
  const hasPagePermission = typeof can === "function" ? can("site_pages.manage") : false;
  const roleKey = role ?? "none";
  const permissionKey = Array.isArray(permissions)
    ? [...permissions].sort().join("|")
    : "";
  const scopeKey = [
    tenantId ?? "none",
    roleKey,
    permissionKey,
    hasPagePermission ? "manage" : "readonly",
    pageKey,
    page,
  ].join(":");

  return (
    <AiLayoutPanelSession
      key={scopeKey}
      tenantId={tenantId}
      accessLoading={Boolean(accessLoading)}
      hasPagePermission={hasPagePermission}
      page={page}
      pageKey={pageKey}
      currentData={currentData}
      getDraftData={getDraftData}
      onApplyDraft={onApplyDraft}
    />
  );
}
