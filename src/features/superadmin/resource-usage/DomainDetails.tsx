import { domainKindLabel } from "../domains/types";
import { useState } from "react";
import type { DomainItem, DomainAction } from "../domains/types";
import DomainActionDialog from "../domains/DomainActionDialog";
import {
  Modal,
  StatusBadge,
  SA_BTN_SECONDARY,
} from "@/components/superadmin/ui";

export default function DomainDetails({
  items,
  canManage,
  refresh,
  onClose,
}: {
  items: DomainItem[];
  canManage: boolean;
  refresh: () => void;
  onClose: () => void;
}) {
  const [action, setAction] = useState<DomainAction | null>(null);
  if (action)
    return (
      <DomainActionDialog
        action={action}
        onClose={onClose}
        onDone={() => {
          onClose();
          refresh();
        }}
      />
    );
  return (
    <Modal title="Tên miền" onClose={onClose}>
      {items.map((d) => (
        <div
          key={d.id}
          className="space-y-2 rounded-md border border-[var(--sa-border)] p-3"
        >
          <p className="font-bold break-all">{d.domain}</p>
          <p className="text-sm text-[var(--sa-muted)]">
            Loại {domainKindLabel(d.kind)} · DNS:{" "}
            <StatusBadge status={d.status || "pending"} /> · SSL:{" "}
            <StatusBadge status={d.ssl_status || "pending"} />
            {d.ssl_error ? (
              <span className="mt-1 block text-[var(--sa-danger)] break-all">
                {d.ssl_error}
              </span>
            ) : null}
          </p>
          {canManage && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={SA_BTN_SECONDARY}
                onClick={() => setAction({ kind: "check-ssl", domain: d })}
              >
                Kiểm tra SSL
              </button>
              {d.kind === "custom" && (
                <>
                  <button
                    type="button"
                    className={SA_BTN_SECONDARY}
                    onClick={() => setAction({ kind: "verify", domain: d })}
                  >
                    Xác minh DNS
                  </button>
                  <button
                    type="button"
                    className={SA_BTN_SECONDARY}
                    onClick={() => setAction({ kind: "delete", domain: d })}
                  >
                    Xóa
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      ))}
    </Modal>
  );
}
