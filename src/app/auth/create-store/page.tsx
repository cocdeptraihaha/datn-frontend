"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Store, Globe, Loader2 } from "lucide-react";
import axios from "axios";
import { toast } from "sonner";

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
          domain: formData.domain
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

      // Chuyển hướng tới store vừa tạo (cần chờ database sinh ra nên set timeout nhẹ)
      setTimeout(() => {
        router.push(`${store_url}:3000/admin`);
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
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="mx-auto h-12 w-12 bg-blue-100 rounded-full flex items-center justify-center">
          <Store className="h-6 w-6 text-blue-600" />
        </div>
        <h2 className="mt-4 text-3xl font-extrabold text-gray-900">
          Thiết lập cửa hàng của bạn
        </h2>
        <p className="mt-2 text-sm text-gray-600">
          Chỉ cần vài giây để đưa sản phẩm của bạn lên internet
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-10">
          <form className="space-y-6" onSubmit={handleSubmit}>
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Tên cửa hàng
              </label>
              <div className="mt-1">
                <input
                  type="text"
                  name="store_name"
                  required
                  value={formData.store_name}
                  onChange={handleChange}
                  className="focus:ring-blue-500 focus:border-blue-500 block w-full sm:text-sm border-gray-300 rounded-md py-2 px-3 border text-black bg-white"
                  placeholder="Ví dụ: Giày Nam Cao Cấp"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">
                Địa chỉ trang web (Tên miền phụ)
              </label>
              <div className="mt-1 flex rounded-md shadow-sm">
                <div className="relative flex items-stretch flex-grow focus-within:z-10">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Globe className="h-5 w-5 text-gray-400" />
                  </div>
                  <input
                    type="text"
                    name="domain"
                    required
                    value={formData.domain}
                    onChange={handleDomainChange}
                    className="focus:ring-blue-500 focus:border-blue-500 block w-full rounded-none rounded-l-md pl-10 sm:text-sm border-gray-300 border py-2 text-black bg-white"
                    placeholder="giay-nam-cao-cap"
                  />
                </div>
                <span className="inline-flex items-center px-3 rounded-r-md border border-l-0 border-gray-300 bg-gray-50 text-gray-500 sm:text-sm font-medium">
                  .localhost
                </span>
              </div>
              <p className="mt-2 text-xs text-gray-500">
                Lưu ý: Tên miền phụ chỉ bao gồm chữ thường, số và dấu gạch ngang.
              </p>
            </div>

            <div>
              <button
                type="submit"
                disabled={loading || formData.domain.length === 0}
                className="w-full flex justify-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <span className="flex items-center">
                    <Loader2 className="h-5 w-5 animate-spin mr-2" />
                    Đang khởi tạo cửa hàng...
                  </span>
                ) : (
                  "Tạo cửa hàng ngay"
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
