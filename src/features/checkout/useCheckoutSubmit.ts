"use client";

import { useRef, type Dispatch, type SetStateAction } from "react";
import type { UseFormSetError } from "react-hook-form";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  useCheckoutMutation,
  type CheckoutQuote,
} from "@/features/checkout/queries";
import type { AddressValue } from "@/lib/provinces";
import customerApi from "@/lib/customerApi";
import {
  appendCheckoutAddress,
  buildAddressesPutPayload,
  customerAddressesQueryKey,
  parseCustomerAddressesResponse,
} from "@/lib/customer-addresses";
import {
  mapCheckoutValidationErrors,
  normalizePhone,
  type CheckoutAddressErrors,
} from "@/lib/form-validation";
import { readApiError, type CheckoutFormValues } from "@/lib/auth-storefront-schema";
import { sepayPaymentTokenKey } from "./sepay-payment-token";
import type { CheckoutSubmitValues } from "./checkout-helpers";

export type UseCheckoutSubmitOptions = {
  buySession: string | null;
  salesBlocked: boolean;
  suspensionMessage: string;
  effectivePaymentMethod: string;
  syncing: boolean;
  shipAddress: AddressValue;
  setAddressErrors: Dispatch<SetStateAction<CheckoutAddressErrors>>;
  setFormError: (message: string | null) => void;
  setError: UseFormSetError<CheckoutFormValues>;
  activeQuote: CheckoutQuote | null;
  adoptStaleQuote: (quote: CheckoutQuote) => void;
  markQuoteExpired: () => void;
  idempotencyKey: string;
  couponCode: string;
  signedIn?: boolean;
  customerId?: number | null;
  saveAddressOnSuccess?: boolean;
};

export function useCheckoutSubmit({
  buySession,
  salesBlocked,
  suspensionMessage,
  effectivePaymentMethod,
  syncing,
  shipAddress,
  setAddressErrors,
  setFormError,
  setError,
  activeQuote,
  adoptStaleQuote,
  markQuoteExpired,
  idempotencyKey,
  couponCode,
  signedIn = false,
  customerId = null,
  saveAddressOnSuccess = false,
}: UseCheckoutSubmitOptions) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const checkoutMutation = useCheckoutMutation();
  const submitting = checkoutMutation.isPending;
  const submitInFlightRef = useRef(false);

  const placeOrder = async (
    quote: CheckoutQuote,
    values: CheckoutSubmitValues,
  ) => {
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
        quoteToken: quote.token,
        idempotencyKey,
        buySession: buySession ?? undefined,
      });

      const orderNumber = (res as { data?: { order_number?: string } })?.data
        ?.order_number;

      if (signedIn && saveAddressOnSuccess) {
        try {
          const queryKey = customerAddressesQueryKey(customerId);
          await queryClient.cancelQueries({ queryKey });
          const bookRes = await customerApi.get("/customer/addresses");
          if (!bookRes || bookRes.data === undefined) {
            toast.error("Không thể tải sổ địa chỉ. Địa chỉ mới chưa được lưu.");
          } else {
            const fresh = parseCustomerAddressesResponse(bookRes.data);
            const next = appendCheckoutAddress(fresh, {
              name: values.name,
              phone: values.phone,
              street: shipAddress.street.trim(),
              city: shipAddress.provinceName,
              ward: shipAddress.wardName,
              province_code: shipAddress.provinceCode,
              ward_code: shipAddress.wardCode,
            });
            if (next !== fresh) {
              await customerApi.put(
                "/customer/addresses",
                buildAddressesPutPayload(next),
              );
              queryClient.setQueryData(queryKey, next);
              void queryClient.invalidateQueries({ queryKey, refetchType: "none" });
            }
          }
        } catch (saveErr: unknown) {
          console.error(
            "checkout address save failed",
            readApiError(saveErr).status ?? "network",
          );
          toast.error("Không thể lưu địa chỉ vào sổ địa chỉ. Đơn hàng vẫn được tạo.");
        }
      }

      if (!buySession) {
        localStorage.removeItem("cart_session_id");
      }

      if (effectivePaymentMethod === "banking") {
        const bankHubToken = (
          res as { meta?: { bank_hub_payment_token?: string | null } }
        )?.meta?.bank_hub_payment_token;

        if (!orderNumber || !bankHubToken) {
          setFormError(
            "Không thể khởi tạo thanh toán chuyển khoản. Vui lòng thử lại.",
          );
          return;
        }

        sessionStorage.setItem(sepayPaymentTokenKey(orderNumber), bankHubToken);
        router.push(
          `/checkout/payment?order_number=${encodeURIComponent(orderNumber)}`,
        );
        return;
      }

      router.push(
        `/checkout/success?order_number=${encodeURIComponent(orderNumber ?? "")}`,
      );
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

      if (data?.code === "quote_stale" && data.data) {
        adoptStaleQuote(data.data);
        return;
      }

      // Expired: the shopper must see and accept the new price, never auto-place.
      if (data?.code === "quote_expired") {
        markQuoteExpired();
        return;
      }

      if (data?.code === "tenant_suspended" || data?.code === "subscription_required") {
        setFormError(data.message || suspensionMessage);
        return;
      }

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
            (mappedAny
              ? null
              : "Đặt hàng thất bại. Vui lòng kiểm tra lại thông tin."),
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
    if (syncing || submitting || submitInFlightRef.current) return;

    submitInFlightRef.current = true;
    try {
      setFormError(null);

      const nextAddressErrors: CheckoutAddressErrors = {
        street: shipAddress.street.trim()
          ? undefined
          : "Vui lòng nhập địa chỉ chi tiết.",
        province: shipAddress.provinceCode
          ? undefined
          : "Vui lòng chọn tỉnh/thành.",
        ward: shipAddress.wardCode ? undefined : "Vui lòng chọn phường/xã.",
      };
      setAddressErrors(nextAddressErrors);
      if (
        nextAddressErrors.street ||
        nextAddressErrors.province ||
        nextAddressErrors.ward
      ) {
        return;
      }

      // A quote must already be on screen: submitting never triggers a fresh
      // fetch and then silently places an order at a price the shopper never saw.
      if (!activeQuote) {
        setFormError(
          "Đang tải giá đơn hàng. Vui lòng đợi giá hiển thị rồi xác nhận.",
        );
        return;
      }

      const normalizedPhone = normalizePhone(values.phone);

      await placeOrder(activeQuote, {
        name: values.name.trim(),
        phone: normalizedPhone ?? values.phone.trim(),
        email: values.email.trim() ? values.email.trim() : null,
        notes: values.notes.trim() ? values.notes.trim() : null,
      });
    } finally {
      submitInFlightRef.current = false;
    }
  };

  return { submitting, onValidSubmit };
}
