"use client";

import { use, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import type { TicketDetail } from "./types";

export default function useSupportTicketDetail(
  params: Promise<{ ticketId: string }>,
) {
  const { ticketId } = use(params);
  const { can, loading } = useAdminAccess();
  const allowed = loading || can("orders.view");

  const query = useQuery({
    queryKey: ["admin", "support-tickets", "detail", ticketId],
    queryFn: async () =>
      unwrapData<TicketDetail | null>(
        (await api.get(`/admin/support-tickets/${encodeURIComponent(ticketId)}`))
          .data,
      ) ?? null,
    enabled: allowed && can("orders.view"),
  });

  const ticket = query.data ?? null;
  const [reply, setReply] = useState("");
  const [replyBusy, setReplyBusy] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);

  const sendReply = async () => {
    if (!ticket || replyBusy) return;
    if (!reply.trim()) {
      setReplyError("Vui lòng nhập nội dung phản hồi.");
      return;
    }
    setReplyBusy(true);
    setReplyError(null);
    try {
      await api.post(
        `/admin/support-tickets/${encodeURIComponent(String(ticket.id))}/messages`,
        { body: reply.trim() },
      );
      toast.success("Đã gửi phản hồi.");
      setReply("");
      void query.refetch();
    } catch (error: unknown) {
      const message =
        (error as { response?: { data?: { message?: string } } })?.response
          ?.data?.message || "Không gửi được phản hồi.";
      setReplyError(message);
      toast.error(message);
    } finally {
      setReplyBusy(false);
    }
  };

  return {
    loading,
    canView: can("orders.view"),
    query,
    ticket,
    reply,
    setReply,
    replyBusy,
    replyError,
    setReplyError,
    sendReply,
  };
}
