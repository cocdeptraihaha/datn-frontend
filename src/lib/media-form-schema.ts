import { z } from "zod";

/**
 * Client-side contract for renaming media (the `alt_text` field). Mirrors the
 * Laravel `UpdateMediaRequest`: `alt_text` is optional/nullable, string, max
 * 255. Uploads keep their own flow; this only covers the rename dialog.
 */

export const MEDIA_ALT_TEXT_MAX = 255;

export const mediaRenameSchema = z.object({
  altText: z.string().max(
    MEDIA_ALT_TEXT_MAX,
    `Tên ảnh tối đa ${MEDIA_ALT_TEXT_MAX} ký tự.`,
  ),
});

export type MediaRenameFormValues = z.infer<typeof mediaRenameSchema>;

export const buildMediaRenamePayload = (values: MediaRenameFormValues) => ({
  alt_text: values.altText.trim(),
});
