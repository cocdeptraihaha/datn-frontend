"use client";

import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { StarRating } from "@/components/ui/star-rating";
import { Textarea } from "@/components/ui/textarea";
import { queryKeys } from "@/lib/query-keys";
import { useProductReviewsQuery } from "@/features/catalog/queries";
import customerApi, { getCustomerToken } from "@/lib/customerApi";
import { unwrapList, unwrapMeta } from "@/lib/apiEnvelope";
import {
  PRODUCT_REVIEW_FIELD_MAP,
  mapLaravelErrors,
  productReviewSchema,
  readApiError,
  type ProductReviewFormValues,
} from "@/lib/auth-storefront-schema";
import { useOptionalCustomerLogin } from "./CustomerLoginProvider";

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

export function ProductReviews({
  productId,
  limit = 50,
  showSummary = true,
  showForm = true,
  enabled = true,
}: {
  productId: string | number;
  limit?: number;
  showSummary?: boolean;
  showForm?: boolean;
  enabled?: boolean;
}) {
  const { openLogin } = useOptionalCustomerLogin();
  const queryClient = useQueryClient();
  const reviewsQuery = useProductReviewsQuery(productId, enabled);
  const allReviews: Review[] = unwrapList<Review>(reviewsQuery.data);
  const reviews = Number.isFinite(Number(limit))
    ? allReviews.slice(0, Math.max(0, Number(limit)))
    : allReviews;
  const averageRating: number = (unwrapMeta(reviewsQuery.data).average_rating as number) ?? 0;
  const totalReviews: number = (unwrapMeta(reviewsQuery.data).total_reviews as number) ?? 0;
  const loading = enabled && reviewsQuery.isPending;

  const [submitting, setSubmitting] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [loginRequired, setLoginRequired] = useState(false);

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    getValues,
    formState: { errors },
  } = useForm<ProductReviewFormValues>({
    resolver: zodResolver(productReviewSchema),
    defaultValues: { rating: 5, comment: "" },
    mode: "onTouched",
  });

  const onSubmit = handleSubmit(async (values) => {
    setLoginRequired(false);

    if (!getCustomerToken()) {
      setLoginRequired(true);
      openLogin();
      return;
    }

    setSubmitting(true);

    try {
      await customerApi.post(`/customer/products/${productId}/reviews`, {
        rating: values.rating,
        comment: values.comment.trim(),
      });
      alert("Đánh giá của bạn đã được gửi và đang chờ duyệt.");
      reset({ rating: 5, comment: "" });
      setFormOpen(false);
      void queryClient.invalidateQueries({ queryKey: queryKeys.reviews(productId) });
    } catch (err: unknown) {
      const info = readApiError(err);
      const mapped = mapLaravelErrors(info.errors, PRODUCT_REVIEW_FIELD_MAP);
      mapped.fields.forEach((field) => {
        setError(field.path as keyof ProductReviewFormValues, {
          type: "server",
          message: field.message,
        });
      });
      const message =
        info.message || mapped.unmapped[0] || "Lỗi khi gửi đánh giá. Vui lòng đăng nhập.";
      setError("root", { type: "server", message });
    } finally {
      setSubmitting(false);
    }
  });

  if (loading) return <div className="animate-pulse h-20 bg-tenant-background rounded-xl w-full"></div>;

  const rootError = errors.root?.message;
  const canRetryLogin = loginRequired || rootError;
  const ratingError = errors.rating?.message;

  return (
    <div className="space-y-6 max-sm:min-w-0 max-sm:space-y-4">
      <div className="flex items-center justify-between max-sm:flex-col max-sm:items-stretch max-sm:gap-3">
        <div className="max-sm:min-w-0">
          <h3 className="text-xl font-bold text-tenant-foreground max-sm:break-words">Đánh giá sản phẩm</h3>
          {showSummary ? (
            <div className="flex items-center gap-2 mt-1 max-sm:flex-wrap max-sm:gap-x-2 max-sm:gap-y-1">
              <StarRating value={averageRating} readonly />
              <span className="text-sm font-semibold text-tenant-foreground max-sm:text-base">{averageRating} / 5</span>
              <span className="text-xs sf-muted max-sm:text-sm">({totalReviews} đánh giá)</span>
            </div>
          ) : null}
        </div>
        {showForm ? (
          <button
            onClick={() => setFormOpen(!formOpen)}
            className="px-4 py-2 bg-tenant-accent text-tenant-accent-foreground text-sm font-semibold rounded-lg hover:opacity-90 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-accent focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-surface max-sm:inline-flex max-sm:min-h-12 max-sm:w-full max-sm:items-center max-sm:justify-center max-sm:px-4 max-sm:text-base"
          >
            Viết đánh giá
          </button>
        ) : null}
      </div>

      {showForm && formOpen && (
        <form
          onSubmit={onSubmit}
          noValidate
          className="bg-tenant-background p-4 rounded-xl space-y-4 border border-tenant-foreground/10 max-sm:min-w-0"
        >
          <div className="max-sm:min-w-0 max-sm:[&>div]:flex-wrap max-sm:[&_button]:inline-flex max-sm:[&_button]:min-h-11 max-sm:[&_button]:min-w-11 max-sm:[&_button]:items-center max-sm:[&_button]:justify-center max-sm:[&_svg]:h-6 max-sm:[&_svg]:w-6">
            <label className="block text-sm font-semibold text-tenant-foreground mb-1">Chất lượng sản phẩm</label>
            <Controller
              control={control}
              name="rating"
              render={({ field }) => (
                <StarRating value={field.value} onChange={field.onChange} />
              )}
            />
            {ratingError ? (
              <p role="alert" className="mt-1 text-xs text-rose-600 max-sm:text-sm">
                {ratingError}
              </p>
            ) : null}
          </div>
          <div className="max-sm:min-w-0">
            <label htmlFor="review-comment" className="block text-sm font-semibold text-tenant-foreground mb-1">
              Cảm nhận của bạn
            </label>
            <Textarea
              id="review-comment"
              placeholder="Chia sẻ nhận xét về sản phẩm..."
              className="resize-none border-tenant-foreground/10 bg-tenant-surface text-tenant-foreground placeholder:text-tenant-foreground/50 focus-visible:ring-tenant-primary focus-visible:ring-offset-tenant-surface max-sm:min-h-24 max-sm:text-base max-sm:leading-relaxed"
              rows={3}
              required
              aria-invalid={errors.comment ? true : undefined}
              aria-describedby={errors.comment ? "review-comment-error" : undefined}
              {...register("comment")}
            />
            {errors.comment ? (
              <p id="review-comment-error" role="alert" className="mt-1 text-xs text-rose-600 max-sm:text-sm">
                {errors.comment.message}
              </p>
            ) : null}
          </div>
          {canRetryLogin && (
            <div className="text-xs text-red-500 font-medium max-sm:break-words max-sm:text-sm max-sm:leading-relaxed" role="alert">
              {rootError ?? "Vui lòng đăng nhập để gửi đánh giá."}{" "}
              <button
                type="button"
                onClick={openLogin}
                className="cursor-pointer underline max-sm:inline-flex max-sm:min-h-11 max-sm:min-w-11 max-sm:items-center max-sm:px-1"
              >
                Đăng nhập
              </button>
            </div>
          )}
          <div className="flex justify-end gap-2 max-sm:gap-2.5">
            <button
              type="button"
              onClick={() => {
                setLoginRequired(false);
                reset({ rating: getValues("rating"), comment: getValues("comment") });
                setFormOpen(false);
              }}
              className="px-4 py-2 text-sm font-medium sf-muted hover:text-tenant-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary max-sm:inline-flex max-sm:min-h-12 max-sm:flex-1 max-sm:items-center max-sm:justify-center max-sm:px-4 max-sm:text-sm"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 bg-tenant-primary text-tenant-primary-foreground text-sm font-semibold rounded-lg hover:bg-tenant-primary/90 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-surface max-sm:inline-flex max-sm:min-h-12 max-sm:flex-1 max-sm:items-center max-sm:justify-center max-sm:px-4 max-sm:text-base"
            >
              {submitting ? "Đang gửi..." : "Gửi đánh giá"}
            </button>
          </div>
        </form>
      )}

      <div className="space-y-4 max-sm:space-y-3">
        {reviews.length === 0 ? (
          <p className="text-sm sf-muted italic max-sm:break-words max-sm:text-base">Chưa có đánh giá nào cho sản phẩm này.</p>
        ) : (
          reviews.map((rev) => (
            <div key={rev.id} className="border-b border-tenant-foreground/10 pb-4 max-sm:min-w-0 max-sm:break-words">
              <div className="flex items-center gap-2 mb-1 max-sm:flex-wrap max-sm:gap-x-2 max-sm:gap-y-1">
                <StarRating value={rev.rating} readonly />
                <span className="text-sm font-semibold text-tenant-foreground max-sm:min-w-0 max-sm:break-words">
                  {rev.customer?.name}
                </span>
                <span className="text-xs sf-muted max-sm:text-sm">
                  {new Date(rev.created_at).toLocaleDateString("vi-VN")}
                </span>
              </div>
              <p className="text-sm text-tenant-foreground/80 max-sm:break-words max-sm:text-base max-sm:leading-relaxed">{rev.comment}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
