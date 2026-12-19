import type { ListParams } from "@/lib/query-keys";

export interface Review {
  id: number;
  product: { id: number; name: string };
  customer: { id: number; name: string };
  rating: number;
  comment: string;
  status: "pending" | "approved" | "rejected";
  created_at: string;
  images?: Array<{ id: number; media?: { url?: string } | null }>;
}

export const matchesReviewStatus = (review: Review, params: ListParams) =>
  !params.status || review.status === params.status;
