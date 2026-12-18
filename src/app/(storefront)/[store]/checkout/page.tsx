"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2, ShoppingBag, ShieldCheck, Banknote, Loader2, Landmark } from "lucide-react";
import StoreHeader from "@/components/storefront/StoreHeader";
import { useStorefrontSuspension } from "@/components/storefront/useStorefrontSuspension";
import AddressFields from "@/components/address/AddressFields";
import { CartItemData } from "@/components/storefront/CartDrawer";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import { useCartQuery, useCheckoutMutation, useCheckoutQuoteMutation, type CheckoutQuote } from "@/lib/queries";
import { emptyAddress, type AddressValue } from "@/lib/provinces";
import {
  checkoutSchema,
  readApiError,
  type CheckoutFormValues,
} from "@/lib/auth-storefront-schema";
import {
  mapCheckoutValidationErrors,
  normalizePhone,
  type CheckoutAddressErrors,
} from "@/lib/form-validation";

type CheckoutSubmitValues = {
  name: string;
  phone: string;
  email: string | null;
  notes: string | null;
};

const sepayPaymentTokenKey = (orderNumber: string) => `sepay_payment_token:${orderNumber}`;

const newIdempotencyKey = () =>
  `co_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;

const formatVnd = (dong: number) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(dong);

function CheckoutContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Buy-now navigates here with ?buy_session=..., pointing at a throwaway cart
  // that contains only the selected item (the shopper's cart stays untouched).
  const buySession = searchParams.get("buy_session");

  const cartQuery = useCartQuery(true, buySession ?? undefined);
  const checkoutMutation = useCheckoutMutation();
  const quoteMutation = useCheckoutQuoteMutation();
  const { openForSales, suspended, notice } = useStorefrontSuspension();
  const salesBlocked = !openForSales || suspended;
  const suspensionMessage = notice?.message?.trim() || "Cửa hàng đang tạm dừng nhận đơn.";

  const items: CartItemData[] = unwrapData<{ items?: CartItemData[] }>(cartQuery.data)?.items ?? [];
  const loading = cartQuery.isLoading;
  const submitting = checkoutMutation.isPending;
  // Buy-now seeds the cart with a temporary row so this page paints at once;
  // the row turns real (positive id) when the add-to-cart request settles.
  const syncing = items.some((item) => item.id < 0);

  // The cascading address picker owns its own combobox behavior and stays
  // controlled here; checkoutSchema validates only the delivery text fields.
  const [shipAddress, setShipAddress] = useState<AddressValue>(emptyAddress());
  const [paymentMethod, setPaymentMethod] = useState("cod");
  const [addressErrors, setAddressErrors] = useState<CheckoutAddressErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: { name: "", phone: "", email: "", notes: "" },
    mode: "onTouched",
  });

  // Server-authoritative quote/snapshot. Never trust client-computed totals for
  // display once a quote exists; until then, show a clearly-marked estimate.
  const [quote, setQuote] = useState<CheckoutQuote | null>(null);
  const [couponCode, setCouponCode] = useState("");
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [repriceNotice, setRepriceNotice] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);

  const sepayQuery = useQuery({
    queryKey: ["checkout", "sepay-bank-hub"],
    queryFn: async () => {
      const res = await api.get("/checkout/sepay-bank-hub");
      return (
        unwrapData<{ available?: boolean }>(res.data) ?? { available: false }
      );
    },
    staleTime: 5 * 60 * 1000,
  });
  const sepayAvailable = sepayQuery.data?.available === true;
  // Banking can only be selected while the bank hub reports it as available.
  const effectivePaymentMethod =
    sepayAvailable && paymentMethod === "banking" ? "banking" : "cod";

  const subtotal = items.reduce(
    (acc, item) => acc + Number(item.variant?.price || 0) * item.quantity,
    0
  );

  const shippingFee = 0; // Currently free shipping
  const total = subtotal + shippingFee;

  // Fetch the live quote whenever the real cart is ready or the coupon changes,
  // so the shopper sees server-authoritative totals before ever submitting.
  const cartReady = !loading && !syncing && items.length > 0;

  useEffect(() => {
    if (!cartReady || salesBlocked) return;

    let cancelled = false;
    const sessionId = buySession || localStorage.getItem("cart_session_id") || "";
    if (!sessionId) return;

    (async () => {
      try {
        const fresh = (await quoteMutation.mutateAsync({
          session_id: sessionId,
          coupon_code: couponCode.trim() || null,
        })) as CheckoutQuote;

        if (!cancelled) {
          setQuote(fresh);
          setQuoteError(null);
        }
      } catch (err: unknown) {
        if (cancelled) return;
        const data = readApiError(err);
        setQuoteError(data.message || "Không thể tính giá đơn hàng.");
        setQuote(null);
      }
    })();

    return () => {
      cancelled = true;
    };
    // Re-quote when the cart, coupon, or session changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartReady, couponCode, buySession, salesBlocked]);

  const activeQuote = salesBlocked ? null : quote;
  const activeQuoteError = salesBlocked ? suspensionMessage : quoteError;

  const placeOrder = async (activeQuote: CheckoutQuote, values: CheckoutSubmitValues) => {
    if (salesBlocked) {
      setFormError(suspensionMessage);
      return;
    }
    const sessionId = buySession || localStorage.getItem("cart_session_id") || "";

    try {
      const res = await checkoutMutation.mutateAsync({
        session_id: sessionId,
        customer_name: values.name,
        customer_phone: values.phone,
        customer_email: values.email,
        shipping_address: {
          address: shipAddress.street.trim(),
          city: shipAddress.provinceName,
          ward: shipAddress.wardName,
          province_code: shipAddress.provinceCode,
          ward_code: shipAddress.wardCode,
        },
        payment_method: effectivePaymentMethod,
        notes: values.notes,
        // Submit exactly the coupon the shown quote was priced with.
        couponCode: couponCode.trim() || null,
        quoteToken: activeQuote.token,
        idempotencyKey,
        buySession: buySession ?? undefined,
      });

      const orderNumber = (res as { data?: { order_number?: string } })?.data?.order_number;

      if (!buySession) {
        localStorage.removeItem("cart_session_id");
      }

      if (effectivePaymentMethod === "banking") {
        const bankHubToken = (
          res as { meta?: { bank_hub_payment_token?: string | null } }
        )?.meta?.bank_hub_payment_token;

        if (!orderNumber || !bankHubToken) {
          setFormError("Không thể khởi tạo thanh toán chuyển khoản. Vui lòng thử lại.");
          return;
        }

        sessionStorage.setItem(sepayPaymentTokenKey(orderNumber), bankHubToken);
        router.push(`/checkout/payment?order_number=${encodeURIComponent(orderNumber)}`);
        return;
      }

      router.push(`/checkout/success?order_number=${encodeURIComponent(orderNumber ?? "")}`);
    } catch (err: unknown) {
      const data = (err as {
        response?: {
          data?: {
            code?: string;
            message?: string;
            data?: CheckoutQuote;
            errors?: Record<string, string[]>;
          };
        };
      }).response?.data;

      // Repriced: adopt the fresh server quote and require explicit confirmation.
      if (data?.code === "quote_stale" && data.data) {
        setQuote(data.data);
        setRepriceNotice(
          "Giá hoặc khuyến mãi vừa thay đổi. Vui lòng kiểm tra lại tổng tiền và bấm xác nhận lần nữa.",
        );
        setIdempotencyKey(newIdempotencyKey());
        return;
      }

      // Expired: the shopper must see and accept the new price, never auto-place.
      if (data?.code === "quote_expired") {
        setQuote(null);
        setRepriceNotice("Phiên giá đã hết hạn. Đang tải lại giá mới — vui lòng xác nhận lại.");
        setIdempotencyKey(newIdempotencyKey());
        return;
      }

      if (data?.code === "tenant_suspended") {
        setFormError(data.message || suspensionMessage);
        return;
      }

      // Laravel 422: map nested keys back onto the fields and keep entered values.
      if (data?.errors) {
        const mapped = mapCheckoutValidationErrors(data.errors);
        let mappedAny = false;

        if (mapped.fields.name) {
          setError("name", { type: "server", message: mapped.fields.name });
          mappedAny = true;
        }
        if (mapped.fields.phone) {
          setError("phone", { type: "server", message: mapped.fields.phone });
          mappedAny = true;
        }
        if (mapped.fields.email) {
          setError("email", { type: "server", message: mapped.fields.email });
          mappedAny = true;
        }
        if (mapped.fields.notes) {
          setError("notes", { type: "server", message: mapped.fields.notes });
          mappedAny = true;
        }
        if (mapped.address.street || mapped.address.province || mapped.address.ward) {
          setAddressErrors((prev) => ({ ...prev, ...mapped.address }));
          mappedAny = true;
        }

        setFormError(
          mapped.unmapped[0] ??
            data.message ??
            (mappedAny ? null : "Đặt hàng thất bại. Vui lòng kiểm tra lại thông tin."),
        );
        return;
      }

      setFormError(data?.message || "Đặt hàng thất bại. Vui lòng thử lại.");
    }
  };

  const onValidSubmit = async (values: CheckoutFormValues) => {
    if (salesBlocked) {
      setFormError(suspensionMessage);
      return;
    }
    // Wait for the buy-now cart to exist on the server (Enter can submit the
    // form even while the button below is disabled).
    if (syncing || submitting) return;

    setFormError(null);

    const nextAddressErrors: CheckoutAddressErrors = {
      street: shipAddress.street.trim() ? undefined : "Vui lòng nhập địa chỉ chi tiết.",
      province: shipAddress.provinceCode ? undefined : "Vui lòng chọn tỉnh/thành.",
      ward: shipAddress.wardCode ? undefined : "Vui lòng chọn phường/xã.",
    };
    setAddressErrors(nextAddressErrors);
    if (nextAddressErrors.street || nextAddressErrors.province || nextAddressErrors.ward) {
      return;
    }

    // A quote must already be on screen: submitting never triggers a fresh
    // fetch and then silently places an order at a price the shopper never saw.
    if (!activeQuote) {
      setFormError("Đang tải giá đơn hàng. Vui lòng đợi giá hiển thị rồi xác nhận.");
      return;
    }

    // Leading zeros are preserved by the normalized digits the server stores.
    const normalizedPhone = normalizePhone(values.phone);

    await placeOrder(activeQuote, {
      name: values.name.trim(),
      phone: normalizedPhone ?? values.phone.trim(),
      email: values.email.trim() ? values.email.trim() : null,
      notes: values.notes.trim() ? values.notes.trim() : null,
    });
  };

  const refreshQuote = async () => {
    if (salesBlocked) {
      setQuote(null);
      setQuoteError(suspensionMessage);
      return;
    }
    const sessionId = buySession || localStorage.getItem("cart_session_id") || "";

    try {
      const fresh = (await quoteMutation.mutateAsync({
        session_id: sessionId,
        coupon_code: couponCode.trim() || null,
      })) as CheckoutQuote;
      setQuote(fresh);
      setQuoteError(null);
    } catch (err: unknown) {
      const data = readApiError(err);
      const response = (err as {
        response?: { status?: number; data?: { code?: string; message?: string } };
      })?.response;
      const blocked =
        response?.status === 423 || response?.data?.code === "tenant_suspended";
      setQuoteError(
        blocked
          ? response?.data?.message || suspensionMessage
          : data.message || "Không thể tính giá. Vui lòng kiểm tra mã giảm giá.",
      );
      setQuote(null);
    }
  };

  if (loading) {
    return (
      <div className="sf-canvas min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-tenant-foreground animate-spin" />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="sf-canvas min-h-screen flex flex-col items-center justify-center p-6 text-center">
        <ShoppingBag className="w-12 h-12 text-tenant-foreground/30 mb-3" />
        <h2 className="text-xl font-bold text-tenant-foreground">Giỏ hàng của bạn đang trống</h2>
        <p className="text-sm sf-muted mt-1 mb-6 max-sm:text-base">Không có sản phẩm nào để tiến hành thanh toán.</p>
        <Link href="/" className="px-6 py-2.5 max-sm:min-h-12 max-sm:inline-flex max-sm:items-center max-sm:text-base bg-tenant-primary text-tenant-primary-foreground rounded-xl font-medium hover:bg-tenant-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-surface">
          Về trang chủ mua sắm
        </Link>
      </div>
    );
  }

  return (
    <div className="sf-canvas min-h-screen flex flex-col">
      <StoreHeader />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 max-sm:py-6">
        <div className="flex items-center gap-2 text-xs sf-muted mb-6 max-sm:text-sm">
          <Link
            href="/cart"
            className="text-tenant-foreground hover:underline underline-offset-2 flex items-center gap-1 rounded max-sm:min-h-11 max-sm:inline-flex max-sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Quay lại giỏ hàng
          </Link>
          <span>/</span>
          <span className="text-tenant-foreground font-medium">Thanh toán</span>
        </div>

        {salesBlocked ? (
          <div
            role="alert"
            data-testid="checkout-suspended"
            className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950 max-sm:text-base"
          >
            <p className="font-semibold">{suspensionMessage}</p>
            <p className="mt-1 text-xs text-amber-900 max-sm:text-sm">
              Thao tác thanh toán đang tạm khóa; giỏ hàng của bạn vẫn được giữ nguyên.
            </p>
          </div>
        ) : null}

        <form onSubmit={handleSubmit(onValidSubmit)} noValidate className="grid grid-cols-1 lg:grid-cols-12 gap-8 max-sm:gap-6">
          {/* Shipping and Payment Info */}
          <div className="lg:col-span-7 space-y-6">
            {/* Customer Info Card */}
            <div className="bg-tenant-surface rounded-3xl border border-tenant-foreground/10 shadow-sm p-6 sm:p-8 max-sm:p-4 space-y-4 max-sm:space-y-5">
              <h2 className="text-lg font-bold text-tenant-foreground">1. Thông tin giao hàng</h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-sm:gap-5">
                <div className="space-y-1.5">
                  <label htmlFor="checkout-name" className="text-xs font-semibold text-tenant-foreground max-sm:text-sm">
                    Họ và tên <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="checkout-name"
                    type="text"
                    autoComplete="name"
                    placeholder="Nguyễn Văn A"
                    aria-required="true"
                    aria-invalid={errors.name ? true : undefined}
                    aria-describedby={errors.name ? "checkout-name-error" : undefined}
                    className="w-full px-4 py-2.5 max-sm:min-h-12 max-sm:text-base text-sm bg-tenant-background rounded-xl border border-tenant-foreground/10 text-tenant-foreground placeholder:text-tenant-foreground/50 focus:bg-tenant-surface focus:border-tenant-primary outline-none focus:ring-2 focus:ring-tenant-primary/20"
                    {...register("name")}
                  />
                  {errors.name ? (
                    <p id="checkout-name-error" role="alert" className="text-xs text-rose-600 max-sm:text-sm">
                      {errors.name.message}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="checkout-phone" className="text-xs font-semibold text-tenant-foreground max-sm:text-sm">
                    Số điện thoại <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="checkout-phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="0912345678"
                    aria-required="true"
                    aria-invalid={errors.phone ? true : undefined}
                    aria-describedby={errors.phone ? "checkout-phone-error" : undefined}
                    className="w-full px-4 py-2.5 max-sm:min-h-12 max-sm:text-base text-sm bg-tenant-background rounded-xl border border-tenant-foreground/10 text-tenant-foreground placeholder:text-tenant-foreground/50 focus:bg-tenant-surface focus:border-tenant-primary outline-none focus:ring-2 focus:ring-tenant-primary/20"
                    {...register("phone")}
                  />
                  {errors.phone ? (
                    <p id="checkout-phone-error" role="alert" className="text-xs text-rose-600 max-sm:text-sm">
                      {errors.phone.message}
                    </p>
                  ) : null}
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label htmlFor="checkout-email" className="text-xs font-semibold text-tenant-foreground max-sm:text-sm">
                    Email (để nhận hóa đơn)
                  </label>
                  <input
                    id="checkout-email"
                    type="email"
                    autoComplete="email"
                    placeholder="example@gmail.com"
                    aria-invalid={errors.email ? true : undefined}
                    aria-describedby={errors.email ? "checkout-email-error" : undefined}
                    className="w-full px-4 py-2.5 max-sm:min-h-12 max-sm:text-base text-sm bg-tenant-background rounded-xl border border-tenant-foreground/10 text-tenant-foreground placeholder:text-tenant-foreground/50 focus:bg-tenant-surface focus:border-tenant-primary outline-none focus:ring-2 focus:ring-tenant-primary/20"
                    {...register("email")}
                  />
                  {errors.email ? (
                    <p id="checkout-email-error" role="alert" className="text-xs text-rose-600 max-sm:text-sm">
                      {errors.email.message}
                    </p>
                  ) : null}
                </div>

                <div className="sm:col-span-2">
                  <AddressFields
                    value={shipAddress}
                    onChange={(next) => {
                      setShipAddress(next);
                      setAddressErrors({});
                    }}
                    required
                    storefront
                    streetPlaceholder="Số nhà, tên đường..."
                    errors={addressErrors}
                  />
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label htmlFor="checkout-notes" className="text-xs font-semibold text-tenant-foreground max-sm:text-sm">
                    Ghi chú đơn hàng
                  </label>
                  <textarea
                    id="checkout-notes"
                    rows={2}
                    placeholder="Giao hàng trong giờ hành chính..."
                    aria-invalid={errors.notes ? true : undefined}
                    aria-describedby={errors.notes ? "checkout-notes-error" : undefined}
                    className="w-full px-4 py-2 max-sm:py-3 max-sm:text-base text-sm bg-tenant-background rounded-xl border border-tenant-foreground/10 text-tenant-foreground placeholder:text-tenant-foreground/50 focus:bg-tenant-surface focus:border-tenant-primary outline-none focus:ring-2 focus:ring-tenant-primary/20"
                    {...register("notes")}
                  />
                  {errors.notes ? (
                    <p id="checkout-notes-error" role="alert" className="text-xs text-rose-600 max-sm:text-sm">
                      {errors.notes.message}
                    </p>
                  ) : null}
                </div>
              </div>
            </div>

            {/* Payment Method Card */}
            <div className="bg-tenant-surface rounded-3xl border border-tenant-foreground/10 shadow-sm p-6 sm:p-8 max-sm:p-4 space-y-4 max-sm:space-y-5">
              <h2 className="text-lg font-bold text-tenant-foreground">2. Phương thức thanh toán</h2>

              <div className="space-y-3">
                <label
                  onClick={() => setPaymentMethod("cod")}
                  className={`flex items-center justify-between gap-3 p-4 max-sm:min-h-12 rounded-2xl border cursor-pointer transition-all ${
                    paymentMethod === "cod"
                      ? "border-tenant-primary bg-tenant-background ring-2 ring-tenant-primary/30"
                      : "border-tenant-foreground/10 hover:border-tenant-foreground/25"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Banknote className="w-5 h-5 shrink-0 text-tenant-foreground" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-tenant-foreground max-sm:text-base">Thanh toán khi nhận hàng (COD)</p>
                      <p className="text-xs sf-muted max-sm:text-sm">Khách trả tiền mặt cho shipper khi nhận hàng</p>
                    </div>
                  </div>
                  <input
                    type="radio"
                    name="payment"
                    checked={paymentMethod === "cod"}
                    onChange={() => setPaymentMethod("cod")}
                    className="shrink-0 accent-tenant-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary"
                  />
                </label>

                {sepayAvailable && (
                  <label
                    onClick={() => setPaymentMethod("banking")}
                    className={`flex items-center justify-between gap-3 p-4 max-sm:min-h-12 rounded-2xl border cursor-pointer transition-all ${
                      paymentMethod === "banking"
                        ? "border-tenant-primary bg-tenant-background ring-2 ring-tenant-primary/30"
                        : "border-tenant-foreground/10 hover:border-tenant-foreground/25"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="w-8 h-8 shrink-0 rounded-lg bg-tenant-primary text-tenant-primary-foreground flex items-center justify-center">
                        <Landmark className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-tenant-foreground max-sm:text-base">Chuyển khoản ngân hàng (SePay)</p>
                        <p className="text-xs sf-muted max-sm:text-sm">Quét mã VietQR hoặc chuyển khoản đúng nội dung</p>
                      </div>
                    </div>
                    <input
                      type="radio"
                      name="payment"
                      checked={paymentMethod === "banking"}
                      onChange={() => setPaymentMethod("banking")}
                      className="shrink-0 accent-tenant-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary"
                    />
                  </label>
                )}
              </div>
            </div>
          </div>

          {/* Order Summary & Submit */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-tenant-surface rounded-3xl border border-tenant-foreground/10 shadow-sm p-6 sm:p-8 max-sm:p-4 space-y-6 sticky top-24">
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-tenant-foreground">Đơn hàng ({items.length} mặt hàng)</h2>
                {syncing && (
                  <p className="flex items-center gap-1.5 text-xs sf-muted max-sm:text-sm" role="status">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-tenant-foreground" />
                    Đang cập nhật giá từ cửa hàng...
                  </p>
                )}
              </div>

              <div className="divide-y divide-tenant-foreground/10 max-h-60 overflow-y-auto pr-1 space-y-3">
                {items.map((item) => (
                  <div key={item.id} className="pt-3 flex gap-3 items-center">
                    <div className="relative w-12 h-12 shrink-0">
                      <Image
                        src={
                          item.variant?.product?.thumbnail?.media?.url ||
                          "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=100"
                        }
                        alt={item.variant?.product?.name || "Product"}
                        fill
                        className="rounded-xl object-cover bg-tenant-background border border-tenant-foreground/10"
                      />
                    </div>
                    <div className="flex-1 min-w-0 text-xs">
                      <p className="font-semibold text-tenant-foreground truncate max-sm:text-base">{item.variant?.product?.name}</p>
                      <p className="sf-muted max-sm:text-sm">
                        SL: {item.quantity} x{" "}
                        {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(
                          Number(item.variant?.price || 0)
                        )}
                      </p>
                    </div>
                    <div className="font-bold text-xs text-tenant-foreground shrink-0 max-sm:text-base">
                      {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(
                        Number(item.variant?.price || 0) * item.quantity
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-3 text-sm divide-y divide-tenant-foreground/10 pt-4 border-t border-tenant-foreground/10 max-sm:text-base">
                <div className="flex justify-between sf-muted pt-4">
                  <span>Tạm tính</span>
                  <span className="font-semibold text-tenant-foreground">
                    {formatVnd(activeQuote?.subtotal_dong ?? Math.round(subtotal))}
                  </span>
                </div>

                {activeQuote && activeQuote.discount_dong > 0 && (
                  <div className="flex justify-between sf-muted pt-3">
                    <span>Giảm giá {activeQuote.discount ? `(${activeQuote.discount.code})` : ""}</span>
                    <span className="font-semibold text-emerald-600">
                      −{formatVnd(activeQuote.discount_dong)}
                    </span>
                  </div>
                )}

                <div className="flex justify-between sf-muted pt-3">
                  <span>Vận chuyển</span>
                  <span className="text-emerald-600 font-semibold">
                    {activeQuote ? (activeQuote.shipping_dong === 0 ? "Miễn phí" : formatVnd(activeQuote.shipping_dong)) : "Miễn phí"}
                  </span>
                </div>

                <div className="flex justify-between text-base font-bold text-tenant-foreground pt-4 max-sm:flex-wrap max-sm:gap-x-3">
                  <span>Tổng thanh toán</span>
                  <span className="text-2xl text-tenant-foreground">
                    {formatVnd(activeQuote?.grand_total_dong ?? Math.round(total))}
                  </span>
                </div>

                {activeQuote && (
                  <p className="text-[11px] sf-muted pt-1 break-words max-sm:text-xs" data-testid="checkout-seller">
                    Người bán: <strong className="text-tenant-foreground">{activeQuote.seller.name}</strong>
                    {" · "}Chính sách vận chuyển: {activeQuote.shipping_policy.label}
                    {" · "}Thuế:{" "}
                    {activeQuote.tax_profile.status === "unconfigured"
                      ? "chưa cấu hình"
                      : activeQuote.tax_profile.status}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold text-tenant-foreground max-sm:text-sm">Mã giảm giá</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponCode}
                    onChange={(e) => {
                      setCouponCode(e.target.value.toUpperCase());
                      // Applying a code changes the price, so the previous quote is stale.
                      setQuote(null);
                    }}
                    placeholder="VD: SAVE10"
                    className="min-w-0 flex-1 px-3 py-2 max-sm:min-h-12 max-sm:text-base text-sm bg-tenant-background rounded-xl border border-tenant-foreground/10 text-tenant-foreground placeholder:text-tenant-foreground/50 focus:bg-tenant-surface focus:border-tenant-primary outline-none focus:ring-2 focus:ring-tenant-primary/20"
                  />
                  <button
                    type="button"
                    onClick={() => void refreshQuote()}
                    disabled={quoteMutation.isPending || syncing || salesBlocked}
                    className="shrink-0 px-4 py-2 max-sm:min-h-12 max-sm:px-5 max-sm:text-sm text-xs font-semibold rounded-xl border border-tenant-foreground/10 text-tenant-foreground hover:bg-tenant-background disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary"
                  >
                    Áp dụng
                  </button>
                </div>
                {activeQuoteError && (
                  <p role="alert" className="text-xs text-rose-600 max-sm:text-sm">
                    {activeQuoteError}
                  </p>
                )}
                {repriceNotice && (
                  <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 max-sm:text-sm" data-testid="checkout-reprice">
                    {repriceNotice}
                  </p>
                )}
              </div>

              {formError ? (
                <p role="alert" className="text-xs text-rose-600 max-sm:text-sm" data-testid="checkout-form-error">
                  {formError}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={submitting || syncing || !activeQuote}
                className="w-full py-4 max-sm:min-h-14 bg-tenant-primary text-tenant-primary-foreground font-bold rounded-2xl hover:bg-tenant-primary/90 transition-colors shadow-lg flex items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-surface"
              >
                {salesBlocked ? (
                  "Cửa hàng tạm dừng nhận đơn"
                ) : submitting || syncing || !activeQuote ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <>
                    <CheckCircle2 className="w-5 h-5" />
                    Hoàn tất đặt hàng
                  </>
                )}
              </button>

              {!activeQuote && !activeQuoteError && (
                <p role="status" className="text-[11px] text-center sf-muted max-sm:text-xs">
                  Đang tải giá chính thức từ cửa hàng…
                </p>
              )}
              {activeQuoteError && (
                <p role="alert" className="text-[11px] text-center text-rose-600 max-sm:text-xs">
                  {activeQuoteError}
                </p>
              )}

              <p className="text-[11px] text-center sf-muted flex items-center justify-center gap-1 max-sm:text-xs">
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                Bảo mật thông tin thanh toán 100%
              </p>
            </div>
          </div>
        </form>
      </main>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="sf-canvas min-h-screen flex items-center justify-center">
          <Loader2 className="w-8 h-8 text-tenant-foreground animate-spin" />
        </div>
      }
    >
      <CheckoutContent />
    </Suspense>
  );
}
