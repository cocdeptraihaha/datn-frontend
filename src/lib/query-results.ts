export type AdminPageInfo = {
  page: number;
  lastPage: number;
  perPage: number;
  total: number;
};

export const adminPageInfo = (data: unknown): AdminPageInfo | null => {
  const payload = data as
    | {
        current_page?: number;
        last_page?: number;
        per_page?: number;
        total?: number;
        meta?: {
          current_page?: number;
          last_page?: number;
          per_page?: number;
          total?: number;
        };
      }
    | null
    | undefined;
  const source = payload?.meta ?? payload;
  if (!source || typeof source.current_page !== "number" || typeof source.last_page !== "number") {
    return null;
  }
  return {
    page: source.current_page,
    lastPage: source.last_page,
    perPage: source.per_page ?? 0,
    total: source.total ?? 0,
  };
};

export const adminRows = <T,>(data: unknown): T[] => {
  const rows = (data as { data?: unknown } | undefined)?.data ?? data;
  return Array.isArray(rows) ? (rows as T[]) : [];
};
