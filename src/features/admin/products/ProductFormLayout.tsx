import type { FormEventHandler, ReactNode } from "react";
import ProductPageHeader from "./ProductPageHeader";

export default function ProductFormLayout({
  title,
  description,
  onSubmit,
  children,
}: {
  title: string;
  description: string;
  onSubmit: FormEventHandler<HTMLFormElement>;
  children: ReactNode;
}) {
  return (
    <div className="space-y-6 max-w-4xl">
      <ProductPageHeader title={title} description={description} />

      <form onSubmit={onSubmit} noValidate className="space-y-6">
        {children}
      </form>
    </div>
  );
}
