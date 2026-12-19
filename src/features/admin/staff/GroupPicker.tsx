"use client";

import {
  STAFF_PERMISSION_GROUPS,
  type StaffGroupKey,
} from "@/lib/staffPermissions";

export default function GroupPicker({
  selected,
  onToggle,
  disabled = false,
}: {
  selected: StaffGroupKey[];
  onToggle: (key: StaffGroupKey) => void;
  disabled?: boolean;
}) {
  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {STAFF_PERMISSION_GROUPS.map((group) => {
        const checked = selected.includes(group.key);

        return (
          <label
            key={group.key}
            className={`cursor-pointer rounded-xl border p-4 transition-colors ${
              checked
                ? "border-[var(--app-focus)] bg-[var(--app-accent)]"
                : "border-[var(--app-border)] bg-[var(--app-card)]"
            } ${disabled ? "opacity-60" : ""}`}
          >
            <div className="flex items-start gap-2">
              <input
                type="checkbox"
                aria-label={group.label}
                checked={checked}
                disabled={disabled}
                onChange={() => onToggle(group.key)}
                className="mt-1"
              />
              <div>
                <p className="text-sm font-semibold text-[var(--app-card-foreground)]">
                  {group.label}
                </p>
                <p className="mt-0.5 text-xs text-[var(--app-muted-foreground)]">
                  {group.summary}
                </p>
                <ul className="mt-2 list-disc space-y-0.5 pl-4 text-xs text-[var(--app-muted-foreground)]">
                  {group.actions.map((action) => (
                    <li key={action}>{action}</li>
                  ))}
                </ul>
              </div>
            </div>
          </label>
        );
      })}
    </div>
  );
}
