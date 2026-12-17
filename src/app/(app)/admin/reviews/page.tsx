"use client";

import { useState } from "react";
import { Star } from "lucide-react";
import api from "@/lib/api";
import { useAdminListQuery, type ListParams } from "@/lib/queries";
import { unwrapEntity } from "@/lib/apiEnvelope";
import { updateAdminRow, useAdminListMutation, useOptimisticAdminRows } from "@/lib/admin-list-mutations";
import { toast } from "sonner";

interface Review {
  id: number;
  product: { id: number; name: string };
  customer: { id: number; name: string };
  rating: number;
  comment: string;
  status: "pending" | "approved" | "rejected";
  created_at: string;
  images?: Array<{ id: number; media?: { url?: string } | null }>;
}

const matchesStatus = (review: Review, { status }: ListParams) => !status || review.status === status;

export default function AdminReviewsPage() {
  const [statusFilter, setStatusFilter] = useState("");

  const params = statusFilter ? { status: statusFilter } : {};
  const reviewsQuery = useAdminListQuery("reviews", params);
  const mutateReview = useAdminListMutation<Review>("reviews", true);
  const { rows: reviews, isPending } = useOptimisticAdminRows<Review>("reviews", reviewsQuery.data, params);
  const loading = reviewsQuery.isLoading;

  const updateStatus = async (id: number, newStatus: Review["status"]) => {
    const preview = updateAdminRow(id, (row: Review) => ({ ...row, status: newStatus }), matchesStatus);
    try {
      // Only approved reviews are public, so refresh storefront review lists too.
      await mutateReview(id, preview, () => api.put(`/admin/reviews/${id}/status`, { status: newStatus }), (response) => {
        const saved = unwrapEntity<Partial<Review>>(response.data);
        return saved ? updateAdminRow(id, (row: Review) => ({ ...row, ...saved }), matchesStatus) : undefined;
      });
    } catch {
      toast.error("Lỗi khi cập nhật trạng thái");
    }
  };

  if (loading && reviews.length === 0) {
    return <div className="p-8 text-center">Đang tải đánh giá...</div>;
  }

  return (
    <div className="space-y-5">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-[26px] font-semibold tracking-tight text-[var(--app-card-foreground)]">Quản lý Đánh giá</h1>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="border border-[var(--app-border)] rounded-lg px-4 py-2 text-sm"
        >
          <option value="">Tất cả trạng thái</option>
          <option value="pending">Chờ duyệt</option>
          <option value="approved">Đã duyệt</option>
          <option value="rejected">Từ chối</option>
        </select>
      </div>

      <div className="admin-card overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-[var(--app-muted)] border-b border-[var(--app-border)] text-[var(--app-muted-foreground)]">
            <tr>
              <th className="px-4 py-3 font-semibold">Sản phẩm</th>
              <th className="px-4 py-3 font-semibold">Khách hàng</th>
              <th className="px-4 py-3 font-semibold">Đánh giá</th>
              <th className="px-4 py-3 font-semibold">Trạng thái</th>
              <th className="px-4 py-3 font-semibold">Ngày tạo</th>
              <th className="px-4 py-3 font-semibold text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--app-border)]">
            {reviews.map((review) => (
              <tr key={review.id} aria-busy={isPending(review.id)} className="hover:bg-[var(--app-muted)]">
                <td className="px-4 py-3 font-medium">{review.product.name}</td>
                <td className="px-4 py-3">{review.customer?.name}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1 text-[var(--app-warning)] mb-1">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className={`w-4 h-4 ${i < review.rating ? "fill-current" : "text-[var(--app-muted-foreground)]"}`} />
                    ))}
                  </div>
                  <p className="text-[var(--app-muted-foreground)] line-clamp-2">{review.comment}</p>
                  {review.images && review.images.length > 0 ? (
                    <div className="mt-2 flex gap-1">
                      {review.images.map((image) =>
                        image.media?.url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            key={image.id}
                            src={image.media.url}
                            alt="Ảnh đánh giá"
                            className="h-12 w-12 rounded-md border border-[var(--app-border)] object-cover"
                          />
                        ) : null,
                      )}
                    </div>
                  ) : null}
                </td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-1 text-xs font-semibold rounded-full ${
                    review.status === "approved" ? "bg-[var(--app-success-bg)] text-[var(--app-success)]" :
                    review.status === "rejected" ? "bg-[var(--app-danger-bg)] text-[var(--app-danger)]" :
                    "bg-[var(--app-warning-bg)] text-[var(--app-warning)]"
                  }`}>
                    {review.status === "approved" ? "Đã duyệt" : review.status === "rejected" ? "Từ chối" : "Chờ duyệt"}
                  </span>
                </td>
                <td className="px-4 py-3 text-[var(--app-muted-foreground)]">
                  {new Date(review.created_at).toLocaleDateString("vi-VN")}
                </td>
                <td className="px-4 py-3 text-right">
                  {review.status === "pending" && (
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={() => updateStatus(review.id, "approved")}
                      disabled={isPending(review.id)}
                        className="text-xs font-semibold px-3 py-1 bg-[var(--app-success-bg)] text-[var(--app-success)] hover:brightness-95 rounded-lg"
                      >
                        Duyệt
                      </button>
                      <button
                        onClick={() => updateStatus(review.id, "rejected")}
                      disabled={isPending(review.id)}
                        className="text-xs font-semibold px-3 py-1 bg-[var(--app-danger-bg)] text-[var(--app-danger)] hover:brightness-95 rounded-lg"
                      >
                        Từ chối
                      </button>
                    </div>
                  )}
                  {review.status !== "pending" && (
                    <button
                      onClick={() => updateStatus(review.id, "pending")}
                      disabled={isPending(review.id)}
                      className="text-xs font-semibold px-3 py-1 bg-[var(--app-muted)] text-[var(--app-muted-foreground)] hover:bg-[var(--app-border)] rounded-lg"
                    >
                      Bỏ duyệt
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {reviews.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-[var(--app-muted-foreground)]">
                  Không có đánh giá nào.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
