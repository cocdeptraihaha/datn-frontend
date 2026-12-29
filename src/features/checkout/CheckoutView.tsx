"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Loader2, ShoppingBag } from "lucide-react";
import StoreHeader from "@/components/storefront/StoreHeader";
import { useCustomerAuth } from "@/components/storefront/CustomerAuthProvider";
import { useStorefrontSuspension } from "@/components/storefront/useStorefrontSuspension";
import api from "@/lib/api";
import customerApi from "@/lib/customerApi";
import { unwrapData } from "@/lib/apiEnvelope";
import {
  addressToValue,
  customerAddressesQueryKey,
  parseCustomerAddressesResponse,
  parseLegacyAddress,
} from "@/lib/customer-addresses";
import { useCartQuery } from "@/features/cart/queries";
import { cartSubtotal } from "@/features/storefront/cart/cart-math";
import type { CartItemData } from "@/features/storefront/cart/cart-types";
import { emptyAddress, type AddressValue } from "@/lib/provinces";
import {
  checkoutSchema,
  type CheckoutFormValues,
} from "@/lib/auth-storefront-schema";
import { isValidEmail, normalizePhone, type CheckoutAddressErrors } from "@/lib/form-validation";
import { useCheckoutQuote } from "./useCheckoutQuote";
import { useCheckoutSubmit } from "./useCheckoutSubmit";
import ShippingSection from "./ShippingSection";
import PaymentMethodSection from "./PaymentMethodSection";
import CheckoutSummarySection from "./CheckoutSummarySection";

export default function CheckoutView() {
  const searchParams = useSearchParams();
  const buySession = searchParams.get("buy_session");

  const cartQuery = useCartQuery(true, buySession ?? undefined);
  const { openForSales, suspended, notice } = useStorefrontSuspension();
  const salesBlocked = !openForSales || suspended;
  const suspensionMessage =
    notice?.message?.trim() || "Cửa hàng đang tạm dừng nhận đơn.";

  const items: CartItemData[] =
    unwrapData<{ items?: CartItemData[] }>(cartQuery.data)?.items ?? [];
  const loading = cartQuery.isLoading;
  const syncing = Boolean(cartQuery.syncingQuantity) || items.some((item) => item.id < 0);

  const { account, customer } = useCustomerAuth();
  const signedIn = Boolean(customer);
  const [shipAddress, setShipAddress] = useState<AddressValue>(emptyAddress());
  const [paymentMethod, setPaymentMethod] = useState("cod");
  const [addressErrors, setAddressErrors] = useState<CheckoutAddressErrors>(
    {},
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [selectedSavedAddressId, setSelectedSavedAddressId] = useState("");
  const [saveAddressOnSuccess, setSaveAddressOnSuccess] = useState(false);
  const addressTouchedRef = useRef(false);

  const {
    register,
    handleSubmit,
    setError,
    setValue,
    getValues,
    formState: { errors, dirtyFields },
  } = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: { name: "", phone: "", email: "", notes: "" },
    mode: "onTouched",
  });

  const savedAddressesQuery = useQuery({
    queryKey: customerAddressesQueryKey(customer?.id),
    queryFn: async () => {
      const res = await customerApi.get("/customer/addresses");
      return parseCustomerAddressesResponse(res?.data, {
        name: customer?.name ?? "",
        phone: customer?.phone ?? "",
      });
    },
    enabled: signedIn,
    retry: false,
  });

  const legacySavedAddresses = useMemo(() => {
    if (!customer) return [];
    const parsed = parseLegacyAddress(customer.default_address, {
      name: customer.name,
      phone: customer.phone ?? "",
    });
    return parsed ? [parsed] : [];
  }, [customer]);
  const savedAddresses = savedAddressesQuery.data ?? legacySavedAddresses;
  const defaultSavedAddress =
    savedAddresses.find((item) => item.is_default) ?? savedAddresses[0] ?? null;

  const subtotal = cartSubtotal(items);
  const shippingFee = 0;
  const total = subtotal + shippingFee;
  const cartReady = !loading && !syncing && items.length > 0;

  const quoteState = useCheckoutQuote({
    cartReady,
    cartKey: JSON.stringify(items.map((item) => [item.id, item.quantity, item.variant?.price])),
    customerKey: String(customer?.id ?? "guest"),
    salesBlocked,
    buySession,
    suspensionMessage,
    readContact: () => {
      const email = getValues("email").trim();
      const phone = normalizePhone(getValues("phone"));
      return isValidEmail(email) && phone
        ? { customer_email: email, customer_phone: phone }
        : {};
    },
  });

  const sepayQuery = useQuery({
    queryKey: ["checkout", "sepay-bank-hub"],
    queryFn: async () => {
      const res = await api.get("/checkout/sepay-bank-hub");
      return unwrapData<{ available?: boolean }>(res.data) ?? { available: false };
    },
    staleTime: 5 * 60 * 1000,
  });
  const sepayAvailable = sepayQuery.data?.available === true;
  // Banking can only be selected while the bank hub reports it as available.
  const effectivePaymentMethod =
    sepayAvailable && paymentMethod === "banking" ? "banking" : "cod";

  useEffect(() => {
    if (!customer) return;
    if (account?.email && !dirtyFields.email) {
      setValue("email", account.email, { shouldDirty: false });
    }
    if (selectedSavedAddressId || !defaultSavedAddress) return;
    if (defaultSavedAddress.name && !dirtyFields.name) {
      setValue("name", defaultSavedAddress.name, { shouldDirty: false });
    }
    if (defaultSavedAddress.phone && !dirtyFields.phone) {
      setValue("phone", defaultSavedAddress.phone, { shouldDirty: false });
    }
    if (!addressTouchedRef.current) {
      setShipAddress(addressToValue(defaultSavedAddress));
      setAddressErrors({});
    }
  }, [
    customer,
    account?.email,
    defaultSavedAddress,
    selectedSavedAddressId,
    dirtyFields.name,
    dirtyFields.phone,
    dirtyFields.email,
    setValue,
  ]);

  const { submitting, onValidSubmit } = useCheckoutSubmit({
    buySession,
    salesBlocked,
    suspensionMessage,
    effectivePaymentMethod,
    syncing,
    shipAddress,
    setAddressErrors,
    setFormError,
    setError,
    activeQuote: quoteState.activeQuote,
    adoptStaleQuote: quoteState.adoptStaleQuote,
    markQuoteExpired: quoteState.markQuoteExpired,
    idempotencyKey: quoteState.idempotencyKey,
    couponCode: quoteState.appliedCouponCode ?? "",
    signedIn,
    customerId: customer?.id ?? null,
    saveAddressOnSuccess,
  });

  const handleAddressChange = (next: AddressValue) => {
    addressTouchedRef.current = true;
    setShipAddress(next);
    setAddressErrors({});
  };

  const handleSelectSavedAddress = (id: string) => {
    const item = savedAddresses.find((address) => address.id === id);
    if (!item) return;
    setSelectedSavedAddressId(id);
    setValue("name", item.name, { shouldDirty: true });
    setValue("phone", item.phone, { shouldDirty: true });
    addressTouchedRef.current = true;
    setShipAddress(addressToValue(item));
    setAddressErrors({});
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
        <h2 className="text-xl font-bold text-tenant-foreground">
          Giỏ hàng của bạn đang trống
        </h2>
        <p className="text-sm sf-muted mt-1 mb-6 max-sm:text-base">
          Không có sản phẩm nào để tiến hành thanh toán.
        </p>
        <Link
          href="/"
          className="px-6 py-2.5 max-sm:min-h-12 max-sm:inline-flex max-sm:items-center max-sm:text-base bg-tenant-primary text-tenant-primary-foreground rounded-xl font-medium hover:bg-tenant-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-surface"
        >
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
              Thao tác thanh toán đang tạm khóa; giỏ hàng của bạn vẫn được giữ
              nguyên.
            </p>
          </div>
        ) : null}

        <form
          onSubmit={handleSubmit(onValidSubmit)}
          noValidate
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 max-sm:gap-6"
        >
          <div className="lg:col-span-7 space-y-6">
            <ShippingSection
              register={register}
              errors={errors}
              addressValue={shipAddress}
              onAddressChange={handleAddressChange}
              addressErrors={addressErrors}
              signedIn={signedIn}
              savedAddresses={savedAddresses}
              selectedSavedAddressId={
                selectedSavedAddressId || defaultSavedAddress?.id || ""
              }
              onSelectSavedAddress={handleSelectSavedAddress}
              saveAddressOnSuccess={saveAddressOnSuccess}
              onSaveAddressOnSuccessChange={setSaveAddressOnSuccess}
            />
            <PaymentMethodSection
              paymentMethod={paymentMethod}
              onSelect={setPaymentMethod}
              sepayAvailable={sepayAvailable}
            />
          </div>

          <CheckoutSummarySection
            items={items}
            syncing={syncing}
            subtotal={subtotal}
            total={total}
            activeQuote={quoteState.activeQuote}
            activeQuoteError={quoteState.activeQuoteError}
            repriceNotice={quoteState.repriceNotice}
            formError={formError}
            salesBlocked={salesBlocked}
            submitting={submitting}
            quotePending={quoteState.quotePending}
            couponCode={quoteState.couponCode}
            onCouponChange={quoteState.setCouponInput}
            onApplyCoupon={() => void quoteState.refreshQuote()}
            onUseRecommendation={(code) => void quoteState.refreshQuote(code)}
          />
        </form>
      </main>
    </div>
  );
}
