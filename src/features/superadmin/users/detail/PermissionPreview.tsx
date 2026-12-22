import { Check } from "lucide-react";
import { SA_FOCUS } from "@/components/superadmin/ui";

export default function PermissionPreview({
  permissions,
  catalog,
}: {
  permissions: string[];
  catalog: Record<string, string>;
}) {
  const hasWildcard = permissions.includes("*");
  const resolved = hasWildcard
    ? Array.from(
        new Set([
          ...Object.keys(catalog),
          ...permissions.filter((permission) => permission !== "*"),
        ]),
      )
    : Array.from(new Set(permissions));

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p
          aria-live="polite"
          aria-atomic="true"
          className="text-sm font-medium"
        >
          Quyền được cấp:{" "}
          <span className="font-semibold">{resolved.length}</span>
        </p>
        {hasWildcard && (
          <span className="inline-flex items-center rounded-full border border-[var(--sa-accent)] bg-[var(--sa-panel-raised)] px-2 py-0.5 text-xs font-semibold text-[var(--sa-accent)]">
            Toàn quyền
          </span>
        )}
      </div>
      {permissions.length === 0 ? (
        <p className="rounded-lg border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] p-3 text-sm">
          Không có quyền truy cập nền tảng. Vai trò cửa hàng không thay đổi.
        </p>
      ) : (
        <ul
          aria-label="Danh sách quyền được cấp"
          tabIndex={0}
          className={`${SA_FOCUS} grid max-h-48 grid-cols-1 gap-1.5 overflow-y-auto rounded-lg border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] p-2.5 sm:grid-cols-2`}
        >
          {resolved.map((permission) => {
            const label = catalog[permission] || permission;
            return (
              <li
                key={permission}
                className="flex min-w-0 items-center gap-1.5 text-xs"
              >
                <Check
                  aria-hidden="true"
                  className="h-3.5 w-3.5 shrink-0 text-[var(--sa-accent)]"
                />
                <span className="break-words whitespace-normal" title={label}>
                  {label}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
