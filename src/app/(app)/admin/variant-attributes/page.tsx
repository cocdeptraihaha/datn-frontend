"use client";

import { Plus } from "lucide-react";
import AttributeFormDialog from "@/features/admin/variant-attributes/AttributeFormDialog";
import AttributeValuesDialog from "@/features/admin/variant-attributes/AttributeValuesDialog";
import VariantAttributesTable from "@/features/admin/variant-attributes/VariantAttributesTable";
import useVariantAttributes from "@/features/admin/variant-attributes/useVariantAttributes";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";

export default function AdminAttributesPage() {
  const { loading: accessLoading, tenantId, can } = useAdminAccess();
  if (accessLoading) {
    return <AttributesGateState message="Đang tải quyền truy cập…" />;
  }
  if (!tenantId || !can("attributes.view")) {
    return (
      <AttributesGateState message="Bạn không có quyền xem thuộc tính biến thể." />
    );
  }
  return <AdminAttributesContent />;
}

function AttributesGateState({ message }: { message: string }) {
  return (
    <div className="flex min-h-[240px] items-center justify-center rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] text-sm text-[var(--app-muted-foreground)]">
      {message}
    </div>
  );
}

function AdminAttributesContent() {
  const manager = useVariantAttributes();

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-[var(--app-card-foreground)]">
            Thuộc tính biến thể
          </h1>
          <p className="text-sm text-[var(--app-muted-foreground)] mt-1">
            Khai báo và cấu hình các thuộc tính tạo biến thể (Size, Màu sắc,
            RAM, v.v.).
          </p>
        </div>
        <button
          type="button"
          onClick={() => manager.handleOpenModal()}
          disabled={!manager.canManage || manager.submitting}
          title={
            manager.canManage
              ? "Thêm thuộc tính"
              : "Bạn không có quyền quản lý thuộc tính."
          }
          className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--app-primary)] hover:bg-[var(--app-primary-hover)] text-[var(--app-primary-foreground)] text-sm font-semibold rounded-lg shadow-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          Thêm thuộc tính
        </button>
      </div>

      <VariantAttributesTable
        attributes={manager.attributes}
        loading={manager.loading}
        isPending={manager.isPending}
        submitting={manager.submitting}
        canManage={manager.canManage}
        onOpenEdit={manager.handleOpenModal}
        onDelete={manager.handleDelete}
        onOpenValues={manager.openValueModal}
      />

      {manager.modalOpen && (
        <AttributeFormDialog
          editingId={manager.editingId}
          register={manager.register}
          errors={manager.errors}
          submitting={manager.submitting}
          onSubmit={manager.onSubmit}
          onClose={manager.closeModal}
        />
      )}

      {manager.valueModalAttr && (
        <AttributeValuesDialog
          key={manager.valueModalAttr.id}
          attribute={manager.valueModalAttr}
          register={manager.registerValue}
          errors={manager.valueErrors}
          colorCode={manager.colorCode}
          submitting={manager.submittingValue}
          isPending={manager.isPending(manager.valueModalAttr.id)}
          canManage={manager.canManage}
          editingValue={manager.editingValue}
          setValue={manager.setValueField}
          onSubmit={manager.onSubmitValue}
          onEditValue={manager.openEditValue}
          onCancelEdit={manager.cancelEditValue}
          onDeleteValue={manager.onDeleteValue}
          onClose={manager.closeValueModal}
        />
      )}
    </div>
  );
}
