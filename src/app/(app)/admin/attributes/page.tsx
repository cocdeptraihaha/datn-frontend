"use client";

import { useProductSpecTemplateCatalog } from "@/components/admin/useProductSpecTemplates";
import SpecTemplateManager from "@/features/admin/product-spec-templates/SpecTemplateManager";

export default function ProductSpecTemplatesPage() {
  const catalog = useProductSpecTemplateCatalog();
  return (
    <SpecTemplateManager
      key={catalog.tenantId ?? "no-tenant"}
      catalog={catalog}
    />
  );
}
