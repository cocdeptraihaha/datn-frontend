"use client";

import { useState } from "react";
import { Package } from "lucide-react";
import { safeOrderImageUrl } from "@/lib/order-display";
import { cn } from "@/lib/utils";

export default function OrderProductThumbnail({ imageUrl, name, storefront = false, className }: {
  imageUrl: unknown;
  name: string;
  storefront?: boolean;
  className?: string;
}) {
  const url = safeOrderImageUrl(imageUrl);
  return <ThumbnailImage key={url ?? "missing"} url={url} name={name} storefront={storefront} className={className} />;
}

function ThumbnailImage({ url, name, storefront, className }: {
  url: string | null;
  name: string;
  storefront: boolean;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <div className={cn("flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border", storefront ? "border-tenant-foreground/10 bg-tenant-background text-tenant-foreground/50" : "border-[var(--app-border)] bg-[var(--app-muted)] text-[var(--app-muted-foreground)]", className)}>
      {url && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={name} title={name} loading="lazy" decoding="async" referrerPolicy="no-referrer"
          onError={() => setFailed(true)} className="h-full w-full object-cover" />
      ) : (
        <span role="img" aria-label={`Chưa có ảnh: ${name}`} title="Chưa có ảnh sản phẩm">
          <Package className="h-6 w-6" aria-hidden="true" />
        </span>
      )}
    </div>
  );
}
