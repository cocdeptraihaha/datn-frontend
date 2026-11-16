"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import axios from "axios";
import { toast } from "sonner";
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
  const [token, setToken] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    store_name: "",
    domain: "",
  });

  useEffect(() => {
    // Chỉ cho phép vào trang này nếu đã đăng nhập
    const load = async () => {
      const storedToken = localStorage.getItem("access_token");
      if (!storedToken) {
        toast.error("Vui lòng đăng nhập trước");
        router.push("/auth/login");
      } else {
        setToken(storedToken);
      }
    };
    load();
  }, [router]);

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
      const response = await axios.post(
        "http://localhost:8000/api/auth/stores",
        {
          store_id: formData.domain,
          domain: formData.domain,
          store_name: formData.store_name
        },
        {
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`
          }
        }
      );

      toast.success("Cửa hàng đã được tạo thành công!");

      const { store_url } = response.data;

      // Chuyển hướng tới store vừa tạo. Store lấy từ pool sẵn sàng ngay;
      // fallback tạo đồng bộ khi pool rỗng có thể cần thêm thời gian.
      // Token được chuyển qua URL fragment vì subdomain mới có localStorage riêng.
      setTimeout(() => {
        const params = new URLSearchParams({
          access_token: token,
          central_origin: window.location.origin,
        });
        router.push(`${store_url}:3000/admin#${params.toString()}`);
      }, 2000);

    } catch (error: unknown) {
      const message = (error as { response?: { data?: { message?: string, errors?: { domain?: string } } } }).response?.data?.message || "Đã có lỗi xảy ra khi tạo cửa hàng.";

      // Xử lý lỗi validation (VD: trùng domain)
      if ((error as { response?: { data?: { errors?: { domain?: string } } } }).response?.data?.errors?.domain) {
        toast.error("Tên miền này đã có người sử dụng. Vui lòng chọn tên khác.");
      } else {
        toast.error(message);
      }
      setLoading(false);
    }
  };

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
