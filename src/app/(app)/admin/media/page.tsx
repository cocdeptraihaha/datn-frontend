"use client";

import { Loader2, UploadCloud } from "lucide-react";
import MediaGrid from "@/features/admin/media/MediaGrid";
import MediaRenameDialog from "@/features/admin/media/MediaRenameDialog";
import useMediaLibrary from "@/features/admin/media/useMediaLibrary";
import { QuotaNotice } from "@/features/admin/subscription/MerchantEntitlementSummary";

export default function AdminMediaPage() {
  const {
    uploading, entitlements, uploadGate,
    copiedId,
    renameTarget,
    renaming,
    fileInputRef,
    mediaList,
    isPending,
    loading,
    register,
    handleSubmit,
    errors,
    handleFileUpload,
    openRename,
    closeRename,
    handleRename,
    handleDelete,
    copyUrl,
  } = useMediaLibrary();

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-[var(--app-card-foreground)]">
            Thư viện Media
          </h1>
          <p className="text-sm text-[var(--app-muted-foreground)] mt-1">
            Quản lý toàn bộ hình ảnh sản phẩm, banner và tệp đính kèm của cửa
            hàng.
          </p>
        </div>
        <div>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileUpload}
            disabled={uploading || uploadGate.blocked}
            accept="image/jpeg,image/png,image/webp,image/svg+xml,video/mp4"
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading || uploadGate.blocked}
            title={uploadGate.reason ?? undefined}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--app-primary)] hover:bg-[var(--app-primary-hover)] text-[var(--app-primary-foreground)] text-sm font-semibold rounded-lg shadow-sm transition-colors disabled:opacity-50"
          >
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <UploadCloud className="h-4 w-4" />
            )}
            Tải lên tệp mới
          </button>
        </div>
      </div>

      <QuotaNotice read={entitlements} resource="storage_mb" gate={uploadGate} />

      <MediaGrid
        mediaList={mediaList}
        loading={loading}
        isPending={isPending}
        copiedId={copiedId}
        onOpenRename={openRename}
        onDelete={handleDelete}
        onCopy={copyUrl}
      />

      <MediaRenameDialog
        open={renameTarget !== null}
        register={register}
        errors={errors}
        renaming={renaming}
        onSubmit={handleSubmit(handleRename)}
        onClose={closeRename}
      />
    </div>
  );
}
