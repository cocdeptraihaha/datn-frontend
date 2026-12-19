"use client";

import { Star } from "lucide-react";
import type { Review } from "./types";

export default function ReviewsTable({
  reviews,
  isPending,
  onUpdateStatus,
}: {
  reviews: Review[];
  isPending: (id: number) => boolean;
  onUpdateStatus: (id: number, status: Review["status"]) => void;
}) {
  return (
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
            <tr
              key={review.id}
              aria-busy={isPending(review.id)}
              className="hover:bg-[var(--app-muted)]"
            >
              <td className="px-4 py-3 font-medium">{review.product.name}</td>
              <td className="px-4 py-3">{review.customer?.name}</td>
              <td className="px-4 py-3">
                <div className="flex items-center gap-1 text-[var(--app-warning)] mb-1">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`w-4 h-4 ${i < review.rating ? "fill-current" : "text-[var(--app-muted-foreground)]"}`}
                    />
                  ))}
                </div>
                <p className="text-[var(--app-muted-foreground)] line-clamp-2">
                  {review.comment}
                </p>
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
                <span
                  className={`px-2 py-1 text-xs font-semibold rounded-full ${
                    review.status === "approved"
                      ? "bg-[var(--app-success-bg)] text-[var(--app-success)]"
                      : review.status === "rejected"
                        ? "bg-[var(--app-danger-bg)] text-[var(--app-danger)]"
                        : "bg-[var(--app-warning-bg)] text-[var(--app-warning)]"
                  }`}
                >
                  {review.status === "approved"
                    ? "Đã duyệt"
                    : review.status === "rejected"
                      ? "Từ chối"
                      : "Chờ duyệt"}
                </span>
              </td>
              <td className="px-4 py-3 text-[var(--app-muted-foreground)]">
                {new Date(review.created_at).toLocaleDateString("vi-VN")}
              </td>
              <td className="px-4 py-3 text-right">
                {review.status === "pending" && (
                  <div className="flex justify-end gap-2">
                    <button
                      onClick={() => onUpdateStatus(review.id, "approved")}
                      disabled={isPending(review.id)}
                      className="text-xs font-semibold px-3 py-1 bg-[var(--app-success-bg)] text-[var(--app-success)] hover:brightness-95 rounded-lg"
                    >
                      Duyệt
                    </button>
                    <button
                      onClick={() => onUpdateStatus(review.id, "rejected")}
                      disabled={isPending(review.id)}
                      className="text-xs font-semibold px-3 py-1 bg-[var(--app-danger-bg)] text-[var(--app-danger)] hover:brightness-95 rounded-lg"
                    >
                      Từ chối
                    </button>
                  </div>
                )}
                {review.status !== "pending" && (
                  <button
                    onClick={() => onUpdateStatus(review.id, "pending")}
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
              <td
                colSpan={6}
                className="px-4 py-8 text-center text-[var(--app-muted-foreground)]"
              >
                Không có đánh giá nào.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
