"use client";

import type { Dispatch, SetStateAction } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import api from "@/lib/api";
import { unwrapList, unwrapMeta } from "@/lib/apiEnvelope";

import { useAdminAccess } from "./AdminAccessProvider";

export type ProductSpecRow = { key: string; value: string };

export type ProductSpecTemplate = {
  id: number;
  name: string;
  fields: string[];
};

type TemplatesData = {
  templates: ProductSpecTemplate[];
  available: boolean;
};

const QUERY_KEY = "admin-product-spec-templates";

const normalizeKey = (value: string) =>
  value.trim().normalize("NFC").toLowerCase();

export function useProductSpecTemplateCatalog() {
  const { can, loading: accessLoading, tenantId } = useAdminAccess();
  const queryClient = useQueryClient();

  const canView = Boolean(tenantId) && !accessLoading && can("products.view");

  const query = useQuery<TemplatesData>({
    queryKey: [QUERY_KEY, tenantId],
    enabled: canView,
    queryFn: async () => {
      const response = await api.get("/admin/product-spec-templates", {
        headers: { "X-Tenant-Id": tenantId as string },
      });
      const meta = unwrapMeta(response.data) as
        | { available?: boolean }
        | undefined;
      return {
        templates: unwrapList(response.data) as ProductSpecTemplate[],
        available: meta?.available !== false,
      };
    },
  });

  const templates = query.data?.templates ?? [];

  const tableAvailable = !query.isError && (query.data?.available ?? false);
  const available = query.data?.available ?? true;

  const canCreate =
    canView &&
    tableAvailable &&
    (can("products.create") || can("products.update"));
  const canEdit = canView && tableAvailable && can("products.update");
  const canDelete = canView && tableAvailable && can("products.delete");

  const creation = useMutation({
    mutationFn: async ({
      name,
      fields,
      tenant,
    }: {
      name: string;
      fields: string[];
      tenant: string;
    }) => {
      await api.post(
        "/admin/product-spec-templates",
        { name: name.trim(), fields },
        { headers: { "X-Tenant-Id": tenant } },
      );
    },
    onSuccess: async (_result, variables) => {
      await queryClient.invalidateQueries({
        queryKey: [QUERY_KEY, variables.tenant],
      });
    },
  });

  const editingMutation = useMutation({
    mutationFn: async ({
      id,
      name,
      fields,
      tenant,
    }: {
      id: number;
      name: string;
      fields: string[];
      tenant: string;
    }) => {
      const response = await api.patch(
        "/admin/product-spec-templates/" + id,
        { name: name.trim(), fields },
        { headers: { "X-Tenant-Id": tenant } },
      );
      return response.data;
    },
    onSuccess: async (_result, variables) => {
      await queryClient.invalidateQueries({
        queryKey: [QUERY_KEY, variables.tenant],
      });
    },
  });

  const deletion = useMutation({
    mutationFn: async ({ id, tenant }: { id: number; tenant: string }) => {
      await api.delete("/admin/product-spec-templates/" + id, {
        headers: { "X-Tenant-Id": tenant },
      });
    },
    onSuccess: async (_result, variables) => {
      const key = [QUERY_KEY, variables.tenant];
      queryClient.setQueryData<TemplatesData>(key, (current) =>
        current
          ? {
              ...current,
              templates: current.templates.filter(
                (template) => template.id !== variables.id,
              ),
            }
          : current,
      );
      await queryClient.invalidateQueries({ queryKey: key });
    },
  });

  const create = async (name: string, fields: string[]): Promise<void> => {
    if (!canCreate || !tenantId) {
      throw new Error("Không có quyền tạo mẫu thông số.");
    }
    await creation.mutateAsync({ name, fields, tenant: tenantId });
  };

  const edit = async (
    id: number,
    name: string,
    fields: string[],
  ): Promise<void> => {
    if (!canEdit || !tenantId) {
      throw new Error("Không có quyền sửa mẫu thông số.");
    }
    await editingMutation.mutateAsync({ id, name, fields, tenant: tenantId });
  };

  const remove = async (id: number): Promise<void> => {
    if (!canDelete || !tenantId) {
      throw new Error("Không có quyền xóa mẫu thông số.");
    }
    await deletion.mutateAsync({ id, tenant: tenantId });
  };

  return {
    tenantId: tenantId ?? null,
    visible: canView,
    accessLoading,
    available,
    loading: accessLoading || (canView && query.isPending),
    error: query.isError,
    templates,
    canCreate,
    create,
    creating: creation.isPending,
    canEdit,
    edit,
    editing: editingMutation.isPending,
    canDelete,
    remove,
    deleting: deletion.isPending,
  };
}

export default function useProductSpecTemplates(
  specs: ProductSpecRow[],
  setSpecs: Dispatch<SetStateAction<ProductSpecRow[]>>,
) {
  const catalog = useProductSpecTemplateCatalog();

  const apply = (id: string) => {
    const template = catalog.templates.find((item) => String(item.id) === id);
    if (!template) return;

    const keys: string[] = [];
    const labels = new Map<string, string>();
    for (const field of template.fields) {
      const key = normalizeKey(field);
      if (!key || labels.has(key)) continue;
      labels.set(key, field.trim() || key);
      keys.push(key);
    }
    const fieldSet = new Set(keys);

    setSpecs((previous) => {
      const values = new Map<string, string>();
      for (const row of previous) {
        const key = normalizeKey(row.key);
        if (!key) continue;
        const current = values.get(key);
        if (current === undefined || (!current.trim() && row.value.trim())) {
          values.set(key, row.value);
        }
      }

      const fromTemplate = keys.map((key) => ({
        key: labels.get(key) ?? key,
        value: values.get(key) ?? "",
      }));

      const extras = previous.filter((row) => {
        const key = normalizeKey(row.key);
        if (fieldSet.has(key)) return false;
        if (!key && !row.value.trim()) return false;
        if (!row.value.trim() && (key === "material" || key === "origin")) {
          return false;
        }
        return true;
      });

      return [...fromTemplate, ...extras];
    });
  };

  const save = async (name: string) => {
    const fields: string[] = [];
    const seen = new Set<string>();
    for (const row of specs) {
      const key = normalizeKey(row.key);
      const label = row.key.trim();
      if (!key || !label || seen.has(key)) continue;
      seen.add(key);
      fields.push(label);
    }
    await catalog.create(name, fields);
  };

  const hasKey = specs.some((row) => row.key.trim() !== "");
  const canSave = catalog.canCreate && hasKey;

  return {
    tenantId: catalog.tenantId,
    visible: catalog.visible,
    available: catalog.available,
    error: catalog.error,
    loading: catalog.loading,
    templates: catalog.templates,
    apply,
    canSave,
    save,
    saving: catalog.creating,
    canDelete: catalog.canDelete,
    remove: catalog.remove,
    deleting: catalog.deleting,
    canEdit: catalog.canEdit,
    edit: catalog.edit,
    editing: catalog.editing,
  };
}
