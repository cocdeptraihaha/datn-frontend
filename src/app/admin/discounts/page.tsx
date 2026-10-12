"use client";

import { useState } from "react";
import { Plus, Search, Edit, Trash2 } from "lucide-react";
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

// Define mock data
const mockDiscounts = [
  {
    id: "1",
    code: "WELCOME2024",
    type: "percentage",
    value: 10,
    minOrderValue: 500000,
    usageLimit: 100,
    usedCount: 45,
    startDate: "2024-01-01",
    endDate: "2024-12-31",
    status: "active",
  },
  {
    id: "2",
    code: "FREESHIP",
    type: "freeship",
    value: 30000,
    minOrderValue: 300000,
    usageLimit: 500,
    usedCount: 489,
    startDate: "2024-05-01",
    endDate: "2024-06-30",
    status: "expired",
  },
  {
    id: "3",
    code: "SUMMER20",
    type: "fixed",
    value: 200000,
    minOrderValue: 2000000,
    usageLimit: 50,
    usedCount: 12,
    startDate: "2024-06-01",
    endDate: "2024-08-31",
    status: "active",
  },
];

export default function DiscountsPage() {
  const [discounts, setDiscounts] = useState(mockDiscounts);
  const [searchQuery, setSearchQuery] = useState("");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  // Form states
  const [formData, setFormData] = useState({
    code: "",
    type: "percentage",
    value: "",
    minOrderValue: "",
    usageLimit: "",
    startDate: "",
    endDate: "",
  });

  const filteredDiscounts = discounts.filter((d) =>
    d.code.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("vi-VN", {
      style: "currency",
      currency: "VND",
    }).format(value);
  };

  const getDiscountValueDisplay = (type: string, value: number) => {
    if (type === "percentage") return `${value}%`;
    return formatCurrency(value);
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case "percentage":
        return "Phần trăm (%)";
      case "fixed":
        return "Giảm tiền mặt (VND)";
      case "freeship":
        return "Miễn phí vận chuyển";
      default:
        return type;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return <Badge variant="success">Đang hoạt động</Badge>;
      case "expired":
        return <Badge variant="destructive">Đã hết hạn</Badge>;
      case "disabled":
        return <Badge variant="secondary">Đã tắt</Badge>;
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

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const newDiscount = {
      id: Math.random().toString(36).substr(2, 9),
      code: formData.code.toUpperCase(),
      type: formData.type,
      value: Number(formData.value),
      minOrderValue: Number(formData.minOrderValue || 0),
      usageLimit: Number(formData.usageLimit || 0),
      usedCount: 0,
      startDate: formData.startDate,
      endDate: formData.endDate,
      status: "active",
    };

    setDiscounts([newDiscount, ...discounts]);
    setIsCreateModalOpen(false);
    setFormData({
      code: "",
      type: "percentage",
      value: "",
      minOrderValue: "",
      usageLimit: "",
      startDate: "",
      endDate: "",
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Mã Giảm Giá</h1>
          <p className="text-muted-foreground mt-1">
            Quản lý các chương trình khuyến mãi và mã giảm giá cho khách hàng
          </p>
        </div>

        <Dialog open={isCreateModalOpen} onOpenChange={setIsCreateModalOpen}>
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
                      <option value="freeship">Miễn phí vận chuyển</option>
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
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Ngày kết thúc</label>
                    <Input
                      name="endDate"
                      type="date"
                      value={formData.endDate}
                      onChange={handleInputChange}
                      required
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
                <Button type="submit">Lưu mã giảm giá</Button>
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
              <TableHead>Sử dụng</TableHead>
              <TableHead>Thời hạn</TableHead>
              <TableHead>Trạng thái</TableHead>
              <TableHead className="text-right">Thao tác</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredDiscounts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-8">
                  Không tìm thấy mã giảm giá nào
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
                    {discount.minOrderValue > 0
                      ? `Từ ${formatCurrency(discount.minOrderValue)}`
                      : "Không có"}
                  </TableCell>
                  <TableCell>
                    {discount.usedCount}
                    {discount.usageLimit > 0 ? ` / ${discount.usageLimit}` : " / ∞"}
                  </TableCell>
                  <TableCell>
                    <div className="text-sm">
                      <div>{discount.startDate}</div>
                      <div className="text-muted-foreground">
                        {discount.endDate}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>{getStatusBadge(discount.status)}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" title="Sửa">
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      title="Xóa"
                      className="text-destructive hover:text-destructive hover:bg-destructive/10"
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
