"use client";

import { Modal, Notice, SA_MUTED, StatusBadge } from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import { templateDateTime as dateTime, templatePages, type TemplateItem } from "./types";
import LayoutPreview from "./LayoutPreview";

export default function TemplatePreviewDialog({
  template,
  onClose,
}: {
  template: TemplateItem;
  onClose: () => void;
}) {
  const pages = templatePages(template.data);
  return (
    <Modal
      title={`Xem trước: ${template.name || template.id}`}
      description="Cấu trúc trang trong mẫu; component React mới do developer viết."
      onClose={onClose}
      wide
    >
      <dl className="grid gap-2 text-sm sm:grid-cols-2">
        <div><dt className={cn("text-xs", SA_MUTED)}>Trạng thái</dt><dd className="mt-0.5"><StatusBadge status={template.status || "draft"} /></dd></div>
        <div><dt className={cn("text-xs", SA_MUTED)}>Ngành nghề</dt><dd className="mt-0.5">{template.industry || "—"}</dd></div>
        <div><dt className={cn("text-xs", SA_MUTED)}>Phiên bản</dt><dd className="mt-0.5">{template.version ? `v${template.version}` : "—"}</dd></div>
        <div><dt className={cn("text-xs", SA_MUTED)}>Xuất bản lúc</dt><dd className="mt-0.5">{dateTime(template.published_at)}</dd></div>
      </dl>
      <LayoutPreview data={template.data} />
      <div className="mt-4">
        <h3 className={cn("mb-2 text-xs font-semibold uppercase tracking-wide", SA_MUTED)}>Trang trong mẫu</h3>
        {pages.length === 0 ? (
          <Notice tone="muted">Không đọc được danh sách trang từ dữ liệu mẫu.</Notice>
        ) : (
          <ul className="space-y-1 text-sm">
            {pages.map((page, index) => (
              <li key={`${page.slug || index}`} className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-2">
                <span className="font-mono text-xs">{page.slug || "—"}</span>
                <span className="mx-2">·</span>
                {page.title || "Không tiêu đề"}
                {page.page_type ? <span className={cn("ml-2 text-xs", SA_MUTED)}>({page.page_type})</span> : null}
              </li>
            ))}
          </ul>
        )}
      </div>
      {template.description ? (
        <p className={cn("mt-4 text-sm", SA_MUTED)}>{template.description}</p>
      ) : null}
    </Modal>
  );
}
