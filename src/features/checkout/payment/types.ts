export type PaymentStatus = "pending" | "paid" | "cancelled" | "expired";

export type SimulationState =
  | "requested"
  | "accepted"
  | "uncertain"
  | "rejected";

export type SepayBankHubStatus = {
  order_number: string;
  status: PaymentStatus;
  qr_url: string | null;
  amount_vnd: number;
  bank_name: string;
  account_number: string;
  account_holder: string;
  transfer_code: string;
  can_simulate: boolean;
  simulation_state?: SimulationState | null;
  expires_at?: string | null;
};

export type CopyState = "idle" | "copied" | "error";
