"use client";

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import api from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import { readApiErrorDetails } from "./api-error";
import type { SubscriptionState } from "./subscriptionTypes";

export function useSubscriptionConfirmation() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !submitting) setOpen(false);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, submitting]);

  const confirmTrial = async () => {
    if (submitting || submittingRef.current) return;

    submittingRef.current = true;
    setSubmitting(true);

    try {
      const response = await api.post("/subscription/trial");
      const nextState = (response.data as { meta?: SubscriptionState } | undefined)?.meta;
      if (nextState && typeof nextState.can_create_store === "boolean") {
        queryClient.setQueryData(queryKeys.subscriptionState, nextState);
      } else {
        await queryClient.refetchQueries({ queryKey: queryKeys.subscriptionState });
      }
      toast.success(nextState?.trial_days ? `Đã bắt đầu dùng thử miễn phí ${nextState.trial_days} ngày!` : "Đã bắt đầu dùng thử miễn phí!");
      router.replace("/auth/create-store");
    } catch (error: unknown) {
      const message =
        readApiErrorDetails(error).message ||
        "Không thể xử lý yêu cầu. Vui lòng thử lại.";
      toast.error(message);
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return {
    open,
    submitting,
    openTrial: () => setOpen(true),
    closeDialog: () => setOpen(false),
    confirmTrial,
  };
}
