export interface Location {
  id: number;
  name: string;
  code: string;
  address?: string | null;
  is_active?: boolean;
  created_at?: string;
}
