"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus } from "lucide-react";
import { useProductLayoutContext } from "@/page-builder/product/product-context";
import { normalizeSpecEntries } from "@/page-builder/product/product-specs";
import type { ProductSpecRowSetting } from "@/page-builder/types";

export type ProductSpecRowsFieldProps = {
  value?: ProductSpecRowSetting[] | null;
  onChange: (value: ProductSpecRowSetting[]) => void;
  readOnly?: boolean;
};

const withDefaults = (key: string): ProductSpecRowSetting => ({
  key,
  label: "",
  group: "Thông số chung",
  hidden: false,
});

export default function ProductSpecRowsField({
  value,
  onChange,
  readOnly,
}: ProductSpecRowsFieldProps) {
  const { product } = useProductLayoutContext();
  const [newKey, setNewKey] = useState("");

  const productKeys = useMemo(
    () => normalizeSpecEntries(product?.specs).map((entry) => entry.key),
    [product?.specs],
  );

  const rows = useMemo(() => {
    const configured = Array.isArray(value) ? value.filter((row) => row && row.key) : [];
    const configuredKeys = new Set(configured.map((row) => row.key));
    return [
      ...configured.map((row) => ({ ...withDefaults(row.key), ...row })),
      ...productKeys.filter((key) => !configuredKeys.has(key)).map(withDefaults),
    ];
  }, [productKeys, value]);

  const updateRow = (index: number, patch: Partial<ProductSpecRowSetting>) => {
    const next = rows.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row));
    onChange(next);
  };

  const moveRow = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= rows.length) {
      return;
    }
    const next = [...rows];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  const addRow = () => {
    const key = newKey.trim();
    if (!key || rows.some((row) => row.key === key)) {
      return;
    }
    onChange([...rows, withDefaults(key)]);
    setNewKey("");
  };

  return (
    <div className="space-y-3">
      <p className="text-xs text-[var(--app-muted-foreground)]">
        Sắp xếp thứ tự và ẩn các dòng thông số. Dòng chưa cấu hình được thêm vào cuối theo dữ liệu sản phẩm.
      </p>

      {rows.length === 0 ? (
        <p className="rounded-lg border border-dashed border-[var(--app-border)] bg-[var(--app-muted)] px-3 py-2 text-xs text-[var(--app-muted-foreground)]">
          Chưa có thông số. Nhập mã thông số bên dưới hoặc chọn sản phẩm xem trước có thông số.
        </p>
      ) : (
        <ul className="space-y-2">
          {rows.map((row, index) => (
            <li
              key={row.key}
              className={`rounded-xl border border-[var(--app-border)] p-2.5 ${
                row.hidden ? "bg-[var(--app-muted)]" : "bg-[var(--app-card)]"
              }`}
            >
              <div className="flex items-center gap-2">
                <div className="flex flex-col gap-1">
                  <button
                    type="button"
                    onClick={() => moveRow(index, -1)}
                    disabled={readOnly || index === 0}
                    aria-label={`Di chuyển ${row.key} lên`}
                    className="rounded-md border border-[var(--app-border)] p-1 text-[var(--app-muted-foreground)] hover:bg-[var(--app-accent)] hover:text-[var(--app-accent-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:opacity-30"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveRow(index, 1)}
                    disabled={readOnly || index === rows.length - 1}
                    aria-label={`Di chuyển ${row.key} xuống`}
                    className="rounded-md border border-[var(--app-border)] p-1 text-[var(--app-muted-foreground)] hover:bg-[var(--app-accent)] hover:text-[var(--app-accent-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:opacity-30"
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
                </div>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-mono text-xs font-semibold text-[var(--app-card-foreground)]">
                      {row.key}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateRow(index, { hidden: !row.hidden })}
                      disabled={readOnly}
                      aria-label={row.hidden ? `Hiện ${row.key}` : `Ẩn ${row.key}`}
                      aria-pressed={Boolean(row.hidden)}
                      className="ml-auto inline-flex items-center gap-1 rounded-md border border-[var(--app-border)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-accent)] hover:text-[var(--app-accent-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
                    >
                      {row.hidden ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                      {row.hidden ? "Đang ẩn" : "Đang hiện"}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={row.label ?? ""}
                      onChange={(event) => updateRow(index, { label: event.target.value })}
                      disabled={readOnly}
                      placeholder="Nhãn hiển thị"
                      aria-label={`Nhãn hiển thị ${row.key}`}
                      className="w-full rounded-md border border-[var(--app-input)] bg-[var(--app-card)] px-2 py-1 text-xs text-[var(--app-card-foreground)] outline-none placeholder:text-[var(--app-muted-foreground)] focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:bg-[var(--app-muted)] disabled:text-[var(--app-muted-foreground)]"
                    />
                    <input
                      type="text"
                      value={row.group ?? ""}
                      onChange={(event) => updateRow(index, { group: event.target.value })}
                      disabled={readOnly}
                      placeholder="Nhóm"
                      aria-label={`Nhóm ${row.key}`}
                      className="w-full rounded-md border border-[var(--app-input)] bg-[var(--app-card)] px-2 py-1 text-xs text-[var(--app-card-foreground)] outline-none placeholder:text-[var(--app-muted-foreground)] focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:bg-[var(--app-muted)] disabled:text-[var(--app-muted-foreground)]"
                    />
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="flex gap-2">
        <input
          type="text"
          value={newKey}
          onChange={(event) => setNewKey(event.target.value)}
          disabled={readOnly}
          placeholder="Mã thông số mới (VD: material)"
          aria-label="Mã thông số mới"
          className="min-w-0 flex-1 rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-2.5 py-1.5 text-xs text-[var(--app-card-foreground)] outline-none placeholder:text-[var(--app-muted-foreground)] focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:bg-[var(--app-muted)] disabled:text-[var(--app-muted-foreground)]"
        />
        <button
          type="button"
          onClick={addRow}
          disabled={readOnly || newKey.trim() === ""}
          className="inline-flex items-center gap-1 rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-2.5 py-1.5 text-xs font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-accent)] hover:text-[var(--app-accent-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:opacity-50"
        >
          <Plus className="h-3.5 w-3.5" />
          Thêm thông số
        </button>
      </div>
    </div>
  );
}
