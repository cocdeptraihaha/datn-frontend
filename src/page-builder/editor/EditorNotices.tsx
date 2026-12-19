"use client";

import { RefreshCw } from "lucide-react";
import type { EditorSaveState } from "@/page-builder/editor/editor-types";
import {
  MAX_VISIBLE_ISSUES,
  formatIssue,
} from "@/page-builder/editor/page-editor-model";
import type { SitePageIssue } from "@/page-builder/site-page-schema";

type EditorNoticesProps = {
  saveState: EditorSaveState;
  validationIssues: SitePageIssue[];
  onReload: () => void;
};

export default function EditorNotices({
  saveState,
  validationIssues,
  onReload,
}: EditorNoticesProps) {
  if (saveState !== "conflict" && !(saveState === "invalid" && validationIssues.length > 0)) {
    return null;
  }

  return (
    <>
      {saveState === "conflict" ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-4 py-3 text-sm text-[var(--app-warning)] shadow-lg">
          <span>Trang đã bị thay đổi ở tab/thiết bị khác. Tải lại để lấy bản mới nhất trước khi tiếp tục.</span>
          <button
            type="button"
            onClick={onReload}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--app-warning-border)] bg-[var(--app-card)] px-3 py-1.5 font-medium text-[var(--app-warning)] hover:bg-[var(--app-warning-bg)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
          >
            <RefreshCw className="h-4 w-4" />
            Tải lại
          </button>
        </div>
      ) : null}

      {saveState === "invalid" && validationIssues.length > 0 ? (
        <div
          role="alert"
          aria-live="polite"
          className="rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-4 py-3 text-sm text-[var(--app-danger)] shadow-lg"
        >
          <p className="font-semibold">
            Bản nháp chưa hợp lệ, cần sửa trước khi lưu hoặc xuất bản.
          </p>
          <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-xs">
            {validationIssues.slice(0, MAX_VISIBLE_ISSUES).map((issue, index) => (
              <li key={`${issue.path.join(".")}-${index}`}>{formatIssue(issue)}</li>
            ))}
          </ul>
          {validationIssues.length > MAX_VISIBLE_ISSUES ? (
            <p className="mt-1.5 text-xs">
              Còn {validationIssues.length - MAX_VISIBLE_ISSUES} lỗi khác.
            </p>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
