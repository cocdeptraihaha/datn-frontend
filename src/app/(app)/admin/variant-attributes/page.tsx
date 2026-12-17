"use client";

import { ModalOverlay } from "@/components/ui/ModalOverlay";
import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { Plus, Trash2, Edit2, Loader2, Sliders, X } from "lucide-react";
import FormFieldError from "@/components/admin/FormFieldError";
import {
  attributeFormSchema,
  attributeValueFormSchema,
  mapMerchantApiErrors,
  pickFieldPaths,
  type AttributeFormValues,
  type AttributeValueFormValues,
} from "@/lib/merchant-form-schema";
import api from "@/lib/api";
import { unwrapEntity } from "@/lib/apiEnvelope";
import { useAdminListQuery } from "@/lib/queries";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import { insertAdminRow, removeAdminRow, temporaryAdminId, updateAdminRow, useAdminListMutation, useOptimisticAdminRows } from "@/lib/admin-list-mutations";
import { toast } from "sonner";

interface AttributeValue {
  id: number;
  attribute_id: number;
  value: string;
  label?: string;
  color_code?: string;
  created_at?: string;
  updated_at?: string;
}

interface Attribute {
  id: number;
  name: string;
  code: string;
  type: string;
  values: AttributeValue[];
  created_at?: string;
  updated_at?: string;
}

export default function AdminAttributesPage() {
  const { loading: accessLoading, tenantId, can } = useAdminAccess();
  if (accessLoading) {
    return <AttributesGateState message="Đang tải quyền truy cập…" />;
  }
  if (!tenantId || !can("attributes.view")) {
    return <AttributesGateState message="Bạn không có quyền xem thuộc tính biến thể." />;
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
  const { can } = useAdminAccess();
  const hasGrant = can("attributes.view");
  const attributesQuery = useAdminListQuery("attributes", undefined, hasGrant);
  const mutateAttribute = useAdminListMutation<Attribute>("attributes");
  const { rows: attributeRows, isPending } = useOptimisticAdminRows<Attribute>("attributes", attributesQuery.data);
  const attributes = hasGrant ? attributeRows : [];
  const loading = attributesQuery.isLoading;

  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    setFocus,
    formState: { errors },
  } = useForm<AttributeFormValues>({
    resolver: zodResolver(attributeFormSchema),
    defaultValues: { name: "", code: "", type: "select" },
    mode: "onTouched",
  });

  // Value inline modal
  const [valueModalId, setValueModalId] = useState<number | null>(null);
  const valueModalAttr = attributes.find((attribute) => attribute.id === valueModalId);
  const [submittingValue, setSubmittingValue] = useState(false);
  const {
    register: registerValue,
    handleSubmit: handleValueSubmit,
    reset: resetValue,
    setError: setValueError,
    setValue: setValueField,
    control: valueControl,
    formState: { errors: valueErrors },
  } = useForm<AttributeValueFormValues>({
    resolver: zodResolver(attributeValueFormSchema),
    defaultValues: { value: "", label: "", color_code: "" },
    mode: "onTouched",
  });
  const colorCode = useWatch({ control: valueControl, name: "color_code" });

  useEffect(() => {
    if (attributesQuery.isError) toast.error("Không thể tải danh sách thuộc tính biến thể");
  }, [attributesQuery.isError]);

  const handleOpenModal = (attr?: Attribute) => {
    if (attr) {
      setEditingId(attr.id);
      reset({
        name: attr.name,
        code: attr.code,
        type: attr.type as AttributeFormValues["type"],
      });
    } else {
      setEditingId(null);
      reset({ name: "", code: "", type: "select" });
    }
    setModalOpen(true);
  };

  const onSubmit = async (values: AttributeFormValues) => {
    if (submitting) return;
    const id = editingId ?? temporaryAdminId();
    const preview = editingId
      ? updateAdminRow<Attribute>(id, (attribute: Attribute) => ({ ...attribute, ...values }))
      : insertAdminRow<Attribute>({ id, ...values, values: [] });
    setSubmitting(true);
    setModalOpen(false);

    try {
      await mutateAttribute(id, preview, () =>
        editingId
          ? api.put(`/admin/attributes/${editingId}`, values)
          : api.post("/admin/attributes", values),
      (response) => {
        const saved = unwrapEntity<Attribute>(response.data);
        if (!saved) return;
        return editingId
          ? updateAdminRow(id, (attribute: Attribute) => ({ ...attribute, ...saved }))
          : insertAdminRow(saved);
      });
      toast.success(editingId ? "Cập nhật thuộc tính thành công" : "Tạo thuộc tính mới thành công");
    } catch (err: unknown) {
      setModalOpen(true);
      const data = (err as {
        response?: { data?: { message?: string; errors?: Record<string, string[] | string> } };
      }).response?.data;
      const mapped = mapMerchantApiErrors(
        data?.errors,
        pickFieldPaths(["name", "code", "type"]),
      );
      for (const field of mapped.fields) {
        setError(field.path as keyof AttributeFormValues, {
          type: "server",
          message: field.message,
        });
      }
      if (mapped.fields.length > 0) {
        setFocus(mapped.fields[0].path as keyof AttributeFormValues);
      }
      toast.error(
        data?.message ||
          (mapped.fields.length > 0
            ? "Vui lòng kiểm tra lại các trường được đánh dấu."
            : "Có lỗi xảy ra"),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Bạn có chắc muốn xóa thuộc tính này và các giá trị đi kèm?"))
      return;

    try {
      await mutateAttribute(id, removeAdminRow(id), () => api.delete(`/admin/attributes/${id}`));
      toast.success("Xóa thuộc tính thành công");
    } catch {
      toast.error("Không thể xóa thuộc tính");
    }
  };

  const onAddValue = async (values: AttributeValueFormValues) => {
    if (!valueModalAttr || isPending(valueModalAttr.id)) return;
    const attributeId = valueModalAttr.id;
    const payload = {
      value: values.value,
      label: values.label || undefined,
      color_code: values.color_code || undefined,
    };
    const draft = { id: temporaryAdminId(), attribute_id: attributeId, ...payload };
    const appendValue = (value: AttributeValue) =>
      updateAdminRow(attributeId, (attribute: Attribute) => ({
        ...attribute,
        values: [...attribute.values.filter((current) => current.id !== value.id), value],
      }));
    setSubmittingValue(true);

    try {
      await mutateAttribute(attributeId, appendValue(draft), () =>
        api.post(`/admin/attributes/${attributeId}/values`, payload),
      (response) => {
        const saved = unwrapEntity<AttributeValue>(response.data);
        return saved ? appendValue(saved) : undefined;
      });
      toast.success("Thêm giá trị thành công");
      resetValue({ value: "", label: "", color_code: "" });
    } catch (err: unknown) {
      const data = (err as {
        response?: { data?: { message?: string; errors?: Record<string, string[] | string> } };
      }).response?.data;
      const mapped = mapMerchantApiErrors(
        data?.errors,
        pickFieldPaths(["value", "label", "color_code"]),
      );
      for (const field of mapped.fields) {
        setValueError(field.path as keyof AttributeValueFormValues, {
          type: "server",
          message: field.message,
        });
      }
      if (mapped.fields.length === 0) {
        toast.error(data?.message || "Có lỗi xảy ra");
      }
    } finally {
      setSubmittingValue(false);
    }
  };

  const handleDeleteValue = async (valId: number) => {
    if (!valueModalAttr || !confirm("Xóa giá trị này?")) return;
    const attributeId = valueModalAttr.id;
    const removeValue = updateAdminRow(attributeId, (attribute: Attribute) => ({
      ...attribute,
      values: attribute.values.filter((value) => value.id !== valId),
    }));

    try {
      await mutateAttribute(attributeId, removeValue, () => api.delete(`/admin/attributes/values/${valId}`));
      toast.success("Đã xóa giá trị");
    } catch {
      toast.error("Không thể xóa giá trị");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-[var(--app-card-foreground)]">Thuộc tính biến thể</h1>
          <p className="text-sm text-[var(--app-muted-foreground)] mt-1">
            Khai báo và cấu hình các thuộc tính tạo biến thể (Size, Màu sắc, RAM, v.v.).
          </p>
        </div>
        <button
          onClick={() => handleOpenModal()}
          disabled={submitting}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--app-primary)] hover:bg-[var(--app-primary-hover)] text-[var(--app-primary-foreground)] text-sm font-semibold rounded-lg shadow-sm transition-colors"
        >
          <Plus className="h-4 w-4" />
          Thêm thuộc tính
        </button>
      </div>

      <div className="admin-card overflow-hidden">
        {loading && attributes.length === 0 ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-8 w-8 text-[var(--app-accent-foreground)] animate-spin" />
          </div>
        ) : attributes.length === 0 ? (
          <div className="text-center py-16 px-4">
            <Sliders className="h-12 w-12 text-[var(--app-muted-foreground)] mx-auto mb-3" />
            <p className="text-[var(--app-muted-foreground)] font-medium">Chưa có thuộc tính nào</p>
            <p className="text-xs text-[var(--app-muted-foreground)] mt-1">
              Thêm thuộc tính để tạo biến thể SKU cho sản phẩm.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-[var(--app-muted-foreground)]">
              <thead className="bg-[var(--app-muted)] text-xs uppercase text-[var(--app-muted-foreground)] font-semibold border-b border-[var(--app-border)]">
                <tr>
                  <th className="px-6 py-3">Tên thuộc tính</th>
                  <th className="px-6 py-3">Mã Code</th>
                  <th className="px-6 py-3">Kiểu hiển thị</th>
                  <th className="px-6 py-3">Các giá trị (Values)</th>
                  <th className="px-6 py-3 text-right">Hành động</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--app-border)]">
                {attributes.map((attr) => (
                  <tr key={attr.id} aria-busy={isPending(attr.id)} className="hover:bg-[var(--app-muted)] transition-colors">
                    <td className="px-6 py-4 font-semibold text-[var(--app-card-foreground)]">
                      {attr.name}
                    </td>
                    <td className="px-6 py-4 font-mono text-xs text-[var(--app-accent-foreground)]">
                      {attr.code}
                    </td>
                    <td className="px-6 py-4 capitalize">
                      <span className="px-2 py-0.5 rounded text-xs font-medium bg-[var(--app-muted)] text-[var(--app-card-foreground)]">
                        {attr.type}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-wrap gap-1.5 items-center">
                        {attr.values?.map((val) => (
                          <span
                            key={val.id}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-[var(--app-accent)] text-[var(--app-accent-foreground)] border border-[color:color-mix(in_oklab,var(--app-accent-foreground)_25%,transparent)]"
                          >
                            {val.color_code && (
                              <span
                                className="w-2.5 h-2.5 rounded-full border border-[var(--app-input)]"
                                style={{ backgroundColor: val.color_code }}
                              />
                            )}
                            {val.value}
                          </span>
                        ))}
                        <button
                          onClick={() => {
                            setValueModalId(attr.id);
                            resetValue({ value: "", label: "", color_code: "" });
                          }}
                          disabled={submitting || isPending(attr.id)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 text-xs text-[var(--app-muted-foreground)] hover:text-[var(--app-accent-foreground)] hover:bg-[var(--app-muted)] rounded border border-dashed border-[var(--app-input)]"
                        >
                          <Plus className="h-3 w-3" />
                          Thêm giá trị
                        </button>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right space-x-2">
                      <button
                        onClick={() => handleOpenModal(attr)}
                        disabled={submitting || isPending(attr.id)}
                        className="p-1.5 text-[var(--app-muted-foreground)] hover:text-[var(--app-accent-foreground)] hover:bg-[var(--app-muted)] rounded-md transition-colors"
                        title="Chỉnh sửa"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(attr.id)}
                        disabled={submitting || isPending(attr.id)}
                        className="p-1.5 text-[var(--app-muted-foreground)] hover:text-[var(--app-danger)] hover:bg-[var(--app-danger-bg)] rounded-md transition-colors"
                        title="Xóa"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Add/Edit Attribute */}
      {modalOpen && (
        <ModalOverlay onClose={() => setModalOpen(false)} className="bg-[var(--app-overlay)]">
          <div className="bg-[var(--app-popover)] text-[var(--app-popover-foreground)] rounded-xl shadow-xl max-w-md w-full p-6 space-y-4">
            <h2 className="text-lg font-bold text-[var(--app-card-foreground)]">
              {editingId ? "Cập nhật thuộc tính" : "Thêm thuộc tính mới"}
            </h2>

            <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
              <div>
                <label htmlFor="attribute-name" className="block text-xs font-semibold uppercase text-[var(--app-muted-foreground)] mb-1">
                  Tên hiển thị *
                </label>
                <input
                  id="attribute-name"
                  type="text"
                  required
                  aria-invalid={errors.name ? true : undefined}
                  aria-describedby={errors.name ? "attribute-name-error" : undefined}
                  {...register("name")}
                  placeholder="Ví dụ: Kích cỡ, Màu sắc, Dung lượng..."
                  className="w-full px-3 py-2 text-sm border border-[var(--app-input)] rounded-lg focus:ring-2 focus:ring-[var(--app-focus)] focus:border-[var(--app-focus)] bg-[var(--app-card)] text-[var(--app-card-foreground)]"
                />
                <FormFieldError id="attribute-name-error" message={errors.name?.message} />
              </div>

              <div>
                <label htmlFor="attribute-code" className="block text-xs font-semibold uppercase text-[var(--app-muted-foreground)] mb-1">
                  Mã Code định danh *
                </label>
                <input
                  id="attribute-code"
                  type="text"
                  required
                  aria-invalid={errors.code ? true : undefined}
                  aria-describedby={errors.code ? "attribute-code-error" : undefined}
                  {...register("code")}
                  placeholder="Ví dụ: size, color, storage, ram..."
                  className="w-full px-3 py-2 text-sm border border-[var(--app-input)] rounded-lg focus:ring-2 focus:ring-[var(--app-focus)] focus:border-[var(--app-focus)] bg-[var(--app-card)] text-[var(--app-card-foreground)]"
                />
                <FormFieldError id="attribute-code-error" message={errors.code?.message} />
              </div>

              <div>
                <label htmlFor="attribute-type" className="block text-xs font-semibold uppercase text-[var(--app-muted-foreground)] mb-1">
                  Loại thuộc tính
                </label>
                <select
                  id="attribute-type"
                  aria-invalid={errors.type ? true : undefined}
                  aria-describedby={errors.type ? "attribute-type-error" : undefined}
                  {...register("type")}
                  className="w-full px-3 py-2 text-sm border border-[var(--app-input)] rounded-lg focus:ring-2 focus:ring-[var(--app-focus)] focus:border-[var(--app-focus)] bg-[var(--app-card)] text-[var(--app-card-foreground)]"
                >
                  <option value="select">Dropdown / Danh sách lựa chọn (select)</option>
                  <option value="color">Mã màu (color)</option>
                  <option value="text">Văn bản (text)</option>
                  <option value="number">Số lượng / Kích thước (number)</option>
                </select>
                <FormFieldError id="attribute-type-error" message={errors.type?.message} />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)] rounded-lg transition-colors"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-sm font-medium text-[var(--app-primary-foreground)] bg-[var(--app-primary)] hover:bg-[var(--app-primary-hover)] rounded-lg transition-colors flex items-center gap-2 disabled:opacity-50"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {editingId ? "Lưu thay đổi" : "Tạo thuộc tính"}
                </button>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}

      {/* Modal Manage Values */}
      {valueModalAttr && (
        <ModalOverlay onClose={() => setValueModalId(null)} className="bg-[var(--app-overlay)]">
          <div className="bg-[var(--app-popover)] text-[var(--app-popover-foreground)] rounded-xl shadow-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3">
              <div>
                <h2 className="text-lg font-bold text-[var(--app-card-foreground)]">
                  Quản lý giá trị: {valueModalAttr.name}
                </h2>
                <p className="text-xs text-[var(--app-muted-foreground)]">Mã: {valueModalAttr.code}</p>
              </div>
              <button
                onClick={() => setValueModalId(null)}
                className="text-[var(--app-muted-foreground)] hover:text-[var(--app-muted-foreground)] p-1"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* List existing values */}
            <div className="space-y-2 max-h-56 overflow-y-auto">
              <span className="text-xs font-semibold uppercase text-[var(--app-muted-foreground)]">
                Các giá trị hiện có ({valueModalAttr.values?.length || 0})
              </span>
              <div className="flex flex-wrap gap-2">
                {valueModalAttr.values?.map((val) => (
                  <div
                    key={val.id}
                    className="inline-flex items-center gap-2 px-3 py-1 bg-[var(--app-muted)] rounded-lg text-xs font-medium text-[var(--app-card-foreground)]"
                  >
                    {val.color_code && (
                      <span
                        className="w-3 h-3 rounded-full border border-[var(--app-input)]"
                        style={{ backgroundColor: val.color_code }}
                      />
                    )}
                    <span>{val.value}</span>
                    {val.label && <span className="text-[var(--app-muted-foreground)]">({val.label})</span>}
                    <button
                      onClick={() => handleDeleteValue(val.id)}
                      disabled={isPending(valueModalAttr.id)}
                      className="text-[var(--app-muted-foreground)] hover:text-[var(--app-danger)] ml-1"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Add new value form */}
            <form
              onSubmit={handleValueSubmit(onAddValue)}
              noValidate
              className="p-4 bg-[var(--app-muted)] rounded-lg border border-[var(--app-border)] space-y-3"
            >
              <h3 className="text-xs font-semibold uppercase text-[var(--app-card-foreground)]">
                Thêm giá trị mới
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="attribute-value" className="block text-xs text-[var(--app-muted-foreground)] mb-1">
                    Giá trị (Value) *
                  </label>
                  <input
                    id="attribute-value"
                    type="text"
                    required
                    aria-invalid={valueErrors.value ? true : undefined}
                    aria-describedby={valueErrors.value ? "attribute-value-error" : undefined}
                    {...registerValue("value")}
                    placeholder="VD: XL, 256GB, Đỏ..."
                    className="w-full px-2.5 py-1.5 text-xs border border-[var(--app-input)] rounded bg-[var(--app-card)] text-[var(--app-card-foreground)]"
                  />
                  <FormFieldError id="attribute-value-error" message={valueErrors.value?.message} />
                </div>
                <div>
                  <label htmlFor="attribute-value-label" className="block text-xs text-[var(--app-muted-foreground)] mb-1">
                    Nhãn (Label)
                  </label>
                  <input
                    id="attribute-value-label"
                    type="text"
                    aria-invalid={valueErrors.label ? true : undefined}
                    aria-describedby={valueErrors.label ? "attribute-value-label-error" : undefined}
                    {...registerValue("label")}
                    placeholder="VD: Extra Large..."
                    className="w-full px-2.5 py-1.5 text-xs border border-[var(--app-input)] rounded bg-[var(--app-card)] text-[var(--app-card-foreground)]"
                  />
                  <FormFieldError id="attribute-value-label-error" message={valueErrors.label?.message} />
                </div>
              </div>

              {valueModalAttr.type === "color" && (
                <div>
                  <label htmlFor="attribute-value-color" className="block text-xs text-[var(--app-muted-foreground)] mb-1">
                    Mã màu Hex (Color Code)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      aria-label="Chọn màu"
                      value={colorCode || "#000000"}
                      onChange={(e) => setValueField("color_code", e.target.value)}
                      className="h-8 w-12 border border-[var(--app-input)] rounded cursor-pointer"
                    />
                    <input
                      id="attribute-value-color"
                      type="text"
                      aria-invalid={valueErrors.color_code ? true : undefined}
                      aria-describedby={valueErrors.color_code ? "attribute-value-color-error" : undefined}
                      {...registerValue("color_code")}
                      placeholder="#FF0000"
                      className="flex-1 px-2.5 py-1.5 text-xs border border-[var(--app-input)] rounded bg-[var(--app-card)] text-[var(--app-card-foreground)]"
                    />
                  </div>
                  <FormFieldError id="attribute-value-color-error" message={valueErrors.color_code?.message} />
                </div>
              )}

              <button
                type="submit"
                disabled={submittingValue}
                className="w-full py-1.5 text-xs font-semibold text-[var(--app-primary-foreground)] bg-[var(--app-primary)] hover:bg-[var(--app-primary-hover)] rounded transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {submittingValue && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Thêm giá trị
              </button>
            </form>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setValueModalId(null)}
                className="px-4 py-2 text-sm font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)] rounded-lg transition-colors"
              >
                Đóng
              </button>
            </div>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
}
