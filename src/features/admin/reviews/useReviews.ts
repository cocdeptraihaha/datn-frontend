"use client";

import { useState } from "react";
import { toast } from "sonner";
import api from "@/lib/api";
import { useAdminListQuery } from "@/features/admin/queries";
import { unwrapEntity } from "@/lib/apiEnvelope";
import {
  updateAdminRow,
  useAdminListMutation,
  useOptimisticAdminRows,
} from "@/lib/admin-list-mutations";
import { matchesReviewStatus, type Review } from "./types";

export default function useReviews() {
  const [statusFilter, setStatusFilter] = useState("");

  const params = statusFilter ? { status: statusFilter } : {};
  const reviewsQuery = useAdminListQuery("reviews", params);
  const mutateReview = useAdminListMutation<Review>("reviews", true);
  const { rows: reviews, isPending } = useOptimisticAdminRows<Review>(
    "reviews",
    reviewsQuery.data,
    params,
  );
  const loading = reviewsQuery.isLoading;

  const updateStatus = async (id: number, newStatus: Review["status"]) => {
    const preview = updateAdminRow(
      id,
      (row: Review) => ({ ...row, status: newStatus }),
      matchesReviewStatus,
    );
    try {
      await mutateReview(
        id,
        preview,
        () => api.put(`/admin/reviews/${id}/status`, { status: newStatus }),
        (response) => {
          const saved = unwrapEntity<Partial<Review>>(response.data);
          return saved
            ? updateAdminRow(
                id,
                (row: Review) => ({ ...row, ...saved }),
                matchesReviewStatus,
              )
            : undefined;
        },
      );
    } catch {
      toast.error("Lỗi khi cập nhật trạng thái");
    }
  };

  return {
    reviews,
    loading,
    isPending,
    statusFilter,
    setStatusFilter,
    updateStatus,
  };
}
