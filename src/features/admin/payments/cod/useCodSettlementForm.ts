"use client";

import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import api from "@/lib/api";
import { unwrapData, unwrapMessage } from "@/lib/apiEnvelope";
import { parseVndAmount } from "@/lib/format";
import {
  getApiErrorPayload,
  getApiErrorMessage,
  getFieldError,
} from "@/components/admin/paymentOperations";
import { parseOrderIds, validateCodSettlementInput } from "./cod-settlement-utils";
import type {
  CodSettlement,
  EligibleCodOrder,
  FormErrors,
} from "./types";

type UseCodSettlementFormOptions = {
  eligible: EligibleCodOrder[];
  refetchHistory: () => Promise<unknown>;
};

export function useCodSettlementForm({
  eligible,
  refetchHistory,
}: UseCodSettlementFormOptions) {
  const [orderIdsText, setOrderIdsText] = useState("");
  const [receivedInput, setReceivedInput] = useState("");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<CodSettlement | null>(null);
  const submitInFlightRef = useRef(false);

  const parsedOrderIds = useMemo(
    () => parseOrderIds(orderIdsText),
    [orderIdsText],
  );
  const eligibleById = useMemo(
    () => new Map(eligible.map((order) => [order.id, order])),
    [eligible],
  );
  const knownExpected = useMemo(() => {
    if (parsedOrderIds.ids.length === 0) return null;
    if (!parsedOrderIds.ids.every((id) => eligibleById.has(id))) return null;
    return parsedOrderIds.ids.reduce(
      (sum, id) => sum + (eligibleById.get(id)?.expected_dong ?? 0),
      0,
    );
  }, [parsedOrderIds.ids, eligibleById]);

  const parsedReceived = parseVndAmount(receivedInput);
  const previewDifference =
    knownExpected !== null && parsedReceived !== null
      ? parsedReceived - knownExpected
      : null;

  const toggleOrder = (id: number) => {
    const next = parsedOrderIds.ids.includes(id)
      ? parsedOrderIds.ids.filter((value) => value !== id)
      : [...parsedOrderIds.ids, id];
    setOrderIdsText(next.join(", "));
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting || submitInFlightRef.current) return;

    const { errors: nextErrors, ids, received } = validateCodSettlementInput(
      orderIdsText,
      receivedInput,
      reference,
    );
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    submitInFlightRef.current = true;
    setSubmitting(true);
    setErrors({});
    const payload: {
      order_ids: number[];
      received_amount: number;
      reference: string;
      note?: string;
    } = {
      order_ids: ids,
      received_amount: received as number,
      reference: reference.trim(),
    };
    if (note.trim()) payload.note = note.trim();

    try {
      const response = await api.post("/admin/cod-settlements", payload);
      const saved =
        unwrapData<CodSettlement | undefined>(response.data) ?? null;
      setResult(saved);
      toast.success(
        unwrapMessage(response.data) ||
          "Đã ghi nhận đối soát COD theo đợt.",
      );
      setOrderIdsText("");
      setReceivedInput("");
      setReference("");
      setNote("");
      await refetchHistory();
    } catch (submitError: unknown) {
      console.error("[admin-cod-settlements] submit error", submitError);
      const mapped: FormErrors = {
        order_ids:
          getFieldError(submitError, "order_ids") ??
          getFieldError(submitError, "order_ids.0"),
        received_amount: getFieldError(submitError, "received_amount"),
        reference: getFieldError(submitError, "reference"),
        note: getFieldError(submitError, "note"),
      };
      if (
        !mapped.order_ids &&
        !mapped.received_amount &&
        !mapped.reference &&
        !mapped.note
      ) {
        mapped.form = getApiErrorMessage(
          submitError,
          "Không thể ghi nhận đối soát COD.",
        );
      }
      setErrors(mapped);
      toast.error(
        mapped.order_ids ??
          mapped.received_amount ??
          mapped.reference ??
          mapped.note ??
          mapped.form ??
          "Không thể ghi nhận đối soát COD.",
      );
      console.error(
        "[admin-cod-settlements] validation payload",
        getApiErrorPayload(submitError),
      );
    } finally {
      submitInFlightRef.current = false;
      setSubmitting(false);
    }
  };

  return {
    orderIdsText,
    setOrderIdsText,
    receivedInput,
    setReceivedInput,
    reference,
    setReference,
    note,
    setNote,
    errors,
    submitting,
    result,
    parsedOrderIds,
    knownExpected,
    previewDifference,
    toggleOrder,
    submit,
  };
}

export type CodSettlementFormState = ReturnType<typeof useCodSettlementForm>;
