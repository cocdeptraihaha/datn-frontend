"use client";

import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import api from '@/lib/api';
import {
  ArrowLeft,
  Package,
  User,
  MapPin,
  CreditCard,
  CheckCircle2,
  Clock,
  XCircle
} from 'lucide-react';
import { toast } from 'sonner';

export default function OrderDetailPage() {
  const { identifier } = useParams();
  const router = useRouter();
  const [order, setOrder] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchOrder = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get(`/admin/orders/${identifier}`);
      setOrder(res.data.data);
    } catch (err: unknown) {
      setError((err as { response?: { data?: { message?: string } } }).response?.data?.message || 'Failed to load order');
      toast.error('Failed to load order details');
    } finally {
      setLoading(false);
    }
  }, [identifier]);

  useEffect(() => {
    const load = async () => {
      await fetchOrder();
    };
    load();
  }, [fetchOrder]);

  const updateStatus = async (status: string) => {
    try {
      await api.patch(`/admin/orders/${identifier}/status`, { status });
      toast.success(`Order marked as ${status}`);
      fetchOrder();
    } catch {
      toast.error('Failed to update status');
    }
  };

  const updateFinancialStatus = async (financial_status: string) => {
    try {
      await api.patch(`/admin/orders/${identifier}/status`, { financial_status });
      toast.success(`Payment marked as ${financial_status}`);
      fetchOrder();
    } catch {
      toast.error('Failed to update financial status');
    }
  };

  const handleRefused = async () => {
    try {
      await api.patch(`/admin/orders/${identifier}/status`, {
        status: 'cancelled',
        fulfillment_status: 'refused'
      });
      toast.success('Order marked as refused and cancelled');
      fetchOrder();
    } catch {
      toast.error('Failed to mark order as refused');
    }
  };

  const handleRMA = async () => {
    try {
      await api.post(`/orders/${typedOrder.id}/returns`, {
        reason: 'Customer returned item',
        status: 'restocked'
      });

      // Update order status after RMA
      await api.patch(`/admin/orders/${identifier}/status`, {
        fulfillment_status: 'returned'
      });

      toast.success('RMA processed and items restocked');
      fetchOrder();
    } catch {
      toast.error('Failed to process RMA');
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"><CheckCircle2 className="w-3 h-3 mr-1" /> Completed</span>;
      case 'cancelled':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"><XCircle className="w-3 h-3 mr-1" /> Cancelled</span>;
      case 'confirmed':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400"><Package className="w-3 h-3 mr-1" /> Confirmed</span>;
      case 'closed':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400"><CheckCircle2 className="w-3 h-3 mr-1" /> Closed</span>;
      case 'open':
      default:
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400"><Clock className="w-3 h-3 mr-1" /> Open</span>;
    }
  };

  const getFinancialStatusBadge = (status: string) => {
    switch (status) {
      case 'paid':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400">Paid</span>;
      case 'refunded':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400">Refunded</span>;
      case 'pending':
      default:
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400">Pending</span>;
    }
  };

  const getFulfillmentStatusBadge = (status: string) => {
    switch (status) {
      case 'shipped':
      case 'fulfilled':
      case 'delivered':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400 capitalize">{status}</span>;
      case 'returned':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400">Returned</span>;
      case 'refused':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400">Refused</span>;
      case 'unfulfilled':
      default:
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400">Unfulfilled</span>;
    }
  };

  const formatMoney = (amount: number) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
  };

  if (loading) return <div className="p-8 flex justify-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div></div>;
  if (error) return <div className="p-8 text-red-500">{error}</div>;
  if (!order) return <div className="p-8">Order not found</div>;

  const typedOrder = order as Record<string, unknown>;

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.push('/admin/orders')}
            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors"
          >
            <ArrowLeft className="w-5 h-5 text-gray-500" />
          </button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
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

        {/* Actions */}
        <div className="flex flex-wrap gap-2 justify-end">
          {typedOrder.status === 'open' && (
            <button
              onClick={() => updateStatus('confirmed')}
              className="px-4 py-2 bg-indigo-600 text-white rounded-md text-sm font-medium hover:bg-indigo-700 transition-colors"
            >
              Confirm Order
            </button>
          )}
          {['open', 'confirmed'].includes(typedOrder.status as string) && (
            <button
              onClick={() => updateStatus('cancelled')}
              className="px-4 py-2 bg-white dark:bg-gray-800 border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 rounded-md text-sm font-medium hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
            >
              Cancel Order
            </button>
          )}
          {typedOrder.status === 'confirmed' && (
            <button
              onClick={() => updateStatus('completed')}
              className="px-4 py-2 bg-green-600 text-white rounded-md text-sm font-medium hover:bg-green-700 transition-colors"
            >
              Mark Completed
            </button>
          )}
          {typedOrder.financial_status !== 'paid' && !['cancelled', 'refused'].includes(typedOrder.status as string) && (
            <button
              onClick={() => updateFinancialStatus('paid')}
              className="px-4 py-2 bg-blue-600 text-white rounded-md text-sm font-medium hover:bg-blue-700 transition-colors"
            >
              Confirm Payment
            </button>
          )}
          {['unfulfilled', 'shipped'].includes(typedOrder.fulfillment_status as string) && typedOrder.status !== 'cancelled' && (
            <button
              onClick={handleRefused}
              className="px-4 py-2 bg-orange-600 text-white rounded-md text-sm font-medium hover:bg-orange-700 transition-colors"
            >
              Report Refused (Báo Bom Hàng)
            </button>
          )}
          {['delivered', 'shipped', 'fulfilled'].includes(typedOrder.fulfillment_status as string) && (
            <button
              onClick={handleRMA}
              className="px-4 py-2 bg-purple-600 text-white rounded-md text-sm font-medium hover:bg-purple-700 transition-colors"
            >
              Return to Inventory (RMA)
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content - Left Column */}
        <div className="lg:col-span-2 space-y-6">

          {/* Items Table */}
          <div className="bg-white dark:bg-gray-800 shadow rounded-lg overflow-hidden border border-gray-200 dark:border-gray-700">
            <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
              <h2 className="text-lg font-medium text-gray-900 dark:text-white flex items-center gap-2">
                <Package className="w-5 h-5 text-gray-400" />
                Order Items
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                <thead className="bg-gray-50 dark:bg-gray-900/50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Product</th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Price</th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Qty</th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Total</th>
                  </tr>
                </thead>
                <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                  {(typedOrder.items as Array<Record<string, unknown>>)?.map((item: Record<string, unknown>) => (
                    <tr key={item.id as string}>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="ml-4">
                            <div className="text-sm font-medium text-gray-900 dark:text-white">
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
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium text-gray-900 dark:text-white">
                        {formatMoney(((item.unit_price || item.price) as number) * (item.quantity as number))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Financial Summary */}
          <div className="bg-white dark:bg-gray-800 shadow rounded-lg border border-gray-200 dark:border-gray-700 p-6">
            <h2 className="text-lg font-medium text-gray-900 dark:text-white mb-4 flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-gray-400" />
              Financial Summary
            </h2>
            <div className="space-y-3">
              <div className="flex justify-between text-sm text-gray-600 dark:text-gray-400">
                <span>Subtotal</span>
                <span>{formatMoney((typedOrder.subtotal as number) || 0)}</span>
              </div>
              <div className="flex justify-between text-sm text-gray-600 dark:text-gray-400">
                <span>Shipping</span>
                <span>{formatMoney((typedOrder.shipping_fee as number) || 0)}</span>
              </div>
              <div className="flex justify-between text-sm text-gray-600 dark:text-gray-400">
                <span>Tax</span>
                <span>{formatMoney((typedOrder.tax_amount as number) || 0)}</span>
              </div>
              <div className="pt-3 border-t border-gray-200 dark:border-gray-700 flex justify-between font-medium text-gray-900 dark:text-white">
                <span>Total</span>
                <span className="text-lg">{formatMoney((typedOrder.total_amount as number) || 0)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Sidebar - Right Column */}
        <div className="space-y-6">

          {/* Customer Info */}
          <div className="bg-white dark:bg-gray-800 shadow rounded-lg border border-gray-200 dark:border-gray-700 p-6">
            <h2 className="text-lg font-medium text-gray-900 dark:text-white mb-4 flex items-center gap-2">
              <User className="w-5 h-5 text-gray-400" />
              Customer Details
            </h2>
            <div className="space-y-4">
              <div>
                <p className="text-sm font-medium text-gray-900 dark:text-white">{typedOrder.customer_name as string}</p>
                <p className="text-sm text-gray-500">{typedOrder.customer_email as string}</p>
                <p className="text-sm text-gray-500">{typedOrder.customer_phone as string}</p>
              </div>
            </div>
          </div>

          {/* Shipping Info */}
          <div className="bg-white dark:bg-gray-800 shadow rounded-lg border border-gray-200 dark:border-gray-700 p-6">
            <h2 className="text-lg font-medium text-gray-900 dark:text-white mb-4 flex items-center gap-2">
              <MapPin className="w-5 h-5 text-gray-400" />
              Shipping Address
            </h2>
            <div className="text-sm text-gray-600 dark:text-gray-400 space-y-1">
              <p className="font-medium text-gray-900 dark:text-white">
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
          <div className="bg-white dark:bg-gray-800 shadow rounded-lg border border-gray-200 dark:border-gray-700 p-6">
            <h2 className="text-lg font-medium text-gray-900 dark:text-white mb-4 flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-gray-400" />
              Payment Details
            </h2>
            <div className="text-sm space-y-2">
              <div className="flex justify-between">
                <span className="text-gray-500">Method</span>
                <span className="font-medium text-gray-900 dark:text-white uppercase">{(typedOrder.payment_method as string) || 'COD'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Status</span>
                <span className="font-medium text-gray-900 dark:text-white capitalize">{(typedOrder.payment_status as string) || 'Pending'}</span>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}