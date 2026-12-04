"use client";

import React, { useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import api from '@/lib/api';
import { unwrapData, unwrapEntity } from '@/lib/apiEnvelope';
import { queryKeys, useAdminInvalidate } from '@/lib/queries';
import { parseVndAmount } from '@/lib/format';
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
  const recordCod = async (kind: "collection" | "remittance") => {
    // Collection defaults to the order total; remittance defaults to what was
    // actually collected, since the two can legitimately differ.
    const expected =
      kind === "collection"
        ? Number(typedOrder.grand_total ?? 0)
        : Number((typedOrder.cod as { collected_dong?: number } | undefined)?.collected_dong ?? typedOrder.grand_total ?? 0);

    const reference = window.prompt(
      kind === "collection"
        ? "Mã/biên nhận shipper đã thu tiền (có thể để trống):"
        : "Mã chứng từ shop đã nhận tiền (có thể để trống):",
    );
    // Esc/Cancel must abort: never post a monetary event on a cancelled prompt.
    if (reference === null) return;

    const amountRaw = window.prompt(
      `Số tiền (VND) — mặc định ${expected.toLocaleString("vi-VN")}:`,
      String(expected),
    );
    if (amountRaw === null) return;

    const amountDong = parseVndAmount(amountRaw);
    if (amountDong === null) {
      toast.error("Số tiền không hợp lệ. Chỉ nhập số nguyên VND.");
      return;
    }

    try {
      await api.post(`/admin/orders/${identifier}/cod/${kind}`, {
        reference: reference.trim() || null,
        amount_dong: amountDong,
      });
      toast.success("Đã ghi nhận sự kiện COD");
      invalidateAdmin("orders", true);
      await orderQuery.refetch();
    } catch (err: unknown) {
      toast.error(
        (err as { response?: { data?: { message?: string } } }).response?.data?.message ||
          "Không thể ghi nhận sự kiện COD",
      );
    }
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
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800"><CheckCircle2 className="w-3 h-3 mr-1" /> Completed</span>;
      case 'cancelled':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800"><XCircle className="w-3 h-3 mr-1" /> Cancelled</span>;
      case 'confirmed':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800"><Package className="w-3 h-3 mr-1" /> Confirmed</span>;
      case 'closed':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800"><CheckCircle2 className="w-3 h-3 mr-1" /> Closed</span>;
      case 'open':
      default:
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800"><Clock className="w-3 h-3 mr-1" /> Open</span>;
    }
  };

  const getFinancialStatusBadge = (status: string) => {
    switch (status) {
      case 'paid':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">Paid</span>;
      case 'refunded':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">Refunded</span>;
      case 'pending':
      default:
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">Pending</span>;
    }
  };

  const getFulfillmentStatusBadge = (status: string) => {
    switch (status) {
      case 'shipped':
      case 'fulfilled':
      case 'delivered':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 capitalize">{status}</span>;
      case 'returned':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">Returned</span>;
      case 'refused':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">Refused</span>;
      case 'unfulfilled':
      default:
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">Unfulfilled</span>;
    }
  };

  const formatMoney = (amount: number) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
  };

  if (loading) return <div className="p-8 flex justify-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600"></div></div>;
  if (error) return <div className="p-8 text-red-500">{error}</div>;
  if (!order) return <div className="p-8">Order not found</div>;

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.push('/admin/orders')}
            className="p-2 hover:bg-gray-100 rounded-full transition-colors"
          >
            <ArrowLeft className="w-5 h-5 text-gray-500" />
          </button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-[26px] font-semibold tracking-tight text-slate-900">
                Order #{typedOrder.order_number as string || identifier}
              </h1>
            </div>
            <div className="flex items-center gap-3 mt-2">
              <span className="text-sm font-medium text-gray-500">Status:</span>
              {getStatusBadge(typedOrder.status as string)}
              <span className="text-sm font-medium text-gray-500 ml-2">Payment:</span>
              {getFinancialStatusBadge(typedOrder.financial_status as string)}
              <span className="text-sm font-medium text-gray-500 ml-2">Fulfillment:</span>
              {getFulfillmentStatusBadge(typedOrder.fulfillment_status as string)}
            </div>
            <p className="text-sm text-gray-500 mt-1">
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
              className="px-4 py-2 bg-emerald-600 text-white rounded-md text-sm font-medium hover:bg-emerald-700 transition-colors"
            >
              Confirm Order
            </button>
          )}
          {allowedActions.includes('complete') && (
            <button
              onClick={() => updateStatus({ status: 'completed' })}
              className="px-4 py-2 bg-green-600 text-white rounded-md text-sm font-medium hover:bg-green-700 transition-colors"
            >
              Mark Completed
            </button>
          )}
          {allowedActions.includes('cancel') && (
            <button
              onClick={() => updateStatus({ status: 'cancelled' })}
              className="px-4 py-2 bg-white border border-red-200 text-red-600 rounded-md text-sm font-medium hover:bg-red-50 transition-colors"
            >
              Cancel Order
            </button>
          )}
          {allowedActions.includes('dispatch') && (
            <button
              onClick={() => updateStatus({ fulfillment_status: 'fulfilled' })}
              className="px-4 py-2 bg-blue-600 text-white rounded-md text-sm font-medium hover:bg-blue-700 transition-colors"
            >
              Bắt đầu giao hàng
            </button>
          )}
          {allowedActions.includes('mark_delivered') && (
            <button
              onClick={() => updateStatus({ fulfillment_status: 'delivered' })}
              className="px-4 py-2 bg-emerald-600 text-white rounded-md text-sm font-medium hover:bg-emerald-700 transition-colors"
            >
              Xác nhận đã giao
            </button>
          )}
          {allowedActions.includes('record_cod_collection') && (
            <button
              onClick={() => void recordCod('collection')}
              className="px-4 py-2 bg-white border border-slate-300 text-slate-700 rounded-md text-sm font-medium hover:bg-slate-50 transition-colors"
            >
              Đã thu tiền từ khách
            </button>
          )}
          {allowedActions.includes('record_cod_remittance') && (
            <button
              onClick={() => void recordCod('remittance')}
              className="px-4 py-2 bg-blue-600 text-white rounded-md text-sm font-medium hover:bg-blue-700 transition-colors"
            >
              Shop đã nhận tiền
            </button>
          )}
          {['unfulfilled', 'shipped'].includes(typedOrder.fulfillment_status as string) && typedOrder.status === 'confirmed' && (
            <button
              onClick={handleRefused}
              className="px-4 py-2 bg-orange-600 text-white rounded-md text-sm font-medium hover:bg-orange-700 transition-colors"
            >
              Report Refused (Báo Bom Hàng)
            </button>
          )}
          {['delivered', 'shipped', 'fulfilled'].includes(typedOrder.fulfillment_status as string) && (
            <>
              <button
                type="button"
                onClick={() => rmaInputRef.current?.click()}
                className="px-4 py-2 bg-white border border-purple-200 text-purple-600 rounded-md text-sm font-medium hover:bg-purple-50 transition-colors inline-flex items-center gap-1.5"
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
                className="px-4 py-2 bg-purple-600 text-white rounded-md text-sm font-medium hover:bg-purple-700 transition-colors"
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
            <div key={image.preview} className="relative h-16 w-16 overflow-hidden rounded-lg border border-gray-200 bg-gray-50">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image.preview} alt={`Ảnh minh chứng ${index + 1}`} className="h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => removeRmaFile(index)}
                className="absolute top-0.5 right-0.5 rounded bg-white/90 p-0.5 text-gray-600 hover:text-red-600"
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
          <div className="bg-white shadow rounded-lg overflow-hidden border border-gray-200">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-medium text-gray-900 flex items-center gap-2">
                <Package className="w-5 h-5 text-gray-400" />
                Order Items
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Product</th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Price</th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Qty</th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Total</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {(typedOrder.items as Array<Record<string, unknown>>)?.map((item: Record<string, unknown>) => (
                    <tr key={item.id as string}>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="ml-4">
                            <div className="text-sm font-medium text-gray-900">
                              {String(item.product_name || item.name || "")}
                            </div>
                            {!!item.variant_title && (
                              <div className="text-sm text-gray-500">
                                {String(item.variant_title || "")}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm text-gray-500">
                        {formatMoney((item.unit_price || item.price) as number)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm text-gray-500">
                        x{Number(item.quantity || 0)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium text-gray-900">
                        {formatMoney(((item.unit_price || item.price) as number) * (item.quantity as number))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {Array.isArray(typedOrder.returns) && typedOrder.returns.length > 0 ? (
            <div className="bg-white shadow rounded-lg border border-gray-200 p-6">
              <h2 className="text-lg font-medium text-gray-900 mb-4">Returns</h2>
              <div className="space-y-4">
                {(typedOrder.returns as Array<Record<string, unknown>>).map((ret) => (
                  <div key={ret.id as number} className="rounded-lg border border-gray-200 p-4">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-700">{String(ret.reason ?? '')}</span>
                      <span className="font-medium text-gray-900">{String(ret.status ?? '')}</span>
                    </div>
                    {Array.isArray(ret.images) && ret.images.length > 0 ? (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {(ret.images as Array<{ id: number; url: string }>).map((image) => (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            key={image.id}
                            src={image.url}
                            alt="Ảnh đổi trả"
                            className="h-16 w-16 rounded-md border border-gray-200 object-cover"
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
          <div className="bg-white shadow rounded-lg border border-gray-200 p-6">
            <h2 className="text-lg font-medium text-gray-900 mb-4 flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-gray-400" />
              Financial Summary
            </h2>
            <div className="space-y-3">
              <div className="flex justify-between text-sm text-gray-600">
                <span>Subtotal</span>
                <span>{formatMoney((typedOrder.subtotal as number) || 0)}</span>
              </div>
              <div className="flex justify-between text-sm text-gray-600">
                <span>Shipping</span>
                <span>{formatMoney((typedOrder.shipping_fee as number) || 0)}</span>
              </div>
              <div className="flex justify-between text-sm text-gray-600">
                <span>Tax</span>
                <span>{formatMoney((typedOrder.tax_amount as number) || 0)}</span>
              </div>
              <div className="pt-3 border-t border-gray-200 flex justify-between font-medium text-gray-900">
                <span>Total</span>
                <span className="text-lg">{formatMoney((typedOrder.total_amount as number) || 0)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Sidebar - Right Column */}
        <div className="space-y-6">

          {/* Customer Info */}
          <div className="bg-white shadow rounded-lg border border-gray-200 p-6">
            <h2 className="text-lg font-medium text-gray-900 mb-4 flex items-center gap-2">
              <User className="w-5 h-5 text-gray-400" />
              Customer Details
            </h2>
            <div className="space-y-4">
              <div>
                <p className="text-sm font-medium text-gray-900">{typedOrder.customer_name as string}</p>
                <p className="text-sm text-gray-500">{typedOrder.customer_email as string}</p>
                <p className="text-sm text-gray-500">{typedOrder.customer_phone as string}</p>
              </div>
            </div>
          </div>

          {/* Shipping Info */}
          <div className="bg-white shadow rounded-lg border border-gray-200 p-6">
            <h2 className="text-lg font-medium text-gray-900 mb-4 flex items-center gap-2">
              <MapPin className="w-5 h-5 text-gray-400" />
              Shipping Address
            </h2>
            <div className="text-sm text-gray-600 space-y-1">
              <p className="font-medium text-gray-900">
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
          <div className="bg-white shadow rounded-lg border border-gray-200 p-6">
            <h2 className="text-lg font-medium text-gray-900 mb-4 flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-gray-400" />
              Payment Details
            </h2>
            <div className="text-sm space-y-2">
              <div className="flex justify-between">
                <span className="text-gray-500">Method</span>
                <span className="font-medium text-gray-900 uppercase">{(typedOrder.payment_method as string) || 'COD'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Status</span>
                <span className="font-medium text-gray-900 capitalize">{(typedOrder.payment_status as string) || 'Pending'}</span>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
