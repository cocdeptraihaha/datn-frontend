"use client";

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import api from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import { readApiErrorDetails } from "./api-error";
import type { Choice, SubscriptionState } from "./subscriptionTypes";

export function useSubscriptionConfirmation() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [choice, setChoice] = useState<Choice | null>(null);
  const [submitting, setSubmitting] = useState<Choice | null>(null);
  const submittingRef = useRef(false);

  useEffect(() => {
    if (!choice) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !submitting) setChoice(null);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [choice, submitting]);

  const confirmChoice = async () => {
    if (!choice || submitting || submittingRef.current) return;

    submittingRef.current = true;
    setSubmitting(choice);

    try {
      const response = await api.post(
        choice === "trial" ? "/subscription/trial" : "/subscription/subscribe",
      );
      const nextState = (response.data as { meta?: SubscriptionState } | undefined)?.meta;
      if (nextState && typeof nextState.can_create_store === "boolean") {
        queryClient.setQueryData(queryKeys.subscriptionState, nextState);
      } else {
        await queryClient.refetchQueries({ queryKey: queryKeys.subscriptionState });
      }
      toast.success(
        choice === "trial"
          ? "Đã bắt đầu dùng thử miễn phí 7 ngày!"
          : "Đăng ký gói cước thành công!",
      );
      router.replace("/auth/create-store");
    } catch (error: unknown) {
      const message =
        readApiErrorDetails(error).message ||
        "Không thể xử lý yêu cầu. Vui lòng thử lại.";
      toast.error(message);
      submittingRef.current = false;
      setSubmitting(null);
    }
  };

  return {
    choice,
    submitting,
    openChoice: setChoice,
    closeChoice: () => setChoice(null),
    confirmChoice,
  };
}
