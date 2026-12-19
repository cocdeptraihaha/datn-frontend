import type { ReactNode } from "react";
import type { UseFormReturn } from "react-hook-form";
import { Package } from "lucide-react";
import type { ProductFormValues } from "@/lib/product-form-schema";
import ProductCoreFields from "./ProductCoreFields";
import ProductFormSection from "./ProductFormSection";
import type { ProductCategory } from "./types";

export default function ProductGeneralInfoSection({
  form,
  categories,
  imagesField,
  footer,
}: {
  form: UseFormReturn<ProductFormValues>;
  categories: ProductCategory[];
  imagesField: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <ProductFormSection
      icon={
        <Package className="h-5 w-5 text-[var(--app-accent-foreground)]" />
      }
      title="Thông tin chung"
    >
      {imagesField}
      <ProductCoreFields form={form} categories={categories} footer={footer} />
    </ProductFormSection>
  );
}
