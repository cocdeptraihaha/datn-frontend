"use client";

import { Plus } from "lucide-react";
import CategoryFormDialog from "@/features/admin/categories/CategoryFormDialog";
import CategoryTreeTable from "@/features/admin/categories/CategoryTreeTable";
import useCategoriesList from "@/features/admin/categories/useCategoriesList";
import useCategoryForm from "@/features/admin/categories/useCategoryForm";

export default function AdminCategoriesPage() {
  const {
    search,
    setSearch,
    categories,
    categoryById,
    visibleRows,
    loading,
    isPending,
    toggleExpanded,
  } = useCategoriesList();
  const {
    modalOpen,
    submitting,
    editingId,
    register,
    errors,
    parentId,
    imagePreview, mediaGate,
    handleOpenModal,
    handleImageChange,
    handleRemoveImage,
    onSubmit,
    closeModal,
    handleDelete,
  } = useCategoryForm(categories);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-[var(--app-card-foreground)]">
            Danh mục sản phẩm
          </h1>
          <p className="text-sm text-[var(--app-muted-foreground)] mt-1">
            Quản lý cấu trúc phân cấp danh mục ngành hàng.
          </p>
        </div>
        <button
          onClick={() => handleOpenModal()}
          disabled={submitting}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--app-primary)] hover:bg-[var(--app-primary-hover)] text-[var(--app-primary-foreground)] text-sm font-semibold rounded-lg shadow-sm transition-colors"
        >
          <Plus className="h-4 w-4" />
          Thêm danh mục
        </button>
      </div>

      <CategoryTreeTable
        search={search}
        onSearchChange={setSearch}
        visibleRows={visibleRows}
        categoriesCount={categories.length}
        categoryById={categoryById}
        loading={loading}
        isPending={isPending}
        submitting={submitting}
        onToggle={toggleExpanded}
        onEdit={handleOpenModal}
        onDelete={handleDelete}
      />

      {modalOpen && (
        <CategoryFormDialog
          editingId={editingId}
          categories={categories}
          register={register}
          errors={errors}
          parentId={parentId}
          imagePreview={imagePreview}
          imageBlockedReason={mediaGate.reason}
          submitting={submitting}
          onSubmit={onSubmit}
          onClose={closeModal}
          onImageChange={handleImageChange}
          onRemoveImage={handleRemoveImage}
        />
      )}
    </div>
  );
}
