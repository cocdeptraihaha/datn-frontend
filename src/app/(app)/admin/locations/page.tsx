"use client";

import { Plus } from "lucide-react";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import LocationFormDialog from "@/features/admin/locations/LocationFormDialog";
import LocationsTable from "@/features/admin/locations/LocationsTable";
import useLocationForm from "@/features/admin/locations/useLocationForm";
import useLocationsList from "@/features/admin/locations/useLocationsList";

export default function LocationsPage() {
  const { tenantId, accessReady, can } = useAdminAccess();
  return <LocationsPageContent key={tenantId} canManage={accessReady && can("locations.manage")} />;
}

function LocationsPageContent({ canManage }: { canManage: boolean }) {
  const { locations, isPending, loading, isError } = useLocationsList();
  const {
    isModalOpen,
    isSubmitting,
    register,
    errors,
    addressValue,
    handleAddressChange,
    onSubmit,
    openModal,
    openEditModal,
    editingLocation,
    closeModal,
  } = useLocationForm();

  return (
    <div className="space-y-5">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-[var(--app-card-foreground)]">
            Kho hàng
          </h1>
          <p className="text-sm text-[var(--app-muted-foreground)] mt-1">
            Quản lý địa điểm kho và điểm bán.
          </p>
        </div>
        {canManage && <button
          onClick={openModal}
          disabled={isSubmitting}
          className="flex items-center gap-2 rounded-lg bg-[var(--app-primary)] px-4 py-2 text-sm font-medium text-[var(--app-primary-foreground)] transition-colors hover:bg-[var(--app-primary-hover)]"
        >
          <Plus size={18} />
          <span>Thêm kho</span>
        </button>}
      </div>

      <LocationsTable
        locations={locations}
        loading={loading}
        isError={isError}
        isPending={isPending}
        onEdit={canManage ? openEditModal : undefined}
        isSubmitting={isSubmitting}
      />

      {isModalOpen && canManage && (
        <LocationFormDialog
          register={register}
          errors={errors}
          addressValue={addressValue}
          onAddressChange={handleAddressChange}
          onSubmit={onSubmit}
          onClose={closeModal}
          isSubmitting={isSubmitting}
          editingLocation={editingLocation}
        />
      )}
    </div>
  );
}
