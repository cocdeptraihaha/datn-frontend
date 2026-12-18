"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, RefreshCw, Wallet } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, PageHeader, SectionCard } from "@/components/admin/AdminUI";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import { TablePagination } from "@/components/admin/TablePagination";
import api from "@/lib/api";
import { unwrapData, unwrapList, unwrapMessage, unwrapMeta } from "@/lib/apiEnvelope";
import { adminPageInfo, type AdminPageInfo } from "@/lib/queries";
import { formatDateTime, formatMoney, parseVndAmount } from "@/lib/format";
import {
  getApiErrorPayload,
  getApiErrorMessage,
  getFieldError,
} from "@/components/admin/paymentOperations";

type CodSettlementItem = {
  id?: number;
  order_id?: number;
  order_number?: string | null;
  expected_dong?: number;
  matched_dong?: number;
  difference_dong?: number;
  status?: string;
};

type CodSettlement = {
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

type EligibleCodOrder = {
  id: number;
  order_number: string;
  customer_name?: string;
  expected_dong: number;
};

type FormErrors = {
  order_ids?: string;
  received_amount?: string;
  reference?: string;
  note?: string;
  form?: string;
};

const inputClass =
  "min-h-10 w-full rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-3 py-2 text-sm text-[var(--app-card-foreground)] focus:border-[var(--app-focus)] focus:outline-none focus:ring-2 focus:ring-[var(--app-focus)] disabled:opacity-60";

const primaryButtonClass =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[var(--app-primary)] px-4 py-2 text-sm font-semibold text-[var(--app-primary-foreground)] shadow-sm transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-50";

const parseOrderIds = (raw: string) => {
  const tokens = raw
    .split(/[,\s]+/)
    .map((token) => token.trim())
    .filter(Boolean);
  const ids: number[] = [];
  const invalid: string[] = [];
  for (const token of tokens) {
    if (!/^[1-9]\d*$/.test(token)) {
      invalid.push(token);
      continue;
    }
    const value = Number(token);
    if (!Number.isSafeInteger(value)) {
      invalid.push(token);
      continue;
    }
    if (!ids.includes(value)) ids.push(value);
  }
  return { ids, invalid };
};

const differenceText = (difference: number) => {
  if (difference === 0) return "Khớp";
  const sign = difference > 0 ? "+" : "−";
  return `${sign}${formatMoney(Math.abs(difference))}`;
};

const settlementStatusTone = (status: string) =>
  status === "matched"
    ? "border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success)]"
    : "border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning)]";

const settlementStatusLabel = (status: string) =>
  status === "matched" ? "Khớp" : "Có chênh lệch";

export default function AdminCodSettlementsPage() {
  const { role, loading, tenantId } = useAdminAccess();

  const allowed = role === "owner" || role === "admin";

  if (loading) {
    return (
      <div className="space-y-5">
        <PageHeader title="Đối soát COD theo đợt" description="Đang tải quyền truy cập…" />
      </div>
    );
  }

  if (!allowed) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="Đối soát COD theo đợt"
          description="Chỉ chủ cửa hàng hoặc quản trị viên được đối soát COD theo đợt."
        />
      </div>
    );
  }

  if (!tenantId) {
    return (
      <div className="space-y-5">
        <PageHeader title="Đối soát COD theo đợt" description="Chưa chọn cửa hàng." />
      </div>
    );
  }

  return <CodSettlementTenantScope key={tenantId} tenantId={tenantId} />;
}

function CodSettlementTenantScope({ tenantId }: { tenantId: string }) {
  const [page, setPage] = useState(1);
  const [eligible, setEligible] = useState<EligibleCodOrder[]>([]);
  const [eligibleLoading, setEligibleLoading] = useState(true);
  const [eligibleError, setEligibleError] = useState<string | null>(null);

  const [orderIdsText, setOrderIdsText] = useState("");
  const [receivedInput, setReceivedInput] = useState("");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<CodSettlement | null>(null);

  const headers = { "X-Tenant-Id": tenantId };

  const query = useQuery({
    queryKey: ["admin", "cod-settlements", tenantId, page],
    queryFn: async ({ signal }) =>
      (
        await api.get("/admin/cod-settlements", {
          params: { page },
          signal,
          headers,
        })
      ).data,
    retry: false,
  });

  useEffect(() => {
    if (query.isError) {
      console.error("[admin-cod-settlements] load error", query.error);
    }
  }, [query.isError, query.error]);

  useEffect(() => {
    let cancelled = false;

    const loadEligible = async () => {
      setEligibleLoading(true);
      setEligibleError(null);
      try {
        const response = await api.get("/admin/orders", {
          params: { page: 1, per_page: 50, financial_status: "pending" },
          headers,
        });
        const orders = unwrapList<Record<string, unknown>>(response.data).filter(
          (order) =>
            order.payment_method === "cod" &&
            typeof order.id === "number" &&
            Number(order.id) > 0,
        );
        const candidates = orders.slice(0, 20);
        const details = await Promise.allSettled(
          candidates.map(async (order) => {
            const detailResponse = await api.get(`/admin/orders/${order.id}`, { headers });
            return unwrapData<Record<string, unknown>>(detailResponse.data);
          }),
        );

        const nextEligible: EligibleCodOrder[] = [];
        details.forEach((entry, index) => {
          if (entry.status !== "fulfilled") return;
          const detail = entry.value;
          const cod = (detail.cod ?? null) as {
            pending_remittance?: boolean;
            collected_at?: string | null;
            remitted_at?: string | null;
            collected_dong?: number | null;
          } | null;
          const pending = Boolean(
            cod &&
              (cod.pending_remittance ||
                (cod.collected_at && !cod.remitted_at)),
          );
          if (!pending) return;
          const fallback = candidates[index];
          const id = Number(detail.id ?? fallback.id);
          if (!Number.isSafeInteger(id) || id <= 0) return;
          nextEligible.push({
            id,
            order_number: String(detail.order_number ?? fallback.order_number ?? `#${id}`),
            customer_name:
              typeof detail.customer_name === "string"
                ? detail.customer_name
                : undefined,
            expected_dong: Number(cod?.collected_dong ?? detail.grand_total ?? 0),
          });
        });

        if (!cancelled) setEligible(nextEligible);
      } catch (loadError: unknown) {
        console.error("[admin-cod-settlements] eligible orders error", loadError);
        if (!cancelled) {
          setEligible([]);
          setEligibleError(
            "Không tải được danh sách đơn COD đang chờ. Bạn vẫn có thể nhập mã đơn thủ công.",
          );
        }
      } finally {
        if (!cancelled) setEligibleLoading(false);
      }
    };

    void loadEligible();
    return () => {
      cancelled = true;
    };
    // `headers` is recreated per render; the tenant id is the real dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantId]);

  const rows = unwrapList<CodSettlement>(query.data);
  const pageInfo: AdminPageInfo | null = adminPageInfo(query.data);
  const meta = unwrapMeta(query.data);

  const parsedOrderIds = useMemo(() => parseOrderIds(orderIdsText), [orderIdsText]);
  const eligibleById = useMemo(
    () => new Map(eligible.map((order) => [order.id, order])),
    [eligible],
  );
  const knownExpected = useMemo(() => {
    if (parsedOrderIds.ids.length === 0) return null;
    if (!parsedOrderIds.ids.every((id) => eligibleById.has(id))) return null;
    return parsedOrderIds.ids.reduce(
      (sum, id) => sum + (eligibleById.get(id)?.expected_dong ?? 0),
      0,
    );
  }, [parsedOrderIds.ids, eligibleById]);

  const parsedReceived = parseVndAmount(receivedInput);
  const previewDifference =
    knownExpected !== null && parsedReceived !== null
      ? parsedReceived - knownExpected
      : null;

  const toggleOrder = (id: number) => {
    const next = parsedOrderIds.ids.includes(id)
      ? parsedOrderIds.ids.filter((value) => value !== id)
      : [...parsedOrderIds.ids, id];
    setOrderIdsText(next.join(", "));
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;

    const nextErrors: FormErrors = {};
    const { ids, invalid } = parseOrderIds(orderIdsText);
    if (invalid.length > 0) {
      nextErrors.order_ids = "Mã đơn phải là số nguyên dương, cách nhau bởi dấu phẩy.";
    } else if (ids.length === 0) {
      nextErrors.order_ids = "Vui lòng chọn hoặc nhập ít nhất một đơn COD.";
    }

    const received = parseVndAmount(receivedInput);
    if (received === null) {
      nextErrors.received_amount = "Số tiền thực nhận phải là số nguyên VND không âm.";
    }

    if (!reference.trim()) {
      nextErrors.reference = "Vui lòng nhập mã chứng từ đối soát.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    setErrors({});
    const payload: {
      order_ids: number[];
      received_amount: number;
      reference: string;
      note?: string;
    } = {
      order_ids: ids,
      received_amount: received as number,
      reference: reference.trim(),
    };
    if (note.trim()) payload.note = note.trim();

    try {
      const response = await api.post("/admin/cod-settlements", payload);
      const saved = unwrapData<CodSettlement | undefined>(response.data) ?? null;
      setResult(saved);
      toast.success(unwrapMessage(response.data) || "Đã ghi nhận đối soát COD theo đợt.");
      setOrderIdsText("");
      setReceivedInput("");
      setReference("");
      setNote("");
      await query.refetch();
    } catch (submitError: unknown) {
      console.error("[admin-cod-settlements] submit error", submitError);
      const mapped: FormErrors = {
        order_ids:
          getFieldError(submitError, "order_ids") ??
          getFieldError(submitError, "order_ids.0"),
        received_amount: getFieldError(submitError, "received_amount"),
        reference: getFieldError(submitError, "reference"),
        note: getFieldError(submitError, "note"),
      };
      if (!mapped.order_ids && !mapped.received_amount && !mapped.reference && !mapped.note) {
        mapped.form = getApiErrorMessage(submitError, "Không thể ghi nhận đối soát COD.");
      }
      setErrors(mapped);
      toast.error(
        mapped.order_ids ??
          mapped.received_amount ??
          mapped.reference ??
          mapped.note ??
          mapped.form ??
          "Không thể ghi nhận đối soát COD.",
      );
      // Surface field-level payload for debugging without changing the user message.
      console.error("[admin-cod-settlements] validation payload", getApiErrorPayload(submitError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Đối soát COD theo đợt"
        description="Gom các đơn COD khách đã trả shipper nhưng shop chưa nhận tiền. Chỉ đợt khớp tuyệt đối mới ghi nhận shop đã nhận tiền cho từng đơn."
        actions={
          <button
            type="button"
            onClick={() => void query.refetch()}
            disabled={query.isFetching}
            className="flex min-h-10 items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] px-4 py-2 text-sm font-semibold text-[var(--app-card-foreground)] shadow-sm transition-colors hover:bg-[var(--app-muted)] disabled:opacity-50"
          >
            <RefreshCw
              className={`h-4 w-4 ${query.isFetching ? "animate-spin text-[var(--app-accent-foreground)]" : ""}`}
            />
            Làm mới
          </button>
        }
      />

      <SectionCard
        title="Tạo đợt đối soát COD"
        description="Chọn các đơn đã thu tiền từ khách, nhập số tiền thực nhận và mã chứng từ ngân hàng."
      >
        <form onSubmit={submit} noValidate className="space-y-4">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--app-muted-foreground)]">
              Đơn COD chờ shop nhận tiền
            </p>
            {eligibleLoading ? (
              <p role="status" className="text-sm text-[var(--app-muted-foreground)]">
                Đang tải đơn COD đang chờ…
              </p>
            ) : eligibleError ? (
              <p role="alert" className="text-xs text-[var(--app-danger)]">
                {eligibleError}
              </p>
            ) : eligible.length === 0 ? (
              <p className="text-xs text-[var(--app-muted-foreground)]">
                Không có đơn COD nào đang chờ shop nhận tiền.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {eligible.map((order) => {
                  const checked = parsedOrderIds.ids.includes(order.id);
                  return (
                    <label
                      key={order.id}
                      className={`flex min-h-11 cursor-pointer items-start gap-2 rounded-lg border px-3 py-2 text-xs transition-colors ${
                        checked
                          ? "border-[var(--app-focus)] bg-[var(--app-accent)] text-[var(--app-accent-foreground)]"
                          : "border-[var(--app-border)] bg-[var(--app-card)] text-[var(--app-card-foreground)]"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleOrder(order.id)}
                        disabled={submitting}
                        className="mt-0.5 h-4 w-4 accent-[var(--app-primary)]"
                      />
                      <span className="min-w-0">
                        <span className="block font-semibold">{order.order_number}</span>
                        {order.customer_name ? (
                          <span className="block text-[var(--app-muted-foreground)]">
                            {order.customer_name}
                          </span>
                        ) : null}
                        <span className="block tabular-nums">
                          Đã thu: {formatMoney(order.expected_dong)}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="cod-order-ids"
              className="mb-1 block text-xs font-bold uppercase text-[var(--app-muted-foreground)]"
            >
              Mã đơn COD (cách nhau dấu phẩy)
            </label>
            <input
              id="cod-order-ids"
              type="text"
              value={orderIdsText}
              onChange={(event) => setOrderIdsText(event.target.value)}
              placeholder="Ví dụ: 12, 15"
              disabled={submitting}
              aria-invalid={errors.order_ids ? true : undefined}
              className={inputClass}
            />
            {errors.order_ids ? (
              <p role="alert" className="mt-1 text-xs text-[var(--app-danger)]">
                {errors.order_ids}
              </p>
            ) : null}
            <p className="mt-1 text-[11px] text-[var(--app-muted-foreground)]">
              Đã chọn {parsedOrderIds.ids.length} đơn
              {knownExpected !== null ? ` · Tổng dự kiến ${formatMoney(knownExpected)}` : ""}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="cod-received-amount"
                className="mb-1 block text-xs font-bold uppercase text-[var(--app-muted-foreground)]"
              >
                Số tiền thực nhận (VND)
              </label>
              <input
                id="cod-received-amount"
                type="text"
                inputMode="numeric"
                value={receivedInput}
                onChange={(event) => setReceivedInput(event.target.value)}
                disabled={submitting}
                aria-invalid={errors.received_amount ? true : undefined}
                className={inputClass}
              />
              {errors.received_amount ? (
                <p role="alert" className="mt-1 text-xs text-[var(--app-danger)]">
                  {errors.received_amount}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="cod-reference"
                className="mb-1 block text-xs font-bold uppercase text-[var(--app-muted-foreground)]"
              >
                Mã chứng từ
              </label>
              <input
                id="cod-reference"
                type="text"
                value={reference}
                onChange={(event) => setReference(event.target.value)}
                maxLength={120}
                disabled={submitting}
                aria-invalid={errors.reference ? true : undefined}
                className={inputClass}
              />
              {errors.reference ? (
                <p role="alert" className="mt-1 text-xs text-[var(--app-danger)]">
                  {errors.reference}
                </p>
              ) : null}
            </div>
          </div>

          <div>
            <label
              htmlFor="cod-note"
              className="mb-1 block text-xs font-bold uppercase text-[var(--app-muted-foreground)]"
            >
              Ghi chú (tùy chọn)
            </label>
            <textarea
              id="cod-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              rows={2}
              maxLength={500}
              disabled={submitting}
              aria-invalid={errors.note ? true : undefined}
              className={inputClass}
            />
            {errors.note ? (
              <p role="alert" className="mt-1 text-xs text-[var(--app-danger)]">
                {errors.note}
              </p>
            ) : null}
          </div>

          {previewDifference !== null ? (
            <p
              className={`text-xs font-semibold ${
                previewDifference === 0 ? "text-[var(--app-success)]" : "text-[var(--app-warning)]"
              }`}
            >
              Chênh lệch tạm tính: {differenceText(previewDifference)}
            </p>
          ) : null}

          {errors.form ? (
            <p role="alert" className="text-xs text-[var(--app-danger)]">
              {errors.form}
            </p>
          ) : null}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-[var(--app-muted-foreground)]">
              Chênh lệch khác 0 chỉ ghi nhận ngoại lệ, không đánh dấu đã nhận tiền.
            </p>
            <button type="submit" disabled={submitting} className={primaryButtonClass}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wallet className="h-4 w-4" />}
              {submitting ? "Đang ghi nhận…" : "Ghi nhận đợt đối soát"}
            </button>
          </div>
        </form>

        {result ? (
          <div
            role="status"
            data-testid="cod-settlement-result"
            className="mt-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-muted)] p-4 text-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-[var(--app-card-foreground)]">
                Kết quả đợt #{result.id}
              </span>
              <span
                className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${settlementStatusTone(result.status)}`}
              >
                {settlementStatusLabel(result.status)}
              </span>
            </div>
            <div className="mt-2 grid grid-cols-1 gap-1 text-xs sm:grid-cols-3">
              <span>Dự kiến: {formatMoney(result.expected_dong)}</span>
              <span>Thực nhận: {formatMoney(result.received_dong)}</span>
              <span
                className={`font-semibold ${
                  result.difference_dong === 0
                    ? "text-[var(--app-success)]"
                    : "text-[var(--app-warning)]"
                }`}
              >
                Chênh lệch: {differenceText(result.difference_dong)}
              </span>
            </div>
          </div>
        ) : null}
      </SectionCard>

      <SectionCard
        title="Lịch sử đối soát COD"
        description={
          query.isError
            ? "Không tải được lịch sử đối soát"
            : `${Number(meta.total ?? rows.length).toLocaleString("vi-VN")} đợt`
        }
        bodyClassName="p-0"
      >
        {query.isLoading ? (
          <p role="status" className="p-5 text-sm text-[var(--app-muted-foreground)]">
            Đang tải…
          </p>
        ) : query.isError ? (
          <div role="alert" className="p-5 text-sm text-[var(--app-danger)]">
            <p className="font-semibold">Không tải được lịch sử đối soát COD.</p>
            <p className="mt-1">
              {(query.error as { response?: { data?: { message?: string } } })?.response?.data
                ?.message ?? "Lỗi kết nối hoặc bạn không có quyền xem dữ liệu này."}
            </p>
            <button
              type="button"
              onClick={() => void query.refetch()}
              className="mt-3 min-h-10 rounded-lg border border-[var(--app-danger-border)] bg-[var(--app-card)] px-3 py-1.5 text-xs font-semibold text-[var(--app-danger)] hover:bg-[var(--app-danger-bg)]"
            >
              Thử lại
            </button>
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title="Chưa có đợt đối soát COD"
            description="Các đợt đối soát đã ghi nhận sẽ xuất hiện tại đây."
          />
        ) : (
          <div className="divide-y divide-[var(--app-border)]">
            {rows.map((row) => (
              <article key={row.id} className="space-y-2 p-4 sm:p-5">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[var(--app-card-foreground)]">
                        Đợt #{row.id}
                      </span>
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${settlementStatusTone(row.status)}`}
                      >
                        {settlementStatusLabel(row.status)}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--app-muted-foreground)]">
                      {row.reference ? `Mã chứng từ: ${row.reference}` : "Không có mã chứng từ"}
                      {row.created_at ? ` · ${formatDateTime(row.created_at)}` : ""}
                    </p>
                    {row.note ? (
                      <p className="text-xs text-[var(--app-muted-foreground)]">{row.note}</p>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs sm:justify-end">
                    <span>Dự kiến: {formatMoney(row.expected_dong)}</span>
                    <span>Thực nhận: {formatMoney(row.received_dong)}</span>
                    <span
                      className={`font-semibold ${
                        row.difference_dong === 0
                          ? "text-[var(--app-success)]"
                          : "text-[var(--app-warning)]"
                      }`}
                    >
                      Chênh lệch: {differenceText(row.difference_dong)}
                    </span>
                  </div>
                </div>

                {Array.isArray(row.items) && row.items.length > 0 ? (
                  <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {row.items.map((item, index) => (
                      <li
                        key={item.id ?? `${item.order_id ?? "item"}-${index}`}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-muted)] px-3 py-1.5 text-xs"
                      >
                        <span className="font-medium text-[var(--app-card-foreground)]">
                          {item.order_number ?? (item.order_id ? `Đơn #${item.order_id}` : "Đơn")}
                        </span>
                        <span className="text-[var(--app-muted-foreground)]">
                          Dự kiến {formatMoney(item.expected_dong ?? 0)} · Khớp{" "}
                          {formatMoney(item.matched_dong ?? 0)}
                          {Number(item.difference_dong ?? 0) !== 0
                            ? ` · Lệch ${differenceText(Number(item.difference_dong ?? 0))}`
                            : ""}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </article>
            ))}
          </div>
        )}

        {pageInfo ? (
          <TablePagination
            page={pageInfo.page}
            lastPage={pageInfo.lastPage}
            total={pageInfo.total}
            perPage={pageInfo.perPage}
            itemLabel="đợt"
            busy={query.isFetching}
            onPageChange={setPage}
          />
        ) : null}
      </SectionCard>
    </div>
  );
}
