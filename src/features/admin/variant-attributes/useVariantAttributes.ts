"use client";

import { useEffect, useState } from "react";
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

export default function useVariantAttributes() {
  const { can } = useAdminAccess();
  const hasGrant = can("attributes.view");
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

  const [valueModalId, setValueModalId] = useState<number | null>(null);
  const valueModalAttr = attributes.find(
    (attribute) => attribute.id === valueModalId,
  );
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
    if (attributesQuery.isError) {
      toast.error("Không thể tải danh sách thuộc tính biến thể");
    }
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
      setModalOpen(true);
      const data = (
        err as {
          response?: {
            data?: {
              message?: string;
              errors?: Record<string, string[] | string>;
            };
          };
        }
      ).response?.data;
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
    if (
      !confirm(
        "Bạn có chắc muốn xóa thuộc tính này và các giá trị đi kèm?",
      )
    )
      return;

    try {
      await mutateAttribute(
        id,
        removeAdminRow(id),
        () => api.delete(`/admin/attributes/${id}`),
      );
      toast.success("Xóa thuộc tính thành công");
    } catch {
      toast.error("Không thể xóa thuộc tính");
    }
  };

  const openValueModal = (attr: Attribute) => {
    setValueModalId(attr.id);
    resetValue({ value: "", label: "", color_code: "" });
  };

  const closeValueModal = () => setValueModalId(null);

  const onAddValue = async (values: AttributeValueFormValues) => {
    if (!valueModalAttr || isPending(valueModalAttr.id)) return;
    const attributeId = valueModalAttr.id;
    const payload = {
      value: values.value,
      label: values.label || undefined,
      color_code: values.color_code || undefined,
    };
    const draft = {
      id: temporaryAdminId(),
      attribute_id: attributeId,
      ...payload,
    };
    const appendValue = (value: AttributeValue) =>
      updateAdminRow(attributeId, (attribute: Attribute) => ({
        ...attribute,
        values: [
          ...attribute.values.filter((current) => current.id !== value.id),
          value,
        ],
      }));
    setSubmittingValue(true);

    try {
      await mutateAttribute(
        attributeId,
        appendValue(draft),
        () => api.post(`/admin/attributes/${attributeId}/values`, payload),
        (response) => {
          const saved = unwrapEntity<AttributeValue>(response.data);
          return saved ? appendValue(saved) : undefined;
        },
      );
      toast.success("Thêm giá trị thành công");
      resetValue({ value: "", label: "", color_code: "" });
    } catch (err: unknown) {
      const data = (
        err as {
          response?: {
            data?: {
              message?: string;
              errors?: Record<string, string[] | string>;
            };
          };
        }
      ).response?.data;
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
      await mutateAttribute(
        attributeId,
        removeValue,
        () => api.delete(`/admin/attributes/values/${valId}`),
      );
      toast.success("Đã xóa giá trị");
    } catch {
      toast.error("Không thể xóa giá trị");
    }
  };

  return {
    attributes,
    loading,
    isPending,
    modalOpen,
    submitting,
    editingId,
    register,
    errors,
    handleOpenModal,
    onSubmit: handleSubmit(onSubmit),
    handleDelete,
    closeModal: () => setModalOpen(false),
    valueModalAttr,
    submittingValue,
    registerValue,
    valueErrors,
    colorCode,
    setValueField,
    openValueModal,
    closeValueModal,
    onSubmitValue: handleValueSubmit(onAddValue),
    onDeleteValue: handleDeleteValue,
  };
}
