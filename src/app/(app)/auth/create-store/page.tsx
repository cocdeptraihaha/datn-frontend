"use client";

import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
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

export default function CreateStorePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const token = useAccessToken();

  const [formData, setFormData] = useState({
    store_name: "",
    domain: "",
  });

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

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;

    if (name === "store_name") {
      // Tự động generate domain từ tên store nếu domain đang trống hoặc giống form generate cũ
      setFormData(prev => ({
        ...prev,
        store_name: value,
        domain: value.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "")
      }));
    } else {
      setFormData({ ...formData, [name]: value });
    }
  };

  const handleDomainChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Chỉ cho phép nhập chữ thường, số và dấu gạch ngang
    const value = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "");
    setFormData({ ...formData, domain: value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;

    if (formData.domain.length < 3) {
      toast.error("Tên miền phải có ít nhất 3 ký tự");
      return;
    }

    setLoading(true);

    try {
      await api.post("/auth/stores", {
        store_id: formData.domain,
        domain: formData.domain,
        store_name: formData.store_name,
      });

      toast.success("Cửa hàng đã được tạo thành công!");

      // Admin merchant chạy trên domain gốc, cùng origin với trang này.
      router.push("/admin");

    } catch (error: unknown) {
      const response = (error as {
        response?: {
          status?: number;
          data?: { message?: string; errors?: { domain?: string } };
        };
      }).response;

      // Server chặn khi tài khoản chưa có gói cước còn hiệu lực.
      if (response?.status === 402) {
        toast.error("Vui lòng chọn gói cước trước khi tạo cửa hàng.");
        router.replace("/subscription");
        return;
      }

      const message = response?.data?.message || "Đã có lỗi xảy ra khi tạo cửa hàng.";

      // Xử lý lỗi validation (VD: trùng domain)
      if (response?.data?.errors?.domain) {
        toast.error("Tên miền này đã có người sử dụng. Vui lòng chọn tên khác.");
      } else {
        toast.error(message);
      }
      setLoading(false);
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

        <form className="mt-7 space-y-4" onSubmit={handleSubmit}>
          <AuthField
            id="store_name"
            label="Tên cửa hàng"
            type="text"
            name="store_name"
            autoComplete="organization"
            required
            value={formData.store_name}
            onChange={handleChange}
            placeholder="Ví dụ: Giày Nam Cao Cấp"
          />

          <div>
            <label htmlFor="domain" className="mb-1.5 block text-sm font-medium text-ml-ink">
              Địa chỉ trang web (Tên miền phụ)
            </label>
            <div className="flex items-stretch">
              <input
                id="domain"
                type="text"
                name="domain"
                required
                value={formData.domain}
                onChange={handleDomainChange}
                placeholder="giay-nam-cao-cap"
                className={`${inputClass} rounded-r-none focus:relative focus:z-10`}
              />
              <span className="inline-flex items-center rounded-r-lg border border-l-0 border-ml-hairline bg-ml-surface px-3.5 text-sm text-ml-steel">
                .localhost
              </span>
            </div>
            <p className="mt-1.5 text-[13px] leading-[1.4] text-ml-stone">
              Tên miền phụ chỉ bao gồm chữ thường, số và dấu gạch ngang.
            </p>
          </div>

          <div className="pt-1">
            <PrimaryButton
              type="submit"
              disabled={loading || formData.domain.length === 0}
            >
              {loading ? (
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
