"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import api from "@/lib/api";
import { unwrapEntity } from "@/lib/apiEnvelope";
import { useAdminListQuery } from "@/features/admin/queries";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import {
  insertAdminRow,
  removeAdminRow,
  temporaryAdminId,
  updateAdminRow,
  useAdminListMutation,
  useOptimisticAdminRows,
} from "@/lib/admin-list-mutations";
import {
  attributeFormSchema,
  attributeValueFormSchema,
  mapMerchantApiErrors,
  pickFieldPaths,
  type AttributeFormValues,
  type AttributeValueFormValues,
} from "@/lib/merchant-form-schema";
import type { Attribute, AttributeValue } from "./types";

type ApiErrorPayload = {
  message?: string;
  errors?: Record<string, string[] | string>;
};

const readApiError = (err: unknown): ApiErrorPayload | undefined =>
  (err as { response?: { data?: ApiErrorPayload } } | undefined)?.response
    ?.data;

const describeApiError = (err: unknown, fallback: string): string => {
  const data = readApiError(err);
  if (data?.message?.trim()) return data.message;
  const firstFieldError = data?.errors
    ? Object.values(data.errors)
        .map((value) => (Array.isArray(value) ? value[0] : value))
        .find((value) => typeof value === "string" && value.trim())
    : undefined;
  if (typeof firstFieldError === "string" && firstFieldError.trim()) {
    return firstFieldError;
  }
  if (err instanceof Error && err.message.trim()) return err.message;
  return fallback;
};

const colorCodeDefault = "#000000";
const hexColorPattern =
  /^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const emptyValueForm = (type?: string) => ({
  value: "",
  label: "",
  color_code: type === "color" ? colorCodeDefault : "",
});
const colorCodeForType = (
  type: string | undefined,
  colorCode: string | null | undefined,
): string => {
  const value = colorCode ?? "";
  if (type !== "color") return value;
  const trimmed = value.trim();
  return hexColorPattern.test(trimmed) ? trimmed : colorCodeDefault;
};

export default function useVariantAttributes() {
  const { can } = useAdminAccess();
  const hasGrant = can("attributes.view");
  const canManage = hasGrant && can("attributes.manage");
  const attributesQuery = useAdminListQuery(
    "attributes",
    undefined,
    hasGrant,
  );
  const mutateAttribute = useAdminListMutation<Attribute>("attributes");
  const { rows: attributeRows, isPending } = useOptimisticAdminRows<Attribute>(
    "attributes",
    attributesQuery.data,
  );
  const attributes = hasGrant ? attributeRows : [];
  const loading = attributesQuery.isLoading;

  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const attributeSubmitLock = useRef(false);
  const attributeDeleteLock = useRef(false);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    clearErrors: clearAttributeErrors,
    setFocus,
    formState: { errors },
  } = useForm<AttributeFormValues>({
    resolver: zodResolver(attributeFormSchema),
    defaultValues: { name: "", code: "", type: "select" },
    mode: "onTouched",
  });

  const [valueModalId, setValueModalId] = useState<number | null>(null);
  const valueModalAttr = attributes.find(
    (attribute) => attribute.id === valueModalId,
  );
  const [editingValueId, setEditingValueId] = useState<number | null>(null);
  const editingValue =
    editingValueId === null
      ? null
      : (valueModalAttr?.values?.find(
          (value) => value.id === editingValueId,
        ) ?? null);
  const [submittingValue, setSubmittingValue] = useState(false);
  const valueSubmitLock = useRef(false);
  const valueDeleteLock = useRef(false);
  const {
    register: registerValue,
    handleSubmit: handleValueSubmit,
    reset: resetValue,
    setError: setValueError,
    clearErrors: clearValueErrors,
    setValue: setValueField,
    setFocus: setValueFocus,
    control: valueControl,
    formState: { errors: valueErrors },
  } = useForm<AttributeValueFormValues>({
    resolver: zodResolver(attributeValueFormSchema),
    defaultValues: emptyValueForm(),
    mode: "onTouched",
  });
  const colorCode = useWatch({ control: valueControl, name: "color_code" });

  useEffect(() => {
    if (attributesQuery.isError) {
      console.error(
        "Không thể tải danh sách thuộc tính biến thể",
        attributesQuery.error,
      );
      toast.error("Không thể tải danh sách thuộc tính biến thể");
    }
  }, [attributesQuery.isError, attributesQuery.error]);

  const handleOpenModal = (attr?: Attribute) => {
    if (!canManage) {
      toast.error("Bạn không có quyền quản lý thuộc tính biến thể.");
      return;
    }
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
    clearAttributeErrors();
    setModalOpen(true);
  };

  const onSubmit = async (values: AttributeFormValues) => {
    if (!canManage) {
      toast.error("Bạn không có quyền quản lý thuộc tính biến thể.");
      return;
    }
    if (submitting || attributeSubmitLock.current) return;
    attributeSubmitLock.current = true;
    clearAttributeErrors();
    const id = editingId ?? temporaryAdminId();
    const preview = editingId
      ? updateAdminRow<Attribute>(id, (attribute: Attribute) => ({
          ...attribute,
          ...values,
        }))
      : insertAdminRow<Attribute>({ id, ...values, values: [] });
    setSubmitting(true);
    setModalOpen(false);

    try {
      await mutateAttribute(
        id,
        preview,
        () =>
          editingId
            ? api.put(`/admin/attributes/${editingId}`, values)
            : api.post("/admin/attributes", values),
        (response) => {
          const saved = unwrapEntity<Attribute>(response.data);
          if (!saved) return;
          return editingId
            ? updateAdminRow(id, (attribute: Attribute) => ({
                ...attribute,
                ...saved,
              }))
            : insertAdminRow(saved);
        },
      );
      toast.success(
        editingId
          ? "Cập nhật thuộc tính thành công"
          : "Tạo thuộc tính mới thành công",
      );
    } catch (err: unknown) {
      console.error("Không thể lưu thuộc tính biến thể", err);
      setModalOpen(true);
      const data = readApiError(err);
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
      attributeSubmitLock.current = false;
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!canManage) {
      toast.error("Bạn không có quyền quản lý thuộc tính biến thể.");
      return;
    }
    if (attributeDeleteLock.current || isPending(id)) return;
    const target = attributes.find((attribute) => attribute.id === id);
    const isUsed = target?.values?.some(
      (value) => (value.products_count ?? 0) > 0,
    );
    if (isUsed) {
      toast.error(
        "Không thể xóa thuộc tính đang được sử dụng cho sản phẩm.",
      );
      return;
    }
    if (
      !confirm(
        "Bạn có chắc muốn xóa thuộc tính này và các giá trị đi kèm?",
      )
    )
      return;

    attributeDeleteLock.current = true;
    try {
      await mutateAttribute(
        id,
        removeAdminRow(id),
        () => api.delete(`/admin/attributes/${id}`),
      );
      toast.success("Xóa thuộc tính thành công");
    } catch (err: unknown) {
      console.error("Không thể xóa thuộc tính", err);
      toast.error(describeApiError(err, "Không thể xóa thuộc tính"));
    } finally {
      attributeDeleteLock.current = false;
    }
  };

  const openValueModal = (attr: Attribute) => {
    setValueModalId(attr.id);
    setEditingValueId(null);
    resetValue(emptyValueForm(attr.type));
    clearValueErrors();
  };

  const closeValueModal = () => {
    if (submittingValue) return;
    const type = valueModalAttr?.type;
    setValueModalId(null);
    setEditingValueId(null);
    resetValue(emptyValueForm(type));
    clearValueErrors();
  };

  const openEditValue = (value: AttributeValue) => {
    if (!canManage) {
      toast.error("Bạn không có quyền quản lý thuộc tính biến thể.");
      return;
    }
    setEditingValueId(value.id);
    resetValue({
      value: value.value ?? "",
      label: value.label ?? "",
      color_code: colorCodeForType(valueModalAttr?.type, value.color_code),
    });
    clearValueErrors();
    setValueFocus("value");
  };

  const cancelEditValue = () => {
    if (submittingValue) return;
    setEditingValueId(null);
    resetValue(emptyValueForm(valueModalAttr?.type));
    clearValueErrors();
  };

  const applyValuePatch = (
    attributeId: number,
    patch: Partial<AttributeValue> & { id: number },
  ) =>
    updateAdminRow(attributeId, (attribute: Attribute) => ({
      ...attribute,
      values: (attribute.values ?? []).map((current) =>
        current.id === patch.id ? { ...current, ...patch } : current,
      ),
    }));

  const onSubmitValue = async (values: AttributeValueFormValues) => {
    if (!valueModalAttr) return;
    if (!canManage) {
      toast.error("Bạn không có quyền quản lý thuộc tính biến thể.");
      return;
    }
    const attributeId = valueModalAttr.id;
    if (
      valueSubmitLock.current ||
      submittingValue ||
      isPending(attributeId)
    ) {
      return;
    }
    if (editingValueId !== null && !editingValue) {
      setEditingValueId(null);
      toast.error("Giá trị cần chỉnh sửa không còn tồn tại.");
      return;
    }
    const editing = editingValueId !== null ? editingValue : null;

    valueSubmitLock.current = true;
    setSubmittingValue(true);
    clearValueErrors();
    const isColor = valueModalAttr.type === "color";
    const submittedColorCode = values.color_code.trim();

    try {
      if (editing) {
        const target = editing;
        const payload = {
          value: values.value,
          label: values.label.trim() ? values.label : null,
          color_code: isColor
            ? submittedColorCode || colorCodeDefault
            : submittedColorCode
              ? values.color_code
              : null,
        };
        await mutateAttribute(
          attributeId,
          applyValuePatch(attributeId, {
            id: target.id,
            value: payload.value,
            label: payload.label,
            color_code: payload.color_code,
          }),
          () =>
            api.put(`/admin/attributes/values/${target.id}`, payload),
          (response) => {
            const saved = unwrapEntity<AttributeValue>(response.data);
            if (!saved) return undefined;
            return applyValuePatch(attributeId, {
              ...saved,
              label: saved.label ?? null,
              color_code: saved.color_code ?? null,
              products_count:
                saved.products_count ?? target.products_count ?? 0,
            });
          },
        );
        toast.success("Cập nhật giá trị thành công");
        setEditingValueId(null);
        resetValue(emptyValueForm(valueModalAttr.type));
        clearValueErrors();
      } else {
        const payload = {
          value: values.value,
          label: values.label || undefined,
          color_code: isColor
            ? submittedColorCode || colorCodeDefault
            : values.color_code || undefined,
        };
        const draft: AttributeValue = {
          id: temporaryAdminId(),
          attribute_id: attributeId,
          value: payload.value,
          label: payload.label,
          color_code: payload.color_code,
          products_count: 0,
        };
        const appendValue = (value: AttributeValue) =>
          updateAdminRow(attributeId, (attribute: Attribute) => ({
            ...attribute,
            values: [
              ...(attribute.values ?? []).filter(
                (current) => current.id !== value.id,
              ),
              value,
            ],
          }));
        await mutateAttribute(
          attributeId,
          appendValue(draft),
          () =>
            api.post(`/admin/attributes/${attributeId}/values`, payload),
          (response) => {
            const saved = unwrapEntity<AttributeValue>(response.data);
            return saved
              ? appendValue({
                  ...saved,
                  products_count: saved.products_count ?? 0,
                })
              : undefined;
          },
        );
        toast.success("Thêm giá trị thành công");
        resetValue(emptyValueForm(valueModalAttr.type));
        clearValueErrors();
      }
    } catch (err: unknown) {
      console.error("Không thể lưu giá trị thuộc tính", err);
      const data = readApiError(err);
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
      if (mapped.fields.length > 0) {
        setValueFocus(mapped.fields[0].path as keyof AttributeValueFormValues);
      }
      toast.error(
        data?.message ||
          (mapped.fields.length > 0
            ? "Vui lòng kiểm tra lại các trường được đánh dấu."
            : "Có lỗi xảy ra"),
      );
    } finally {
      valueSubmitLock.current = false;
      setSubmittingValue(false);
    }
  };

  const handleDeleteValue = async (valId: number) => {
    if (!valueModalAttr) return;
    if (!canManage) {
      toast.error("Bạn không có quyền quản lý thuộc tính biến thể.");
      return;
    }
    const attributeId = valueModalAttr.id;
    if (valueDeleteLock.current || isPending(attributeId)) return;
    const target = valueModalAttr.values?.find((value) => value.id === valId);
    if (!target) return;
    const usedCount = target.products_count ?? 0;
    if (usedCount > 0) {
      toast.error(
        `Không thể xóa giá trị đang được dùng cho ${usedCount} sản phẩm.`,
      );
      return;
    }
    if (!confirm(`Xóa giá trị "${target.value}"?`)) return;

    valueDeleteLock.current = true;
    const removeValue = updateAdminRow(attributeId, (attribute: Attribute) => ({
      ...attribute,
      values: (attribute.values ?? []).filter(
        (value) => value.id !== valId,
      ),
    }));

    try {
      await mutateAttribute(
        attributeId,
        removeValue,
        () => api.delete(`/admin/attributes/values/${valId}`),
      );
      toast.success("Đã xóa giá trị");
      if (editingValueId === valId) {
        setEditingValueId(null);
        resetValue(emptyValueForm(valueModalAttr.type));
        clearValueErrors();
      }
    } catch (err: unknown) {
      console.error("Không thể xóa giá trị thuộc tính", err);
      toast.error(describeApiError(err, "Không thể xóa giá trị"));
    } finally {
      valueDeleteLock.current = false;
    }
  };

  return {
    attributes,
    loading,
    isPending,
    canManage,
    modalOpen,
    submitting,
    editingId,
    register,
    errors,
    handleOpenModal,
    onSubmit: (event: FormEvent<HTMLFormElement>) => {
      void handleSubmit(onSubmit)(event);
    },
    handleDelete,
    closeModal: () => {
      if (submitting) return;
      setModalOpen(false);
      clearAttributeErrors();
    },
    valueModalAttr,
    editingValue,
    submittingValue,
    registerValue,
    valueErrors,
    colorCode,
    setValueField,
    openValueModal,
    closeValueModal,
    openEditValue,
    cancelEditValue,
    onSubmitValue: (event: FormEvent<HTMLFormElement>) => {
      void handleValueSubmit(onSubmitValue)(event);
    },
    onDeleteValue: handleDeleteValue,
  };
}
