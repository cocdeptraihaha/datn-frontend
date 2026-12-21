"use client";
import { useState } from "react";
import { toast } from "sonner";
import { extraPresets } from "@/page-builder/extra/presets";
import { productLayouts } from "@/page-builder/extra/product-layouts";
import api from "@/lib/api";
import { superadminEndpoint } from "@/lib/superadmin/contract";
import { SA_BTN_SECONDARY, SA_FOCUS } from "@/components/superadmin/ui";
import type { TemplateItem } from "./types";

type Preset = {
  id: string;
  name: string;
  industry: string;
  description: string;
  home?: unknown;
  product?: unknown;
  collection?: unknown;
};
type Props = {
  rows: { slug?: string | null }[];
  onDone: () => void;
  onImported?: (item: TemplateItem) => void;
};
const TARGETS = ["home", "product", "collection"] as const;
const PAGE_SLUGS: Record<(typeof TARGETS)[number], string> = {
  home: "home",
  product: "product-layout",
  collection: "collection-layout",
};
const PRESETS: Preset[] = [
  ...(extraPresets as unknown as Preset[]),
  ...(productLayouts as unknown as Preset[]).map((p) => ({
    ...p,
    name: `Sản phẩm · ${p.name}`,
  })),
];

export default function ImportPresets({ rows, onDone, onImported }: Props) {
  const [busy, setBusy] = useState(false);
  const existing = new Set(rows.map((r) => r.slug).filter(Boolean));
  const missing = PRESETS.filter((p) => !existing.has(`puck-${p.id}`));
  async function run() {
    if (!missing.length || busy) return;
    if (
      !window.confirm(
        "Chỉ nhập các mẫu còn thiếu dưới dạng bản nháp, không ghi đè mẫu hiện có và không xuất bản. Tiếp tục?",
      )
    )
      return;
    setBusy(true);
    let ok = 0;
    const failed: string[] = [];
    try {
      for (const p of missing) {
        const pages = TARGETS.filter((t) => p[t] !== undefined).map((t) => ({
          slug: PAGE_SLUGS[t],
          title: p.name,
          page_type: t,
          data: p[t],
        }));
        try {
          const response = await api.post(superadminEndpoint("templates"), {
            slug: `puck-${p.id}`,
            name: p.name,
            description: p.description,
            industry: p.industry,
            data: { pages },
          });
          if (response.data?.data?.id) {
            onImported?.(response.data.data);
          }
          ok++;
        } catch (e) {
          failed.push(p.name);
          const status =
            (e as { status?: number })?.status ??
            (e as { response?: { status?: number } })?.response?.status;
          if (status === 401 || status === 403 || status === undefined) break;
        }
      }
      if (ok) toast.success(`Đã nhập ${ok} mẫu dưới dạng bản nháp`);
      if (failed.length) toast.error(`Không nhập được: ${failed.join(", ")}`);
    } finally {
      setBusy(false);
      onDone();
    }
  }
  return (
    <button
      type="button"
      className={`${SA_BTN_SECONDARY} ${SA_FOCUS}`}
      disabled={busy || !missing.length}
      onClick={run}
    >
      Nhập mẫu có sẵn ({missing.length})
    </button>
  );
}
