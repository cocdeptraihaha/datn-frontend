"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import api from "@/lib/api";
import customerApi from "@/lib/customerApi";
import {
  AI_MALFORMED_RESPONSE_MESSAGE,
  MAX_AI_MESSAGE_LENGTH,
  describeAiError,
  isAiAuthError,
  isAiReportContextTopic,
  parseAiChatResponse,
  type AiErrorScope,
} from "./contract";
import type { AiChatMessage, AiReportContext } from "./types";

const STOREFRONT_CONTEXT_TTL_MS = 15 * 60 * 1000;
const MAX_STOREFRONT_MESSAGES = 40;

const newConversationId = (): string => {
  if (typeof globalThis.crypto.randomUUID === "function") return globalThis.crypto.randomUUID();
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
};

type UseAiChatOptions = {
  endpoint: string;
  errorScope: Extract<AiErrorScope, "storefront" | "merchant">;
  /**
   * Explicit request headers. Admin chat binds the rendered tenant through
   * X-Tenant-Id; the public storefront widget leaves this unset so no
   * merchant tenant header is sent.
   */
  headers?: Record<string, string>;
  /**
   * Optional identity key accepted for callers that pass it explicitly. The
   * owning component is keyed by tenant/account so a change remounts it; the
   * unmount cleanup above invalidates any in-flight response.
   */
  resetKey?: string;
};

/**
 * Conversation state for one tenant/account session. Callers key the
 * component that owns this hook by tenant + account so switching sessions
 * unmounts it; cleanup invalidates any in-flight response and the next
 * session starts with an empty conversation.
 */
export function useAiChat({ endpoint, errorScope, headers }: UseAiChatOptions) {
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sequenceRef = useRef(0);
  const idRef = useRef(0);
  const pendingRef = useRef(false);
  const reportContextRef = useRef<AiReportContext | null>(null);
  const carriesReportContext = errorScope === "merchant";
  const carriesStorefrontContext = errorScope === "storefront";
  const storefrontSessionRef = useRef<string | null>(null);
  const storefrontContextRef = useRef<string | null>(null);
  const storefrontExpiresRef = useRef(0);
  const storefrontTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearStorefrontContext = useCallback(() => {
    storefrontContextRef.current = null;
    storefrontExpiresRef.current = 0;
    if (storefrontTimerRef.current !== null) {
      clearTimeout(storefrontTimerRef.current);
      storefrontTimerRef.current = null;
    }
  }, []);

  const clear = useCallback(() => {
    sequenceRef.current += 1;
    pendingRef.current = false;
    reportContextRef.current = null;
    storefrontSessionRef.current = null;
    clearStorefrontContext();
    setMessages([]);
    setDraft("");
    setPending(false);
    setError(null);
  }, [clearStorefrontContext]);

  useEffect(() => {
    return () => {
      sequenceRef.current += 1;
      pendingRef.current = false;
      reportContextRef.current = null;
      storefrontSessionRef.current = null;
      clearStorefrontContext();
    };
  }, [clearStorefrontContext]);

  const send = useCallback(
    async (override?: string): Promise<boolean> => {
      const source = override ?? draft;
      const message = source.trim();

      if (pendingRef.current) return false;
      if (!message) {
        setError("Vui lòng nhập câu hỏi.");
        return false;
      }
      if (message.length > MAX_AI_MESSAGE_LENGTH) {
        setError(`Tin nhắn tối đa ${MAX_AI_MESSAGE_LENGTH} ký tự.`);
        return false;
      }

      const sequence = ++sequenceRef.current;
      pendingRef.current = true;
      setPending(true);
      setError(null);
      setMessages((current) => {
        const next: AiChatMessage[] = [...current, { id: `message-${++idRef.current}`, role: "user", text: message }];
        return carriesStorefrontContext ? next.slice(-MAX_STOREFRONT_MESSAGES) : next;
      });
      setDraft("");

      const restoreDraft = () => {
        setDraft((current) => (current.length > 0 ? current : message));
      };

      const previousReportContext = carriesReportContext ? reportContextRef.current : null;
      let payload: Record<string, unknown> = previousReportContext
        ? {
            message,
            report_context: {
              topic: previousReportContext.topic,
              period: previousReportContext.period,
              as_of: previousReportContext.as_of,
            },
          }
        : { message };
      if (carriesStorefrontContext) {
        storefrontSessionRef.current ??= newConversationId();
        if (Date.now() >= storefrontExpiresRef.current) clearStorefrontContext();
        payload = {
          message,
          conversation_id: storefrontSessionRef.current,
          ...(storefrontContextRef.current ? { context_token: storefrontContextRef.current } : {}),
        };
      }

      try {
        // Storefront sends only the tenant-scoped customer token (if any),
        // never the merchant/admin credential from the admin API client.
        const client = carriesStorefrontContext ? customerApi : api;
        const response = headers
          ? await client.post(endpoint, payload, { headers })
          : await client.post(endpoint, payload);
        if (sequence !== sequenceRef.current) {
          return false;
        }

        const parsed = parseAiChatResponse(response?.data);
        if (!parsed) {
          if (carriesStorefrontContext) clearStorefrontContext();
          restoreDraft();
          setError(AI_MALFORMED_RESPONSE_MESSAGE);
          return false;
        }

        if (carriesReportContext && parsed.kind === "answer" && isAiReportContextTopic(parsed.topic)) {
          const reportContext = parsed.report_context;
          reportContextRef.current =
            reportContext && reportContext.topic === parsed.topic ? reportContext : null;
        }

        if (carriesStorefrontContext) {
          clearStorefrontContext();
          if (parsed.context_token && ((parsed.kind === "answer" && parsed.products.length > 0) || (parsed.kind === "empty" && parsed.topic === "product_search" && parsed.products.length === 0))) {
            storefrontContextRef.current = parsed.context_token;
            storefrontExpiresRef.current = Date.now() + STOREFRONT_CONTEXT_TTL_MS;
            storefrontTimerRef.current = setTimeout(clearStorefrontContext, STOREFRONT_CONTEXT_TTL_MS);
          }
        }

        setMessages((current) => {
          const next: AiChatMessage[] = [
            ...current,
            {
              id: `message-${++idRef.current}`,
              role: "assistant",
              text: parsed.answer,
              kind: parsed.kind,
              products: parsed.products,
              topic: parsed.topic,
            },
          ];
          return carriesStorefrontContext ? next.slice(-MAX_STOREFRONT_MESSAGES) : next;
        });
        return true;
      } catch (requestError) {
        if (sequence !== sequenceRef.current) {
          return false;
        }
        if (carriesReportContext && isAiAuthError(requestError)) {
          reportContextRef.current = null;
        }
        if (carriesStorefrontContext && isAiAuthError(requestError)) {
          storefrontSessionRef.current = null;
          clearStorefrontContext();
        }
        restoreDraft();
        setError(describeAiError(requestError, errorScope));
        return false;
      } finally {
        if (sequence === sequenceRef.current) {
          pendingRef.current = false;
          setPending(false);
        }
      }
    },
    [carriesReportContext, carriesStorefrontContext, clearStorefrontContext, draft, endpoint, errorScope, headers],
  );

  return {
    messages,
    draft,
    setDraft,
    pending,
    error,
    send,
    clear,
  };
}
