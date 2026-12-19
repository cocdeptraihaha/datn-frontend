export interface MediaItem {
  id: number;
  url: string;
  mime_type: string;
  size_bytes: number;
  alt_text?: string;
  created_at: string;
}

export const formatFileSize = (bytes: number) => {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
};
