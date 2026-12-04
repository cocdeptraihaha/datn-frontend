"use client";

import { ModalOverlay } from "@/components/ui/ModalOverlay";
import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { Plus, X, MapPin, Loader2 } from "lucide-react";
import api from "@/lib/api";
import AddressFields from "@/components/address/AddressFields";
import FormFieldError from "@/components/admin/FormFieldError";
import {
  locationFormSchema,
  mapMerchantApiErrors,
  type LocationFormInput,
  type LocationFormOutput,
} from "@/lib/merchant-form-schema";
import { useAdminListQuery } from "@/lib/queries";
import { unwrapEntity } from "@/lib/apiEnvelope";
import { insertAdminRow, temporaryAdminId, useAdminListMutation, useOptimisticAdminRows } from "@/lib/admin-list-mutations";
import { buildAddressLabel, type AddressValue } from "@/lib/provinces";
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
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [addressNames, setAddressNames] = useState({
    provinceName: "",
    wardName: "",
  });

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    setError,
    setFocus,
    control,
    formState: { errors },
  } = useForm<LocationFormInput, unknown, LocationFormOutput>({
    resolver: zodResolver(locationFormSchema),
    defaultValues: {
      name: "",
      code: "",
      province_code: null,
      ward_code: null,
      street: "",
    },
    mode: "onTouched",
  });

  const street = useWatch({ control, name: "street" });
  const provinceCode = useWatch({ control, name: "province_code" });
  const wardCode = useWatch({ control, name: "ward_code" });
  const addressValue: AddressValue = {
    street,
    provinceCode,
    wardCode,
    provinceName: addressNames.provinceName,
    wardName: addressNames.wardName,
  };

  const handleAddressChange = (next: AddressValue) => {
    setValue("street", next.street, { shouldDirty: true, shouldValidate: true });
    setValue("province_code", next.provinceCode, {
      shouldDirty: true,
      shouldValidate: true,
    });
    setValue("ward_code", next.wardCode, {
      shouldDirty: true,
      shouldValidate: true,
    });
    setAddressNames({
      provinceName: next.provinceName,
      wardName: next.wardName,
    });
  };

  const openModal = () => {
    reset({
      name: "",
      code: "",
      province_code: null,
      ward_code: null,
      street: "",
    });
    setAddressNames({ provinceName: "", wardName: "" });
    setIsModalOpen(true);
  };

  const onSubmit = async (values: LocationFormOutput) => {
    if (isSubmitting) return;

    const id = temporaryAdminId();
    const payload = {
      name: values.name,
      code: values.code,
      province_id: values.province_code,
      district_id: null,
      address: buildAddressLabel(
        values.street,
        addressNames.wardName,
        addressNames.provinceName,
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
      reset({
        name: "",
        code: "",
        province_code: null,
        ward_code: null,
        street: "",
      });
      setAddressNames({ provinceName: "", wardName: "" });
      toast.success("Đã thêm kho hàng");
    } catch (err: unknown) {
      setIsModalOpen(true);
      console.error("Failed to add location", err);
      const data = (err as {
        response?: { data?: { message?: string; errors?: Record<string, string[] | string> } };
      }).response?.data;
      const mapped = mapMerchantApiErrors(data?.errors, (path) => {
        if (path === "name" || path === "code") return path;
        if (path === "province_id") return "province_code";
        if (path === "address") return "street";
        return null;
      });
      for (const field of mapped.fields) {
        setError(field.path as keyof LocationFormInput, {
          type: "server",
          message: field.message,
        });
      }
      if (mapped.fields.length > 0) {
        setFocus(mapped.fields[0].path as keyof LocationFormInput);
      }
      toast.error(
        data?.message ||
          (mapped.fields.length > 0
            ? "Vui lòng kiểm tra lại các trường được đánh dấu."
            : "Không thể thêm kho hàng"),
      );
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
          onClick={openModal}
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

            <form onSubmit={handleSubmit(onSubmit)} noValidate className="p-6">
              <div className="space-y-4">
                <div>
                  <label htmlFor="location-code" className="mb-1 block text-sm font-medium text-slate-700">
                    Mã kho
                  </label>
                  <input
                    id="location-code"
                    type="text"
                    required
                    aria-invalid={errors.code ? true : undefined}
                    aria-describedby={errors.code ? "location-code-error" : undefined}
                    {...register("code")}
                    className="w-full rounded-lg border border-slate-300 px-4 py-2 text-slate-900 outline-none transition-colors focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500"
                    placeholder="VD: WH01"
                  />
                  <FormFieldError id="location-code-error" message={errors.code?.message} />
                </div>

                <div>
                  <label htmlFor="location-name" className="mb-1 block text-sm font-medium text-slate-700">
                    Tên kho
                  </label>
                  <input
                    id="location-name"
                    type="text"
                    required
                    aria-invalid={errors.name ? true : undefined}
                    aria-describedby={errors.name ? "location-name-error" : undefined}
                    {...register("name")}
                    className="w-full rounded-lg border border-slate-300 px-4 py-2 text-slate-900 outline-none transition-colors focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500"
                    placeholder="VD: Kho chính"
                  />
                  <FormFieldError id="location-name-error" message={errors.name?.message} />
                </div>

                <AddressFields
                  value={addressValue}
                  onChange={handleAddressChange}
                  idPrefix="location-address"
                  required
                  showStreet
                  streetPlaceholder="Số nhà, tên đường (không bắt buộc)"
                  inputClassName="w-full rounded-lg border border-slate-300 px-4 py-2 text-slate-900 outline-none transition-colors focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500"
                  labelClassName="mb-1 block text-sm font-medium text-slate-700"
                  errors={{
                    street: errors.street?.message,
                    province: errors.province_code?.message,
                    ward: errors.ward_code?.message,
                  }}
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
