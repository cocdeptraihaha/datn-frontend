"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { StarRating } from "@/components/ui/star-rating";
import { Textarea } from "@/components/ui/textarea";
import { queryKeys, useProductReviewsQuery } from "@/lib/queries";
import customerApi, { getCustomerToken } from "@/lib/customerApi";
import { unwrapList, unwrapMeta } from "@/lib/apiEnvelope";
import { useCustomerLogin } from "./CustomerLoginProvider";

interface Review {
  id: number;
  rating: number;
  comment: string;
  created_at: string;
  customer?: {
    id: number;
    name: string;
  };
}

export function ProductReviews({ productId }: { productId: string | number }) {
  const { openLogin } = useCustomerLogin();
  const queryClient = useQueryClient();
  const reviewsQuery = useProductReviewsQuery(productId);
  const reviews: Review[] = unwrapList<Review>(reviewsQuery.data);
  const averageRating: number = (unwrapMeta(reviewsQuery.data).average_rating as number) ?? 0;
  const totalReviews: number = (unwrapMeta(reviewsQuery.data).total_reviews as number) ?? 0;
  const loading = reviewsQuery.isPending;

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rating < 1 || rating > 5) {
      setError("Vui lòng chọn số sao");
      return;
    }

    setSubmitting(true);
    setError("");

    if (!getCustomerToken()) {
      setError("Vui lòng đăng nhập để gửi đánh giá.");
      setSubmitting(false);
      openLogin();
      return;
    }

    try {
      await customerApi.post(`/customer/products/${productId}/reviews`, {
        rating,
        comment,
      });
      alert("Đánh giá của bạn đã được gửi và đang chờ duyệt.");
      setComment("");
      setRating(5);
      setShowForm(false);
      void queryClient.invalidateQueries({ queryKey: queryKeys.reviews(productId) });
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } }).response?.data
          ?.message || "Lỗi khi gửi đánh giá. Vui lòng đăng nhập.";
      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="animate-pulse h-20 bg-gray-100 rounded-xl w-full"></div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-xl font-bold text-gray-900">Đánh giá sản phẩm</h3>
          <div className="flex items-center gap-2 mt-1">
            <StarRating value={averageRating} readonly />
            <span className="text-sm font-semibold">{averageRating} / 5</span>
            <span className="text-xs text-gray-500">({totalReviews} đánh giá)</span>
          </div>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="px-4 py-2 bg-tenant-foreground text-tenant-surface text-sm font-semibold rounded-lg hover:opacity-90 transition"
        >
          Viết đánh giá
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-tenant-background p-4 rounded-xl space-y-4 border border-gray-100">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">Chất lượng sản phẩm</label>
            <StarRating value={rating} onChange={setRating} />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">Cảm nhận của bạn</label>
            <Textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Chia sẻ nhận xét về sản phẩm..."
              className="resize-none"
              rows={3}
              required
            />
          </div>
          {error && (
            <div className="text-xs text-red-500 font-medium">
              {error}{" "}
              <button
                type="button"
                onClick={openLogin}
                className="cursor-pointer underline"
              >
                Đăng nhập
              </button>
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 text-sm font-medium text-gray-500 hover:text-gray-700"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 bg-tenant-primary text-tenant-primary-foreground text-sm font-semibold rounded-lg hover:bg-tenant-primary/90 disabled:opacity-50"
            >
              {submitting ? "Đang gửi..." : "Gửi đánh giá"}
            </button>
          </div>
        </form>
      )}

      <div className="space-y-4">
        {reviews.length === 0 ? (
          <p className="text-sm text-gray-500 italic">Chưa có đánh giá nào cho sản phẩm này.</p>
        ) : (
          reviews.map((rev) => (
            <div key={rev.id} className="border-b border-gray-100 pb-4">
              <div className="flex items-center gap-2 mb-1">
                <StarRating value={rev.rating} readonly />
                <span className="text-sm font-semibold text-gray-900">
                  {rev.customer?.name}
                </span>
                <span className="text-xs text-gray-400">
                  {new Date(rev.created_at).toLocaleDateString("vi-VN")}
                </span>
              </div>
              <p className="text-sm text-gray-600">{rev.comment}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
