export type CodSettlementItem = {
  id?: number;
  order_id?: number;
  order_number?: string | null;
  expected_dong?: number;
  matched_dong?: number;
  difference_dong?: number;
  status?: string;
};

export type CodSettlement = {
  id: number;
  status: string;
  reference?: string | null;
  note?: string | null;
  expected_dong: number;
  received_dong: number;
  difference_dong: number;
  created_at?: string | null;
  items?: CodSettlementItem[];
};

export type EligibleCodOrder = {
  id: number;
  order_number: string;
  customer_name?: string;
  expected_dong: number;
};

export type FormErrors = {
  order_ids?: string;
  received_amount?: string;
  reference?: string;
  note?: string;
  form?: string;
};
