"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import {
  UploadCloud,
  Image as ImageIcon,
  Loader2,
  Copy,
  Check,
  Film,
  File,
  Pencil,
  Trash2,
} from "lucide-react";
import api from "@/lib/api";
import { toast } from "sonner";
import Image from "next/image";

interface MediaItem {
  id: number;
  url: string;
  mime_type: string;
  size_bytes: number;
  alt_text?: string;
  created_at: string;
}

export default function AdminMediaPage() {
  const [mediaList, setMediaList] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchMedia = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/admin/media");
      const data = res.data.data || res.data;
      setMediaList(Array.isArray(data) ? data : []);
    } catch {
      toast.error("Không thể tải thư viện Media");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const load = async () => {
      await fetchMedia();
    };
    load();
  }, [fetchMedia]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    const file = files[0];
    const formData = new FormData();
    formData.append("file", file);
    formData.append("alt_text", file.name);

    try {
      await api.post("/admin/media", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });
      toast.success("Tải lên tệp tin thành công!");
      fetchMedia();
    } catch (err: unknown) {
      toast.error((err as { response?: { data?: { message?: string } } }).response?.data?.message || "Lỗi tải lên tệp");
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleRename = async (media: MediaItem) => {
    const altText = window.prompt("Tên ảnh", media.alt_text ?? "");
    if (altText === null) return;

    try {
      await api.put(`/admin/media/${media.id}`, { alt_text: altText });
      toast.success("Đã cập nhật tên ảnh");
      fetchMedia();
    } catch {
      toast.error("Không cập nhật được media");
    }
  };

  const handleDelete = async (media: MediaItem) => {
    if (!window.confirm("Xóa ảnh này? Không thể hoàn tác.")) return;

    try {
      await api.delete(`/admin/media/${media.id}`);
      toast.success("Đã xóa media");
      fetchMedia();
    } catch (err: unknown) {
      const message = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      toast.error(message || "Không xóa được media");
    }
  };

  const copyUrl = (url: string, id: number) => {
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    toast.success("Đã sao chép liên kết ảnh");
    setTimeout(() => setCopiedId(null), 2000);
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Thư viện Media</h1>
          <p className="text-sm text-slate-500 mt-1">
            Quản lý toàn bộ hình ảnh sản phẩm, banner và tệp đính kèm của cửa hàng.
          </p>
        </div>
        <div>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileUpload}
            accept="image/jpeg,image/png,image/webp,image/svg+xml,video/mp4"
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg shadow-sm transition-colors disabled:opacity-50"
          >
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <UploadCloud className="h-4 w-4" />
            )}
            Tải lên tệp mới
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-8 w-8 text-indigo-600 animate-spin" />
          </div>
        ) : mediaList.length === 0 ? (
          <div className="text-center py-16 px-4">
            <ImageIcon className="h-12 w-12 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-600 font-medium">Thư viện media trống</p>
            <p className="text-xs text-slate-400 mt-1">
              Bấm &quot;Tải lên tệp mới&quot; để thêm ảnh đầu tiên vào kho lưu trữ.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {mediaList.map((media) => (
              <div
                key={media.id}
                className="group relative rounded-lg border border-slate-200 bg-slate-50 overflow-hidden flex flex-col justify-between hover:shadow-md transition-shadow"
              >
                <div className="aspect-square w-full overflow-hidden bg-slate-100 flex items-center justify-center relative">
                  {media.mime_type?.startsWith("image") ? (
                    <Image
                      src={media.url}
                      alt={media.alt_text || "Media"}
                      fill
                      sizes="(max-width: 768px) 50vw, (max-width: 1200px) 33vw, 16vw"
                      className="object-cover group-hover:scale-105 transition-transform"
                    />
                  ) : media.mime_type?.startsWith("video") ? (
                    <Film className="h-8 w-8 text-slate-400" />
                  ) : (
                    <File className="h-8 w-8 text-slate-400" />
                  )}

                  <div className="absolute top-2 left-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => handleRename(media)}
                      className="p-1.5 rounded-md bg-white/90 text-slate-700 hover:text-indigo-600 shadow-sm"
                      title="Đổi tên ảnh"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(media)}
                      className="p-1.5 rounded-md bg-white/90 text-slate-700 hover:text-rose-600 shadow-sm"
                      title="Xóa ảnh"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Copy link overlay button */}
                  <button
                    onClick={() => copyUrl(media.url, media.id)}
                    className="absolute top-2 right-2 p-1.5 rounded-md bg-white/90 text-slate-700 hover:text-indigo-600 shadow-sm opacity-0 group-hover:opacity-100 transition-opacity"
                    title="Sao chép URL"
                  >
                    {copiedId === media.id ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>

                <div className="p-2 text-[11px] bg-white border-t border-slate-100">
                  <div className="font-medium text-slate-800 truncate" title={media.alt_text}>
                    {media.alt_text || "Không có tên"}
                  </div>
                  <div className="text-slate-400 mt-0.5">
                    {formatFileSize(media.size_bytes)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
