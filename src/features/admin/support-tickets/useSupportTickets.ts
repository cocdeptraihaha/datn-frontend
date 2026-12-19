"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import api from "@/lib/api";
import { unwrapList } from "@/lib/apiEnvelope";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import type { Ticket } from "./types";

export default function useSupportTickets() {
  const { can, loading } = useAdminAccess();
  const canView = can("orders.view");
  const allowed = loading || canView;

  const list = useQuery({
    queryKey: ["admin", "support-tickets"],
    queryFn: async () =>
      unwrapList<Ticket>((await api.get("/admin/support-tickets")).data),
    enabled: allowed && canView,
  });

  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState("");
  const [priority, setPriority] = useState("normal");
  const [body, setBody] = useState("");
  const [errors, setErrors] = useState<{ subject?: string; body?: string }>(
    {},
  );
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const submit = async () => {
    if (submitting) return;
    const nextErrors: { subject?: string; body?: string } = {};
    if (!subject.trim())
      nextErrors.subject = "Vui lòng nhập tiêu đề yêu cầu.";
    if (!body.trim()) nextErrors.body = "Vui lòng mô tả nội dung cần hỗ trợ.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    setApiError(null);
    try {
      await api.post("/admin/support-tickets", {
        subject: subject.trim(),
        body: body.trim(),
        category: category.trim() || undefined,
        priority,
      });
      toast.success("Đã gửi yêu cầu hỗ trợ tới nền tảng.");
      setSubject("");
      setCategory("");
      setPriority("normal");
      setBody("");
      void list.refetch();
    } catch (error: unknown) {
      const data = (
        error as {
          response?: {
            status?: number;
            data?: {
              message?: string;
              errors?: Record<string, string[] | string>;
            };
          };
        }
      ).response?.data;
      const fieldErrors = data?.errors ?? {};
      setErrors({
        subject: Array.isArray(fieldErrors.subject)
          ? fieldErrors.subject[0]
          : fieldErrors.subject,
        body: Array.isArray(fieldErrors.body)
          ? fieldErrors.body[0]
          : fieldErrors.body,
      });
      const message = data?.message || "Không gửi được yêu cầu hỗ trợ.";
      setApiError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return {
    loading,
    canView,
    list,
    subject,
    setSubject,
    category,
    setCategory,
    priority,
    setPriority,
    body,
    setBody,
    errors,
    submitting,
    apiError,
    submit,
  };
}
