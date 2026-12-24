"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import api from "@/lib/api";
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

  useEffect(() => {
    return () => {
      sequenceRef.current += 1;
      pendingRef.current = false;
      reportContextRef.current = null;
    };
  }, []);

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
      setMessages((current) => [
        ...current,
        { id: `message-${++idRef.current}`, role: "user", text: message },
      ]);
      setDraft("");

      const restoreDraft = () => {
        setDraft((current) => (current.length > 0 ? current : message));
      };

      const previousReportContext = carriesReportContext ? reportContextRef.current : null;
      const payload = previousReportContext
        ? {
            message,
            report_context: {
              topic: previousReportContext.topic,
              period: previousReportContext.period,
              as_of: previousReportContext.as_of,
            },
          }
        : { message };

      try {
        const response = headers
          ? await api.post(endpoint, payload, { headers })
          : await api.post(endpoint, payload);
        if (sequence !== sequenceRef.current) {
          return false;
        }

        const parsed = parseAiChatResponse(response?.data);
        if (!parsed) {
          restoreDraft();
          setError(AI_MALFORMED_RESPONSE_MESSAGE);
          return false;
        }

        if (carriesReportContext && parsed.kind === "answer" && isAiReportContextTopic(parsed.topic)) {
          const reportContext = parsed.report_context;
          reportContextRef.current =
            reportContext && reportContext.topic === parsed.topic ? reportContext : null;
        }

        setMessages((current) => [
          ...current,
          {
            id: `message-${++idRef.current}`,
            role: "assistant",
            text: parsed.answer,
            kind: parsed.kind,
            products: parsed.products,
            topic: parsed.topic,
          },
        ]);
        return true;
      } catch (requestError) {
        if (sequence !== sequenceRef.current) {
          return false;
        }
        if (carriesReportContext && isAiAuthError(requestError)) {
          reportContextRef.current = null;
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
    [carriesReportContext, draft, endpoint, errorScope, headers],
  );

  return {
    messages,
    draft,
    setDraft,
    pending,
    error,
    send,
  };
}
