"use client";

import React, { useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import api from '@/lib/api';
import { unwrapData, unwrapEntity } from '@/lib/apiEnvelope';
import { queryKeys, useAdminInvalidate } from '@/lib/queries';
import CodEvidenceDialog, { type CodEvidenceConfirmPayload } from '@/components/admin/CodEvidenceDialog';
import OrderInvoicePanel from '@/components/admin/OrderInvoicePanel';
import OrderRefundPanel from '@/components/admin/OrderRefundPanel';
import type { InvoiceOrderLike, RefundOrderLike } from '@/components/admin/paymentOperations';
import type { CodEvidenceKind } from '@/lib/payment-form-schema';
import {
  ArrowLeft,
  Package,
  User,
  MapPin,
  CreditCard,
  CheckCircle2,
  Clock,
  XCircle,
  UploadCloud,
  X,
} from 'lucide-react';
import { toast } from 'sonner';

export default function OrderDetailPage() {
  const { identifier } = useParams();
  const router = useRouter();
  const [rmaFiles, setRmaFiles] = useState<Array<{ file: File; preview: string }>>([]);
  const rmaInputRef = useRef<HTMLInputElement>(null);
  // Which COD evidence event the shared dialog is recording; null means closed.
  const [codDialog, setCodDialog] = useState<CodEvidenceKind | null>(null);

  const orderQuery = useQuery({
    queryKey: queryKeys.adminOrderDetail(String(identifier)),
    queryFn: async () => {
      const res = await api.get(`/admin/orders/${identifier}`);
      return unwrapData<Record<string, unknown>>(res.data);
    },
  });
  const invalidateAdmin = useAdminInvalidate();
  const order: unknown = orderQuery.data ?? null;
  const loading = orderQuery.isLoading;
  // Declared before the handlers so they can read the current order safely.
  const typedOrder = (order ?? {}) as Record<string, unknown>;
  const allowedActions: string[] = Array.isArray(typedOrder.allowed_actions)
    ? (typedOrder.allowed_actions as string[])
    : [];
  const error = orderQuery.isError
    ? (orderQuery.error as { response?: { data?: { message?: string } } }).response?.data?.message ||
      'Failed to load order'
    : null;

  useEffect(() => {
    if (orderQuery.isError) toast.error('Failed to load order details');
  }, [orderQuery.isError]);

  const updateStatus = async (updates: { status?: string; fulfillment_status?: string }) => {
    try {
      await api.put(`/admin/orders/${identifier}/status`, updates);
      toast.success("Đã cập nhật đơn hàng");
      invalidateAdmin("orders", true);
      await orderQuery.refetch();
    } catch (err: unknown) {
      toast.error(
        (err as { response?: { data?: { message?: string } } }).response?.data?.message ||
          "Cập nhật trạng thái thất bại",
      );
    }
  };

  // COD money is evidence-backed: collection records the customer paying the
  // courier; remittance (which marks paid) is a separate owner/admin step.
  // Collection defaults to the order total; remittance defaults to what was
  // actually collected, since the two can legitimately differ.
  const codDefaultAmount = (kind: CodEvidenceKind): number =>
    kind === 'collection'
      ? Number(typedOrder.grand_total ?? 0)
      : Number((typedOrder.cod as { collected_dong?: number } | undefined)?.collected_dong ?? typedOrder.grand_total ?? 0);

  const recordCod = async (
    kind: CodEvidenceKind,
    payload: CodEvidenceConfirmPayload,
  ): Promise<void> => {
    // A rejection (e.g. a 422) propagates to the dialog, which keeps the
    // entered values and maps the server message onto the field.
    await api.post(`/admin/orders/${identifier}/cod/${kind}`, {
      reference: payload.reference,
      amount_dong: payload.amountDong,
    });
    toast.success("Đã ghi nhận sự kiện COD");
    invalidateAdmin("orders", true);
    await orderQuery.refetch();
  };

  const handleRefused = async () => {
    try {
      await api.put(`/admin/orders/${identifier}/status`, { status: "cancelled" });
      toast.success("Đã ghi nhận khách từ chối nhận và hủy đơn");
      invalidateAdmin("orders", true);
      await orderQuery.refetch();
    } catch (err: unknown) {
      toast.error(
        (err as { response?: { data?: { message?: string } } }).response?.data?.message ||
          "Không thể hủy đơn",
      );
    }
  };

  const handleRmaFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    setRmaFiles((prev) =>
      [...prev, ...files.map((file) => ({ file, preview: URL.createObjectURL(file) }))].slice(0, 5),
    );
    e.target.value = '';
  };

  const removeRmaFile = (index: number) => {
    URL.revokeObjectURL(rmaFiles[index].preview);
    setRmaFiles(rmaFiles.filter((_, i) => i !== index));
  };

  const handleRMA = async () => {
    try {
      const imageMediaIds: number[] = [];

      for (const { file } of rmaFiles) {
        const mediaData = new FormData();
        mediaData.append('file', file);
        mediaData.append('alt_text', `Return ${String(typedOrder.order_number ?? '')}`);
        const mediaRes = await api.post('/admin/media', mediaData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        const mediaId = unwrapEntity<{ id: number }>(mediaRes.data)?.id;
        if (mediaId) imageMediaIds.push(mediaId);
      }

      await api.post(`/admin/orders/${identifier}/returns`, {
        reason: 'Customer returned item',
        status: 'restocked',
        image_media_ids: imageMediaIds,
      });

      // Backend ReturnService đã set fulfillment_status='returned' và
      // status='cancelled' cùng transaction, không cần gọi thêm.

      rmaFiles.forEach((image) => URL.revokeObjectURL(image.preview));
      setRmaFiles([]);
      toast.success('RMA processed and items restocked');
      invalidateAdmin('orders', true);
    } catch {
      toast.error('Failed to process RMA');
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[var(--app-success-bg)] text-[var(--app-success)]"><CheckCircle2 className="w-3 h-3 mr-1" /> Completed</span>;
      case 'cancelled':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[var(--app-danger-bg)] text-[var(--app-danger)]"><XCircle className="w-3 h-3 mr-1" /> Cancelled</span>;
      case 'confirmed':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[var(--app-info-bg)] text-[var(--app-info)]"><Package className="w-3 h-3 mr-1" /> Confirmed</span>;
      case 'closed':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[var(--app-muted)] text-[var(--app-card-foreground)]"><CheckCircle2 className="w-3 h-3 mr-1" /> Closed</span>;
      case 'open':
      default:
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[var(--app-warning-bg)] text-[var(--app-warning)]"><Clock className="w-3 h-3 mr-1" /> Open</span>;
    }
  };

  const getFinancialStatusBadge = (status: string) => {
    switch (status) {
      case 'paid':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[var(--app-success-bg)] text-[var(--app-success)]">Paid</span>;
      case 'refunded':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[var(--app-danger-bg)] text-[var(--app-danger)]">Refunded</span>;
      case 'pending':
      default:
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[var(--app-warning-bg)] text-[var(--app-warning)]">Pending</span>;
    }
  };

  const getFulfillmentStatusBadge = (status: string) => {
    switch (status) {
      case 'shipped':
      case 'fulfilled':
      case 'delivered':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[var(--app-info-bg)] text-[var(--app-info)] capitalize">{status}</span>;
      case 'returned':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[var(--app-muted)] text-[var(--app-card-foreground)]">Returned</span>;
      case 'refused':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[var(--app-danger-bg)] text-[var(--app-danger)]">Refused</span>;
      case 'unfulfilled':
      default:
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[var(--app-warning-bg)] text-[var(--app-warning)]">Unfulfilled</span>;
    }
  };

  const formatMoney = (amount: number) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
  };

  if (loading) return <div className="p-8 flex justify-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--app-focus)]"></div></div>;
  if (error) return <div className="p-8 text-[var(--app-danger)]">{error}</div>;
  if (!order) return <div className="p-8">Order not found</div>;

  return (
    <>
    <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.push('/admin/orders')}
            className="p-2 hover:bg-[var(--app-muted)] rounded-full transition-colors"
          >
            <ArrowLeft className="w-5 h-5 text-[var(--app-muted-foreground)]" />
          </button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-[26px] font-semibold tracking-tight text-[var(--app-card-foreground)]">
                Order #{typedOrder.order_number as string || identifier}
              </h1>
            </div>
            <div className="flex items-center gap-3 mt-2">
              <span className="text-sm font-medium text-[var(--app-muted-foreground)]">Status:</span>
              {getStatusBadge(typedOrder.status as string)}
              <span className="text-sm font-medium text-[var(--app-muted-foreground)] ml-2">Payment:</span>
              {getFinancialStatusBadge(typedOrder.financial_status as string)}
              <span className="text-sm font-medium text-[var(--app-muted-foreground)] ml-2">Fulfillment:</span>
              {getFulfillmentStatusBadge(typedOrder.fulfillment_status as string)}
            </div>
            <p className="text-sm text-[var(--app-muted-foreground)] mt-1">
              Placed on {new Date(typedOrder.created_at as string).toLocaleString()}
            </p>
          </div>
        </div>

        {/* Actions — driven by the backend's allowed_actions so the UI never
            offers a transition (or a bare "mark paid") the API would reject. */}
        <div className="flex flex-wrap gap-2 justify-end">
          {allowedActions.includes('confirm') && (
            <button
              onClick={() => updateStatus({ status: 'confirmed' })}
              className="px-4 py-2 bg-[var(--app-primary)] text-[var(--app-primary-foreground)] rounded-md text-sm font-medium hover:bg-[var(--app-primary-hover)] transition-colors"
            >
              Confirm Order
            </button>
          )}
          {allowedActions.includes('complete') && (
            <button
              onClick={() => updateStatus({ status: 'completed' })}
              className="px-4 py-2 bg-[var(--app-primary)] text-[var(--app-primary-foreground)] rounded-md text-sm font-medium hover:bg-[var(--app-primary-hover)] transition-colors"
            >
              Mark Completed
            </button>
          )}
          {allowedActions.includes('cancel') && (
            <button
              onClick={() => updateStatus({ status: 'cancelled' })}
              className="px-4 py-2 bg-[var(--app-card)] border border-[var(--app-danger-border)] text-[var(--app-danger)] rounded-md text-sm font-medium hover:bg-[var(--app-danger-bg)] transition-colors"
            >
              Cancel Order
            </button>
          )}
          {allowedActions.includes('dispatch') && (
            <button
              onClick={() => updateStatus({ fulfillment_status: 'fulfilled' })}
              className="px-4 py-2 bg-[var(--app-primary)] text-[var(--app-primary-foreground)] rounded-md text-sm font-medium hover:bg-[var(--app-primary-hover)] transition-colors"
            >
              Bắt đầu giao hàng
            </button>
          )}
          {allowedActions.includes('mark_delivered') && (
            <button
              onClick={() => updateStatus({ fulfillment_status: 'delivered' })}
              className="px-4 py-2 bg-[var(--app-primary)] text-[var(--app-primary-foreground)] rounded-md text-sm font-medium hover:bg-[var(--app-primary-hover)] transition-colors"
            >
              Xác nhận đã giao
            </button>
          )}
          {allowedActions.includes('record_cod_collection') && (
            <button
              onClick={() => setCodDialog('collection')}
              className="px-4 py-2 bg-[var(--app-card)] border border-[var(--app-input)] text-[var(--app-card-foreground)] rounded-md text-sm font-medium hover:bg-[var(--app-muted)] transition-colors"
            >
              Đã thu tiền từ khách
            </button>
          )}
          {allowedActions.includes('record_cod_remittance') && (
            <button
              onClick={() => setCodDialog('remittance')}
              className="px-4 py-2 bg-[var(--app-primary)] text-[var(--app-primary-foreground)] rounded-md text-sm font-medium hover:bg-[var(--app-primary-hover)] transition-colors"
            >
              Shop đã nhận tiền
            </button>
          )}
          {['unfulfilled', 'shipped'].includes(typedOrder.fulfillment_status as string) && typedOrder.status === 'confirmed' && (
            <button
              onClick={handleRefused}
              className="px-4 py-2 bg-[var(--app-card)] border border-[var(--app-danger-border)] text-[var(--app-danger)] rounded-md text-sm font-medium hover:bg-[var(--app-danger-bg)] transition-colors"
            >
              Report Refused (Báo Bom Hàng)
            </button>
          )}
          {['delivered', 'shipped', 'fulfilled'].includes(typedOrder.fulfillment_status as string) && (
            <>
              <button
                type="button"
                onClick={() => rmaInputRef.current?.click()}
                className="px-4 py-2 bg-[var(--app-card)] border border-[var(--app-info-border)] text-[var(--app-info)] rounded-md text-sm font-medium hover:bg-[var(--app-info-bg)] transition-colors inline-flex items-center gap-1.5"
              >
                <UploadCloud className="w-4 h-4" />
                Ảnh minh chứng ({rmaFiles.length})
              </button>
              <input
                ref={rmaInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={handleRmaFiles}
                className="hidden"
              />
              <button
                onClick={handleRMA}
                className="px-4 py-2 bg-[var(--app-primary)] text-[var(--app-primary-foreground)] rounded-md text-sm font-medium hover:bg-[var(--app-primary-hover)] transition-colors"
              >
                Return to Inventory (RMA)
              </button>
            </>
          )}
        </div>
      </div>

      {rmaFiles.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {rmaFiles.map((image, index) => (
            <div key={image.preview} className="relative h-16 w-16 overflow-hidden rounded-lg border border-[var(--app-border)] bg-[var(--app-muted)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image.preview} alt={`Ảnh minh chứng ${index + 1}`} className="h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => removeRmaFile(index)}
                className="absolute top-0.5 right-0.5 rounded bg-[var(--app-card)] p-0.5 text-[var(--app-muted-foreground)] hover:text-[var(--app-danger)]"
                title="Bỏ ảnh"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content - Left Column */}
        <div className="lg:col-span-2 space-y-6">

          {/* Items Table */}
          <div className="bg-[var(--app-card)] shadow rounded-lg overflow-hidden border border-[var(--app-border)]">
            <div className="px-6 py-4 border-b border-[var(--app-border)]">
              <h2 className="text-lg font-medium text-[var(--app-card-foreground)] flex items-center gap-2">
                <Package className="w-5 h-5 text-[var(--app-muted-foreground)]" />
                Order Items
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-[var(--app-border)]">
                <thead className="bg-[var(--app-muted)]">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-[var(--app-muted-foreground)] uppercase tracking-wider">Product</th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-[var(--app-muted-foreground)] uppercase tracking-wider">Price</th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-[var(--app-muted-foreground)] uppercase tracking-wider">Qty</th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-[var(--app-muted-foreground)] uppercase tracking-wider">Total</th>
                  </tr>
                </thead>
                <tbody className="bg-[var(--app-card)] divide-y divide-[var(--app-border)]">
                  {(typedOrder.items as Array<Record<string, unknown>>)?.map((item: Record<string, unknown>) => (
                    <tr key={item.id as string}>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="ml-4">
                            <div className="text-sm font-medium text-[var(--app-card-foreground)]">
                              {String(item.product_name || item.name || "")}
                            </div>
                            {!!item.variant_title && (
                              <div className="text-sm text-[var(--app-muted-foreground)]">
                                {String(item.variant_title || "")}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm text-[var(--app-muted-foreground)]">
                        {formatMoney((item.unit_price || item.price) as number)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm text-[var(--app-muted-foreground)]">
                        x{Number(item.quantity || 0)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium text-[var(--app-card-foreground)]">
                        {formatMoney(((item.unit_price || item.price) as number) * (item.quantity as number))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {Array.isArray(typedOrder.returns) && typedOrder.returns.length > 0 ? (
            <div className="bg-[var(--app-card)] shadow rounded-lg border border-[var(--app-border)] p-6">
              <h2 className="text-lg font-medium text-[var(--app-card-foreground)] mb-4">Returns</h2>
              <div className="space-y-4">
                {(typedOrder.returns as Array<Record<string, unknown>>).map((ret) => (
                  <div key={ret.id as number} className="rounded-lg border border-[var(--app-border)] p-4">
                    <div className="flex justify-between text-sm">
                      <span className="text-[var(--app-card-foreground)]">{String(ret.reason ?? '')}</span>
                      <span className="font-medium text-[var(--app-card-foreground)]">{String(ret.status ?? '')}</span>
                    </div>
                    {Array.isArray(ret.images) && ret.images.length > 0 ? (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {(ret.images as Array<{ id: number; url: string }>).map((image) => (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            key={image.id}
                            src={image.url}
                            alt="Ảnh đổi trả"
                            className="h-16 w-16 rounded-md border border-[var(--app-border)] object-cover"
                          />
                        ))}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {/* Financial Summary */}
          <div className="bg-[var(--app-card)] shadow rounded-lg border border-[var(--app-border)] p-6">
            <h2 className="text-lg font-medium text-[var(--app-card-foreground)] mb-4 flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-[var(--app-muted-foreground)]" />
              Financial Summary
            </h2>
            <div className="space-y-3">
              <div className="flex justify-between text-sm text-[var(--app-muted-foreground)]">
                <span>Subtotal</span>
                <span>{formatMoney((typedOrder.subtotal as number) || 0)}</span>
              </div>
              <div className="flex justify-between text-sm text-[var(--app-muted-foreground)]">
                <span>Shipping</span>
                <span>{formatMoney((typedOrder.shipping_fee as number) || 0)}</span>
              </div>
              <div className="flex justify-between text-sm text-[var(--app-muted-foreground)]">
                <span>Tax</span>
                <span>{formatMoney((typedOrder.tax_amount as number) || 0)}</span>
              </div>
              <div className="pt-3 border-t border-[var(--app-border)] flex justify-between font-medium text-[var(--app-card-foreground)]">
                <span>Total</span>
                <span className="text-lg">{formatMoney((typedOrder.total_amount as number) || 0)}</span>
              </div>
            </div>
          </div>

          <OrderInvoicePanel order={typedOrder as unknown as InvoiceOrderLike} />
          <OrderRefundPanel order={typedOrder as unknown as RefundOrderLike} />
        </div>

        {/* Sidebar - Right Column */}
        <div className="space-y-6">

          {/* Customer Info */}
          <div className="bg-[var(--app-card)] shadow rounded-lg border border-[var(--app-border)] p-6">
            <h2 className="text-lg font-medium text-[var(--app-card-foreground)] mb-4 flex items-center gap-2">
              <User className="w-5 h-5 text-[var(--app-muted-foreground)]" />
              Customer Details
            </h2>
            <div className="space-y-4">
              <div>
                <p className="text-sm font-medium text-[var(--app-card-foreground)]">{typedOrder.customer_name as string}</p>
                <p className="text-sm text-[var(--app-muted-foreground)]">{typedOrder.customer_email as string}</p>
                <p className="text-sm text-[var(--app-muted-foreground)]">{typedOrder.customer_phone as string}</p>
              </div>
            </div>
          </div>

          {/* Shipping Info */}
          <div className="bg-[var(--app-card)] shadow rounded-lg border border-[var(--app-border)] p-6">
            <h2 className="text-lg font-medium text-[var(--app-card-foreground)] mb-4 flex items-center gap-2">
              <MapPin className="w-5 h-5 text-[var(--app-muted-foreground)]" />
              Shipping Address
            </h2>
            <div className="text-sm text-[var(--app-muted-foreground)] space-y-1">
              <p className="font-medium text-[var(--app-card-foreground)]">
                {((typedOrder.shipping_address as Record<string, unknown>)?.name as string) || (typedOrder.customer_name as string)}
              </p>
              <p>
                {((typedOrder.shipping_address as Record<string, unknown>)?.address as string) || (typedOrder.shipping_address_line1 as string)}
              </p>
              <p>
                {[
                  (typedOrder.shipping_address as Record<string, unknown>)?.city as string,
                  (typedOrder.shipping_address as Record<string, unknown>)?.province as string,
                  (typedOrder.shipping_address as Record<string, unknown>)?.country as string
                ].filter(Boolean).join(', ')}
              </p>
              {!!(typedOrder.shipping_address as Record<string, unknown>)?.phone && (
                <p>{String((typedOrder.shipping_address as Record<string, unknown>)?.phone || "")}</p>
              )}
            </div>
          </div>

          {/* Payment Method */}
          <div className="bg-[var(--app-card)] shadow rounded-lg border border-[var(--app-border)] p-6">
            <h2 className="text-lg font-medium text-[var(--app-card-foreground)] mb-4 flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-[var(--app-muted-foreground)]" />
              Payment Details
            </h2>
            <div className="text-sm space-y-2">
              <div className="flex justify-between">
                <span className="text-[var(--app-muted-foreground)]">Method</span>
                <span className="font-medium text-[var(--app-card-foreground)] uppercase">{(typedOrder.payment_method as string) || 'COD'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--app-muted-foreground)]">Status</span>
                <span className="font-medium text-[var(--app-card-foreground)] capitalize">{(typedOrder.payment_status as string) || 'Pending'}</span>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
    {codDialog ? (
      <CodEvidenceDialog
        kind={codDialog}
        defaultAmountDong={codDefaultAmount(codDialog)}
        onClose={() => setCodDialog(null)}
        onConfirm={(payload) => recordCod(codDialog, payload)}
      />
    ) : null}
    </>
  );
}
