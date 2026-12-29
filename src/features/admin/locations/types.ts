export interface Location {
  id: number;
  name: string;
  code: string;
  address?: string | null;
  province_id?: number | null;
  district_id?: number | null;
  is_default?: boolean;
  is_active?: boolean;
  created_at?: string;
}
