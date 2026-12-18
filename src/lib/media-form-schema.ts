import { z } from "zod";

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
