"use client";

import { ModalOverlay } from "@/components/ui/ModalOverlay";
import { useState } from "react";
import { Plus, X, MapPin, Loader2 } from "lucide-react";
import api from "@/lib/api";
import AddressFields from "@/components/address/AddressFields";
import { useAdminListQuery } from "@/lib/queries";
import { unwrapEntity } from "@/lib/apiEnvelope";
import { insertAdminRow, temporaryAdminId, useAdminListMutation, useOptimisticAdminRows } from "@/lib/admin-list-mutations";
import { buildAddressLabel, emptyAddress, type AddressValue } from "@/lib/provinces";
import { toast } from "sonner";

interface Location {
  id: number;
  name: string;
  code: string;
  address?: string | null;
  is_active?: boolean;
  created_at?: string;
}

export default function LocationsPage() {
  const locationsQuery = useAdminListQuery("locations");
  const mutateLocation = useAdminListMutation<Location>("locations");
  const { rows: locations, isPending } = useOptimisticAdminRows<Location>("locations", locationsQuery.data);
  const loading = locationsQuery.isLoading;

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newLocationName, setNewLocationName] = useState("");
  const [newLocationCode, setNewLocationCode] = useState("");
  const [newLocationAddress, setNewLocationAddress] = useState<AddressValue>(emptyAddress());
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleAddLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || !newLocationName || !newLocationCode) return;

    if (!newLocationAddress.provinceCode || !newLocationAddress.wardCode) {
      toast.error("Vui lòng chọn tỉnh/thành và phường/xã");
      return;
    }

    const id = temporaryAdminId();
    const payload = {
      name: newLocationName,
      code: newLocationCode,
      province_id: newLocationAddress.provinceCode,
      district_id: null,
      address: buildAddressLabel(
        newLocationAddress.street,
        newLocationAddress.wardName,
        newLocationAddress.provinceName,
      ),
    };
    const draft: Location = { id, ...payload, is_active: true };
    setIsSubmitting(true);
    setIsModalOpen(false);

    try {
      await mutateLocation(id, insertAdminRow(draft), () => api.post("/admin/locations", payload), (response) => {
        const saved = unwrapEntity<Location>(response.data);
        return saved ? insertAdminRow(saved) : undefined;
      });
      setNewLocationName("");
      setNewLocationCode("");
      setNewLocationAddress(emptyAddress());
      toast.success("Đã thêm kho hàng");
    } catch (err: unknown) {
      setIsModalOpen(true);
      console.error("Failed to add location", err);
      toast.error((err as Error).message || "Không thể thêm kho hàng");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-slate-900">Kho hàng</h1>
          <p className="text-sm text-slate-500 mt-1">Quản lý địa điểm kho và điểm bán.</p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          disabled={isSubmitting}
          className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700"
        >
          <Plus size={18} />
          <span>Thêm kho</span>
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                <th className="p-4 font-semibold text-slate-600">Mã</th>
                <th className="p-4 font-semibold text-slate-600">Tên</th>
                <th className="p-4 font-semibold text-slate-600">Trạng thái</th>
                <th className="p-4 font-semibold text-slate-600">Ngày tạo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading && locations.length === 0 ? (
                <tr>
                  <td colSpan={4} className="p-8 text-center text-slate-500">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                  </td>
                </tr>
              ) : locationsQuery.isError ? (
                <tr>
                  <td colSpan={4} className="p-8 text-center text-red-500">
                    Không thể tải danh sách kho hàng
                  </td>
                </tr>
              ) : locations.length === 0 ? (
                <tr>
                  <td colSpan={4} className="p-8 text-center text-slate-500">
                    <div className="flex flex-col items-center justify-center">
                      <MapPin className="mb-2 h-12 w-12 text-slate-300" />
                      <p>Chưa có kho hàng nào.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                locations.map((location) => (
                  <tr key={location.id} aria-busy={isPending(location.id)} className="transition-colors hover:bg-slate-50">
                    <td className="p-4 font-medium text-slate-900">{location.code}</td>
                    <td className="p-4 text-slate-700">{location.name}</td>
                    <td className="p-4">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          location.is_active !== false
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-red-50 text-red-700"
                        }`}
                      >
                        {location.is_active !== false ? "Hoạt động" : "Ngừng"}
                      </span>
                    </td>
                    <td className="p-4 text-slate-500">
                      {location.created_at
                        ? new Date(location.created_at).toLocaleDateString("vi-VN")
                        : "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <ModalOverlay onClose={() => setIsModalOpen(false)} className="bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-md overflow-hidden rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 p-6">
              <h2 className="text-xl font-bold text-slate-900">Thêm kho hàng</h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-500 hover:text-slate-700"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleAddLocation} className="p-6">
              <div className="space-y-4">
                <div>
                  <label htmlFor="code" className="mb-1 block text-sm font-medium text-slate-700">
                    Mã kho
                  </label>
                  <input
                    id="code"
                    type="text"
                    required
                    value={newLocationCode}
                    onChange={(e) => setNewLocationCode(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-4 py-2 text-slate-900 outline-none transition-colors focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500"
                    placeholder="VD: WH01"
                  />
                </div>

                <div>
                  <label htmlFor="name" className="mb-1 block text-sm font-medium text-slate-700">
                    Tên kho
                  </label>
                  <input
                    id="name"
                    type="text"
                    required
                    value={newLocationName}
                    onChange={(e) => setNewLocationName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-4 py-2 text-slate-900 outline-none transition-colors focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500"
                    placeholder="VD: Kho chính"
                  />
                </div>

                <AddressFields
                  value={newLocationAddress}
                  onChange={setNewLocationAddress}
                  idPrefix="location-address"
                  required
                  showStreet
                  streetPlaceholder="Số nhà, tên đường (không bắt buộc)"
                  inputClassName="w-full rounded-lg border border-slate-300 px-4 py-2 text-slate-900 outline-none transition-colors focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500"
                  labelClassName="mb-1 block text-sm font-medium text-slate-700"
                />
              </div>

              <div className="mt-8 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-lg px-4 py-2 text-slate-700 transition-colors hover:bg-slate-100"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSubmitting ? "Đang lưu..." : "Lưu kho"}
                </button>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
}
