"use client";

import { useState } from "react";
import { UserCog } from "lucide-react";
import api from "@/lib/api";
import { toast } from "sonner";
import {
  describeMutationError,
  firstFieldError,
  getApiFieldErrors,
} from "@/lib/superadmin/api";
import { superadminEndpoint } from "@/lib/superadmin/contract";
import {
  Notice,
  Panel,
  SA_BTN,
  SA_BTN_SECONDARY,
  SA_FOCUS,
  SA_INPUT,
  SA_LABEL,
  SA_MUTED,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import { ticketDateTime as dateTime, type TicketDetail } from "./types";

export default function TicketActionPanel({
  ticket,
  onSaved,
}: {
  ticket: TicketDetail;
  onSaved: () => void;
}) {
  const [assigneeId, setAssigneeId] = useState(
    ticket.assigned_to !== null && ticket.assigned_to !== undefined ? String(ticket.assigned_to) : "",
  );
  const [busyKind, setBusyKind] = useState<"assign" | "close" | "reopen" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const endpoint = superadminEndpoint("support-tickets", String(ticket.id));
  const status = (ticket.status || "open").toLowerCase();

  const assign = async () => {
    if (busyKind) return;
    if (!/^[1-9]\d*$/.test(assigneeId.trim())) {
      setError("Vui lòng nhập ID nhân sự nền tảng (số nguyên dương).");
      return;
    }
    setBusyKind("assign");
    setError(null);
    try {
      await api.post(`${endpoint}/assign`, { assigned_to: Number(assigneeId.trim()) });
      toast.success("Đã phân công ticket.");
      onSaved();
    } catch (err: unknown) {
      const fieldErrors = getApiFieldErrors(err);
      const message =
        firstFieldError(fieldErrors, "assigned_to") ||
        describeMutationError(err, "Phân công ticket thất bại.");
      setError(message);
      toast.error(message);
    } finally {
      setBusyKind(null);
    }
  };

  const isClosed = status === "closed" || status === "resolved";

  const toggleStatus = async () => {
    if (busyKind) return;
    setBusyKind(isClosed ? "reopen" : "close");
    setError(null);
    try {
      await api.post(`${endpoint}/${isClosed ? "reopen" : "close"}`);
      toast.success(isClosed ? "Đã mở lại ticket." : "Đã đóng ticket.");
      onSaved();
    } catch (err: unknown) {
      const message = describeMutationError(err, isClosed ? "Mở lại ticket thất bại." : "Đóng ticket thất bại.");
      setError(message);
      toast.error(message);
    } finally {
      setBusyKind(null);
    }
  };

  return (
    <Panel title="Phân công & trạng thái" actions={<UserCog className="h-4 w-4 text-[var(--sa-accent)]" aria-hidden="true" />}>
      <div className="space-y-3">
        <div>
          <label htmlFor="ticket-detail-assignee" className={SA_LABEL}>ID nhân sự nền tảng phụ trách</label>
          <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
            <input
              id="ticket-detail-assignee"
              type="number"
              min="1"
              value={assigneeId}
              onChange={(event) => {
                setAssigneeId(event.target.value);
                setError(null);
              }}
              placeholder="Ví dụ: 7"
              className={cn(SA_INPUT, SA_FOCUS)}
            />
            <button type="button" onClick={() => void assign()} disabled={busyKind !== null} className={cn(SA_BTN_SECONDARY, "shrink-0", SA_FOCUS)}>
              {busyKind === "assign" ? "Đang lưu…" : "Phân công"}
            </button>
          </div>
          <p className={cn("mt-1 text-xs", SA_MUTED)}>Chỉ phân công được cho nhân sự nền tảng có quyền platform.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void toggleStatus()}
            disabled={busyKind !== null}
            className={cn(isClosed ? SA_BTN : SA_BTN_SECONDARY, SA_FOCUS)}
          >
            {busyKind === "close" || busyKind === "reopen"
              ? "Đang cập nhật…"
              : isClosed
                ? "Mở lại ticket"
                : "Đóng ticket"}
          </button>
          <span className={cn("self-center text-xs", SA_MUTED)}>
            Trạng thái hiện tại: {ticket.status || "open"}
            {ticket.resolved_at ? ` · Giải quyết lúc ${dateTime(ticket.resolved_at)}` : ""}
          </span>
        </div>
        {error ? (
          <Notice tone="danger" role="alert">
            {error}
          </Notice>
        ) : null}
      </div>
    </Panel>
  );
}
