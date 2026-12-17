import { isAxiosError } from 'axios';
import api from '@/lib/api';
import { compressImageForUpload } from '@/lib/image-compression';
import { unwrapEntity } from '@/lib/apiEnvelope';

export type VariantImageDraft = {
  sku: string;
  variantId?: number;
  file?: File;
  previousImageIds?: number[];
};

type SavedVariant = { id: number; sku: string };

const isValidId = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0;

export async function persistVariantImages(options: {
  productId: number;
  savedVariants?: SavedVariant[];
  drafts: VariantImageDraft[];
  altText: string;
  tenantId: string;
}): Promise<string[]> {
  const { productId, savedVariants = [], drafts, altText, tenantId } = options;
  const failed: string[] = [];
  const fail = (sku: string) => {
    const label = sku.trim() || 'SKU không xác định';
    if (!failed.includes(label)) failed.push(label);
  };

  if (!isValidId(productId) || !tenantId.trim()) {
    drafts.forEach((draft) => fail(draft.sku));
    return failed;
  }

  const headers = { 'X-Tenant-Id': tenantId };
  const byId = new Map<number, SavedVariant>();
  const bySku = new Map<string, SavedVariant>();
  for (const variant of savedVariants) {
    if (!isValidId(variant.id)) continue;
    byId.set(variant.id, variant);
    const key = variant.sku.trim();
    if (key && !bySku.has(key)) bySku.set(key, variant);
  }

  const resolveVariantId = (draft: VariantImageDraft): number | undefined => {
    if (draft.variantId !== undefined) return byId.get(draft.variantId)?.id;
    const key = draft.sku.trim();
    return key ? bySku.get(key)?.id : undefined;
  };

  const removeOld = async (ids: number[] | undefined, sku: string) => {
    for (const imageId of ids ?? []) {
      if (!isValidId(imageId)) continue;
      try {
        await api.delete(`/admin/products/${productId}/images/${imageId}`, { headers });
      } catch (error) {
        if (isAxiosError(error) && error.response?.status === 404) continue;
        fail(sku);
      }
    }
  };

  for (const draft of drafts) {
    if (!draft.file) {
      await removeOld(draft.previousImageIds, draft.sku);
      continue;
    }
    const variantId = resolveVariantId(draft);
    if (variantId === undefined) {
      fail(draft.sku);
      continue;
    }
    try {
      const upload = await compressImageForUpload(draft.file);
      const form = new FormData();
      form.append('file', upload);
      form.append('alt_text', altText);
      const uploaded = await api.post('/admin/media', form, {
        headers: { ...headers, 'Content-Type': 'multipart/form-data' },
      });
      const mediaId = unwrapEntity<{ id?: number }>(uploaded.data)?.id;
      if (!isValidId(mediaId)) throw new Error('invalid media id');
      await api.post(
        `/admin/products/${productId}/images`,
        { media_id: mediaId, variant_id: variantId, is_thumbnail: false },
        { headers },
      );
    } catch {
      fail(draft.sku);
      continue;
    }
    await removeOld(draft.previousImageIds, draft.sku);
  }

  return failed;
}
