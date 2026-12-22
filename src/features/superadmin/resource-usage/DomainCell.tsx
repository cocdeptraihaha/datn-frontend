"use client";

import { useState, type ComponentProps } from "react";
import { SA_FOCUS } from "@/components/superadmin/ui";
import DomainDetails from "./DomainDetails";

type Props = Omit<ComponentProps<typeof DomainDetails>, "onClose">;

export default function DomainCell(props: Props) {
  const [open, setOpen] = useState(false);
  const d = props.items[0];
  if (!d) return <>—</>;
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        title="Xem tên miền. ✓ Hợp lệ. ! Cần kiểm tra."
        onClick={() => setOpen(true)}
        className={`min-h-11 text-[var(--sa-accent)] hover:underline break-all text-left font-medium ${SA_FOCUS}`}
      >
        {d.domain}
        {props.items.length > 1 && ` +${props.items.length - 1}`}
        <span className="block text-xs">
          DNS {d.status === "verified" ? "✓" : "!"} · SSL{" "}
          {d.ssl_status === "valid" ? "✓" : "!"}
        </span>
      </button>
      {open && <DomainDetails {...props} onClose={() => setOpen(false)} />}
    </>
  );
}
