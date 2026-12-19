"use client";

import ReviewsTable from "@/features/admin/reviews/ReviewsTable";
import useReviews from "@/features/admin/reviews/useReviews";

export default function AdminReviewsPage() {
  const {
    reviews,
    loading,
    isPending,
    statusFilter,
    setStatusFilter,
    updateStatus,
  } = useReviews();

  if (loading && reviews.length === 0) {
    return <div className="p-8 text-center">Đang tải đánh giá...</div>;
  }

  return (
    <div className="space-y-5">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-[26px] font-semibold tracking-tight text-[var(--app-card-foreground)]">
          Quản lý Đánh giá
        </h1>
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

      <ReviewsTable
        reviews={reviews}
        isPending={isPending}
        onUpdateStatus={updateStatus}
      />
    </div>
  );
}
