import type {
  ReconciliationDetail,
  ReconciliationStatus,
} from "@/components/admin/PaymentReconciliationDetail";

export type ReconciliationRow = ReconciliationDetail & {
  status: string;
  created_at: string;
};

export type { ReconciliationStatus };
