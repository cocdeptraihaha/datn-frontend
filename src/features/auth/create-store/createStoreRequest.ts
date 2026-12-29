import api from "@/lib/api";
import { unwrapData, unwrapMeta } from "@/lib/apiEnvelope";
import { resolveStoreUrl } from "@/lib/store-url";
import type { CreateStoreFormValues } from "@/lib/auth-storefront-schema";
import type { StoreThemeKitId } from "@/page-builder/theme-kits";
import type { CreatedStore } from "./types";

export async function createStoreRequest(
  values: CreateStoreFormValues,
  themeKitId: StoreThemeKitId,
  purchaseAfterCreation = false,
): Promise<CreatedStore> {
  const response = await api.post("/auth/stores", {
    store_id: values.domain,
    domain: values.domain,
    store_name: values.store_name.trim(),
    ...(purchaseAfterCreation ? { purchase_after_creation: true } : {}),
  });
  const tenant = unwrapData<{ id?: string }>(response.data);
  const meta = unwrapMeta(response.data);
  const tenantId = typeof tenant?.id === "string" && tenant.id ? tenant.id : null;
  const serverStoreUrl = typeof meta.store_url === "string" ? meta.store_url : undefined;
  const storeUrl = resolveStoreUrl(values.domain, serverStoreUrl);

  return {
    tenantId,
    storeName: values.store_name.trim(),
    slug: values.domain,
    storeUrl,
    themeKitId,
  };
}
