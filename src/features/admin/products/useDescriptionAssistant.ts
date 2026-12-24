"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { UseFormReturn } from "react-hook-form";
import api from "@/lib/api";
import type { ProductFormValues } from "@/lib/product-form-schema";
import type { ProductCategory } from "./types";
import {
  DESCRIPTION_AI_LIMITS,
  buildDescriptionAssistantPayload,
  describeDescriptionAssistantError,
  parseDescriptionAssistantResponse,
  validateDescriptionAssistantInput,
  type DescriptionAiLength,
  type DescriptionAiStyle,
  type DescriptionAssistantMode,
} from "./description-assistant";

export function useDescriptionAssistant({
  form,
  categories,
  mode,
  tenantId,
}: {
  form: UseFormReturn<ProductFormValues>;
  categories: readonly ProductCategory[];
  mode: DescriptionAssistantMode;
  tenantId: string;
}) {
  const [open, setOpen] = useState(false);
  const [style, setStyleState] = useState<DescriptionAiStyle>("professional");
  const [length, setLengthState] = useState<DescriptionAiLength>("medium");
  const [instructions, setInstructionsState] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [applied, setApplied] = useState(false);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">("idle");

  const requestSequenceRef = useRef(0);
  const generatingRef = useRef(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearCopyTimer = useCallback(() => {
    if (copyTimerRef.current !== null) {
      clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      requestSequenceRef.current += 1;
      clearCopyTimer();
    };
  }, [clearCopyTimer]);

  const openPanel = useCallback(() => {
    setOpen(true);
    setError(null);
  }, []);

  const closePanel = useCallback(() => {
    requestSequenceRef.current += 1;
    generatingRef.current = false;
    clearCopyTimer();
    setOpen(false);
    setGenerating(false);
    setError(null);
    setCopyState("idle");
  }, [clearCopyTimer]);

  const setStyle = useCallback((value: DescriptionAiStyle) => {
    setStyleState(value);
    setError(null);
  }, []);

  const setLength = useCallback((value: DescriptionAiLength) => {
    setLengthState(value);
    setError(null);
  }, []);

  const setInstructions = useCallback((value: string) => {
    setInstructionsState(value.slice(0, DESCRIPTION_AI_LIMITS.instructions));
    setError(null);
  }, []);

  const generate = useCallback(async () => {
    if (generatingRef.current) return;

    const values = form.getValues();
    const validationError = validateDescriptionAssistantInput({
      name: values.name ?? "",
      instructions,
    });
    if (validationError) {
      setError(validationError);
      return;
    }

    const payload = buildDescriptionAssistantPayload({
      values,
      categories,
      mode,
      style,
      length,
      instructions,
    });
    const sequence = ++requestSequenceRef.current;

    generatingRef.current = true;
    clearCopyTimer();
    setGenerating(true);
    setError(null);
    setPreview(null);
    setApplied(false);
    setCopyState("idle");

    try {
      const response = await api.post("/admin/ai/description", payload, {
        headers: { "X-Tenant-Id": tenantId },
      });
      if (sequence !== requestSequenceRef.current) return;
      const description = parseDescriptionAssistantResponse(response?.data);
      if (!description) {
        setError("Phản hồi từ trợ lý AI không hợp lệ. Vui lòng thử lại.");
        return;
      }
      setPreview(description);
    } catch (requestError) {
      if (sequence !== requestSequenceRef.current) return;
      setError(describeDescriptionAssistantError(requestError));
    } finally {
      if (sequence === requestSequenceRef.current) {
        generatingRef.current = false;
        setGenerating(false);
      }
    }
  }, [
    form,
    categories,
    mode,
    style,
    length,
    instructions,
    tenantId,
    clearCopyTimer,
  ]);

  const applyPreview = useCallback(() => {
    if (!preview) return;
    form.setValue("description", preview, {
      shouldDirty: true,
      shouldValidate: true,
      shouldTouch: true,
    });
    setApplied(true);
  }, [form, preview]);

  const copyPreview = useCallback(async () => {
    if (!preview) return;
    clearCopyTimer();
    try {
      if (
        typeof navigator === "undefined" ||
        !navigator.clipboard ||
        typeof navigator.clipboard.writeText !== "function"
      ) {
        throw new Error("clipboard_unavailable");
      }
      await navigator.clipboard.writeText(preview);
      setCopyState("copied");
      copyTimerRef.current = setTimeout(() => {
        copyTimerRef.current = null;
        setCopyState("idle");
      }, 2000);
    } catch {
      setCopyState("error");
    }
  }, [clearCopyTimer, preview]);

  return {
    open,
    openPanel,
    closePanel,
    style,
    setStyle,
    length,
    setLength,
    instructions,
    setInstructions,
    preview,
    generating,
    error,
    applied,
    copyState,
    generate,
    applyPreview,
    copyPreview,
  };
}
