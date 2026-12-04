"use client";

import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import { queryKeys } from "@/lib/queries";
import { useAccessToken } from "@/lib/useAccessToken";
import {
  AuthShell,
  AuthCard,
  AuthHeading,
  AuthField,
  PrimaryButton,
  inputClass,
} from "@/components/auth/auth-ui";
import {
  CREATE_STORE_FIELD_MAP,
  createStoreSchema,
  mapLaravelErrors,
  readApiError,
  type CreateStoreFormValues,
} from "@/lib/auth-storefront-schema";

/** Lowercase, strip diacritics and collapse anything non-alphanumeric. */
const slugifyStoreName = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

export default function CreateStorePage() {
  const router = useRouter();
  const token = useAccessToken();

  const {
    register,
    handleSubmit,
    setValue,
    control,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<CreateStoreFormValues>({
    resolver: zodResolver(createStoreSchema),
    defaultValues: { store_name: "", domain: "" },
    mode: "onTouched",
  });

  const domain = useWatch({ control, name: "domain" }) ?? "";

  // Only logged-in accounts with a live plan may open this page.
  const subscriptionQuery = useQuery({
    queryKey: queryKeys.subscriptionState,
    queryFn: async () =>
      unwrapData<{ can_create_store?: boolean }>((await api.get("/subscription")).data),
    enabled: Boolean(token),
  });
  const checking = !token || subscriptionQuery.isLoading;

  useEffect(() => {
    if (token) return;
    toast.error("Vui lòng đăng nhập trước");
    router.replace("/auth/login");
  }, [token, router]);

  useEffect(() => {
    if (subscriptionQuery.data?.can_create_store === false) {
      toast.info("Vui lòng chọn gói cước trước khi tạo cửa hàng.");
      router.replace("/subscription");
    }
  }, [subscriptionQuery.data, router]);

  useEffect(() => {
    if (!subscriptionQuery.isError) return;
    const status = (subscriptionQuery.error as { response?: { status?: number } }).response?.status;
    if (status !== 401) return;
    localStorage.removeItem("access_token");
    toast.error("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
    router.replace("/auth/login");
    // Không kiểm tra được vì lỗi khác thì để lần submit xử lý tiếp.
  }, [subscriptionQuery.isError, subscriptionQuery.error, router]);

  // Typing a store name keeps the subdomain in sync, as before.
  const { onChange: onStoreNameChange, ...storeNameField } = register("store_name");
  const { onChange: onDomainChange, ...domainField } = register("domain");

  const onSubmit = async (values: CreateStoreFormValues) => {
    if (!token) return;

    try {
      await api.post("/auth/stores", {
        store_id: values.domain,
        domain: values.domain,
        store_name: values.store_name.trim(),
      });

      toast.success("Cửa hàng đã được tạo thành công!");

      // Admin merchant chạy trên domain gốc, cùng origin với trang này.
      router.push("/admin");
    } catch (error: unknown) {
      const info = readApiError(error);

      // Server chặn khi tài khoản chưa có gói cước còn hiệu lực.
      if (info.status === 402) {
        toast.error("Vui lòng chọn gói cước trước khi tạo cửa hàng.");
        router.replace("/subscription");
        return;
      }

      const mapped = mapLaravelErrors(info.errors, CREATE_STORE_FIELD_MAP);

      // A duplicate subdomain is the common 422 here; show it on the field.
      mapped.fields.forEach((field) => {
        setError(field.path as keyof CreateStoreFormValues, {
          type: "server",
          message: field.message,
        });
      });
      if (mapped.fields.length > 0) {
        setFocus(mapped.fields[0].path as keyof CreateStoreFormValues);
        toast.error("Tên miền này đã có người sử dụng. Vui lòng chọn tên khác.");
        return;
      }

      toast.error(
        info.message || mapped.unmapped[0] || "Đã có lỗi xảy ra khi tạo cửa hàng.",
      );
    }
  };

  if (checking) {
    return (
      <AuthShell>
        <AuthCard>
          <div className="flex flex-col items-center gap-4 py-16 text-center">
            <Loader2 className="h-6 w-6 animate-spin text-ml-ink" />
            <p className="text-sm text-ml-slate">Đang kiểm tra gói cước của bạn…</p>
          </div>
        </AuthCard>
      </AuthShell>
    );
  }

  if (!token) return null;

  return (
    <AuthShell>
      <AuthCard>
        <AuthHeading
          title="Thiết lập cửa hàng của bạn"
          subtitle="Chỉ cần vài giây để đưa sản phẩm của bạn lên internet."
        />

        <form className="mt-7 space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
          <div>
            <AuthField
              id="store_name"
              label="Tên cửa hàng"
              type="text"
              autoComplete="organization"
              required
              placeholder="Ví dụ: Giày Nam Cao Cấp"
              aria-invalid={errors.store_name ? true : undefined}
              aria-describedby={errors.store_name ? "store-name-error" : undefined}
              {...storeNameField}
              onChange={(event) => {
                void onStoreNameChange(event);
                setValue("domain", slugifyStoreName(event.target.value), {
                  shouldValidate: false,
                });
              }}
            />
            {errors.store_name ? (
              <p
                id="store-name-error"
                role="alert"
                className="mt-1.5 text-xs font-medium text-rose-600"
              >
                {errors.store_name.message}
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="domain" className="mb-1.5 block text-sm font-medium text-ml-ink">
              Địa chỉ trang web (Tên miền phụ)
            </label>
            <div className="flex items-stretch">
              <input
                id="domain"
                type="text"
                required
                placeholder="giay-nam-cao-cap"
                aria-invalid={errors.domain ? true : undefined}
                aria-describedby={errors.domain ? "domain-error" : undefined}
                className={`${inputClass} rounded-r-none focus:relative focus:z-10`}
                {...domainField}
                onChange={(event) => {
                  // Only lowercase letters, digits and dashes reach the field.
                  event.target.value = event.target.value
                    .toLowerCase()
                    .replace(/[^a-z0-9-]/g, "");
                  void onDomainChange(event);
                }}
              />
              <span className="inline-flex items-center rounded-r-lg border border-l-0 border-ml-hairline bg-ml-surface px-3.5 text-sm text-ml-steel">
                .localhost
              </span>
            </div>
            {errors.domain ? (
              <p id="domain-error" role="alert" className="mt-1.5 text-xs font-medium text-rose-600">
                {errors.domain.message}
              </p>
            ) : (
              <p className="mt-1.5 text-[13px] leading-[1.4] text-ml-stone">
                Tên miền phụ chỉ bao gồm chữ thường, số và dấu gạch ngang.
              </p>
            )}
          </div>

          <div className="pt-1">
            <PrimaryButton type="submit" disabled={isSubmitting || domain.length === 0}>
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Đang khởi tạo cửa hàng...
                </>
              ) : (
                "Tạo cửa hàng ngay"
              )}
            </PrimaryButton>
          </div>
        </form>
      </AuthCard>
    </AuthShell>
  );
}
