"use client";

import { useState } from "react";
import { Plus, Search, Loader2, Trash2, TicketPercent } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import api from "@/lib/api";
import { useAdminListQuery } from "@/lib/queries";
import { unwrapEntity } from "@/lib/apiEnvelope";
import { insertAdminRow, removeAdminRow, temporaryAdminId, useAdminListMutation, useOptimisticAdminRows } from "@/lib/admin-list-mutations";

type DiscountStatus = "active" | "expired" | "scheduled";

interface Discount {
  id: number;
  code: string;
  type: "percentage" | "fixed";
  value: string | number;
  min_requirement: string | number | null;
  usage_limit: number | null;
  start_date: string | null;
  end_date: string | null;
  status: DiscountStatus;
}

const withStatus = (discount: Omit<Discount, "status">): Discount => {
  const now = Date.now();
  let status: DiscountStatus = "active";
  if (discount.end_date && new Date(discount.end_date).getTime() < now) {
    status = "expired";
  } else if (
    discount.start_date &&
    new Date(discount.start_date).getTime() > now
  ) {
    status = "scheduled";
  }
  return { ...discount, status };
};

const emptyForm = {
  code: "",
  type: "percentage",
  value: "",
  minOrderValue: "",
  usageLimit: "",
  startDate: "",
  endDate: "",
};

export default function DiscountsPage() {
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  const [formData, setFormData] = useState(emptyForm);

  const discountsQuery = useAdminListQuery("discounts");
  const mutateDiscount = useAdminListMutation<Omit<Discount, "status">>("discounts");
  const { rows, isPending } = useOptimisticAdminRows<Omit<Discount, "status">>("discounts", discountsQuery.data);
  const discounts = rows.map(withStatus);
  const loading = discountsQuery.isLoading;

  const filteredDiscounts = discounts.filter((d) =>
    d.code.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("vi-VN", {
      style: "currency",
      currency: "VND",
    }).format(value);
  };

  const formatDate = (value: string | null) => {
    if (!value) return "Không giới hạn";
    return new Date(value).toLocaleDateString("vi-VN");
  };

  const getDiscountValueDisplay = (type: string, value: string | number) => {
    if (type === "percentage") return `${Number(value)}%`;
    return formatCurrency(Number(value));
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case "percentage":
        return "Phần trăm (%)";
      case "fixed":
        return "Giảm tiền mặt (VND)";
      default:
        return type;
    }
  };

  const getStatusBadge = (status: DiscountStatus) => {
    switch (status) {
      case "active":
        return <Badge variant="success">Đang hoạt động</Badge>;
      case "expired":
        return <Badge variant="destructive">Đã hết hạn</Badge>;
      case "scheduled":
        return <Badge variant="secondary">Sắp diễn ra</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const resetForm = () => setFormData(emptyForm);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const id = temporaryAdminId();
    const payload = {
      code: formData.code.toUpperCase(),
      type: formData.type as Discount["type"],
      value: Number(formData.value),
      min_requirement: formData.minOrderValue ? Number(formData.minOrderValue) : null,
      usage_limit: formData.usageLimit ? Number(formData.usageLimit) : null,
      start_date: formData.startDate || null,
      end_date: formData.endDate || null,
    };
    setSaving(true);
    setIsCreateModalOpen(false);

    try {
      await mutateDiscount(id, insertAdminRow<Omit<Discount, "status">>({ id, ...payload }), () => api.post("/admin/discounts", payload), (response) => {
        const saved = unwrapEntity<Omit<Discount, "status">>(response.data);
        return saved ? insertAdminRow(saved) : undefined;
      });
      toast.success("Tạo mã giảm giá thành công");
      resetForm();
    } catch (error: unknown) {
      setIsCreateModalOpen(true);
      const message =
        (error as { response?: { data?: { message?: string } } }).response?.data
          ?.message || "Không thể tạo mã giảm giá";
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Bạn có chắc chắn muốn xóa mã giảm giá này?")) return;

    try {
      await mutateDiscount(id, removeAdminRow(id), () => api.delete(`/admin/discounts/${id}`));
      toast.success("Xóa mã giảm giá thành công");
    } catch {
      toast.error("Không thể xóa mã giảm giá");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight">Mã Giảm Giá</h1>
          <p className="text-muted-foreground mt-1">
            Quản lý các chương trình khuyến mãi và mã giảm giá cho khách hàng
          </p>
        </div>

        <Dialog open={isCreateModalOpen} onOpenChange={(open) => { if (!saving) setIsCreateModalOpen(open); }}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" /> Tạo mã giảm giá
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[600px]">
            <form onSubmit={handleCreate}>
              <DialogHeader>
                <DialogTitle>Tạo mã giảm giá mới</DialogTitle>
                <DialogDescription>
                  Thiết lập mã khuyến mãi mới để áp dụng cho đơn hàng.
                </DialogDescription>
              </DialogHeader>

              <div className="grid gap-4 py-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Mã code</label>
                    <Input
                      name="code"
                      value={formData.code}
                      onChange={handleInputChange}
                      placeholder="VD: SUMMER2024"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Loại giảm giá</label>
                    <select
                      name="type"
                      value={formData.type}
                      onChange={handleInputChange}
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                      required
                    >
                      <option value="percentage">Phần trăm (%)</option>
                      <option value="fixed">Tiền mặt (VND)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Mức giảm</label>
                    <Input
                      name="value"
                      type="number"
                      value={formData.value}
                      onChange={handleInputChange}
                      placeholder="VD: 10 hoặc 50000"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">
                      Đơn hàng tối thiểu (VND)
                    </label>
                    <Input
                      name="minOrderValue"
                      type="number"
                      value={formData.minOrderValue}
                      onChange={handleInputChange}
                      placeholder="VD: 200000"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Ngày bắt đầu</label>
                    <Input
                      name="startDate"
                      type="date"
                      value={formData.startDate}
                      onChange={handleInputChange}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Ngày kết thúc</label>
                    <Input
                      name="endDate"
                      type="date"
                      value={formData.endDate}
                      onChange={handleInputChange}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">
                    Giới hạn số lần sử dụng (để trống nếu không giới hạn)
                  </label>
                  <Input
                    name="usageLimit"
                    type="number"
                    value={formData.usageLimit}
                    onChange={handleInputChange}
                    placeholder="VD: 100"
                  />
                </div>
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsCreateModalOpen(false)}
                >
                  Hủy
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? "Đang lưu..." : "Lưu mã giảm giá"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex items-center space-x-2 bg-background p-1 rounded-md">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Tìm kiếm mã code..."
            className="pl-8"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="border rounded-lg bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Mã</TableHead>
              <TableHead>Loại</TableHead>
              <TableHead>Mức giảm</TableHead>
              <TableHead>Điều kiện (Min Order)</TableHead>
              <TableHead>Giới hạn sử dụng</TableHead>
              <TableHead>Thời hạn</TableHead>
              <TableHead>Trạng thái</TableHead>
              <TableHead className="text-right">Thao tác</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && discounts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground mx-auto" />
                </TableCell>
              </TableRow>
            ) : filteredDiscounts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-12">
                  <TicketPercent className="h-10 w-10 text-muted-foreground/40 mx-auto mb-3" />
                  <p className="font-medium text-muted-foreground">
                    Không có dữ liệu
                  </p>
                </TableCell>
              </TableRow>
            ) : (
              filteredDiscounts.map((discount) => (
                <TableRow key={discount.id}>
                  <TableCell className="font-medium">
                    {discount.code}
                  </TableCell>
                  <TableCell>{getTypeLabel(discount.type)}</TableCell>
                  <TableCell className="font-semibold text-primary">
                    {getDiscountValueDisplay(discount.type, discount.value)}
                  </TableCell>
                  <TableCell>
                    {Number(discount.min_requirement) > 0
                      ? `Từ ${formatCurrency(Number(discount.min_requirement))}`
                      : "Không có"}
                  </TableCell>
                  <TableCell>
                    {discount.usage_limit ? discount.usage_limit : "Không giới hạn"}
                  </TableCell>
                  <TableCell>
                    <div className="text-sm">
                      <div>{formatDate(discount.start_date)}</div>
                      <div className="text-muted-foreground">
                        {formatDate(discount.end_date)}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>{getStatusBadge(discount.status)}</TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="icon"
                      title="Xóa"
                      className="text-destructive hover:text-destructive hover:bg-destructive/10"
                      onClick={() => handleDelete(discount.id)}
                      disabled={isPending(discount.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
