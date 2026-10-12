"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Filter, MoreHorizontal, User, History, Star } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

// Mock data
const MOCK_CUSTOMERS = [
  {
    id: "1",
    name: "Nguyễn Văn A",
    email: "nguyenvana@example.com",
    phone: "0901234567",
    segment: "VIP",
    totalSpent: 15500000,
    loyaltyPoints: 1550,
    joinDate: "2023-01-15",
    orders: 12
  },
  {
    id: "2",
    name: "Trần Thị B",
    email: "tranthib@example.com",
    phone: "0912345678",
    segment: "Mới",
    totalSpent: 1200000,
    loyaltyPoints: 120,
    joinDate: "2023-10-01",
    orders: 1
  },
  {
    id: "3",
    name: "Lê Văn C",
    email: "levanc@example.com",
    phone: "0923456789",
    segment: "Thường xuyên",
    totalSpent: 5500000,
    loyaltyPoints: 550,
    joinDate: "2023-05-20",
    orders: 5
  },
  {
    id: "4",
    name: "Phạm Thị D",
    email: "phamthid@example.com",
    phone: "0934567890",
    segment: "VIP",
    totalSpent: 22000000,
    loyaltyPoints: 2200,
    joinDate: "2022-11-10",
    orders: 18
  },
  {
    id: "5",
    name: "Hoàng Văn E",
    email: "hoangvane@example.com",
    phone: "0945678901",
    segment: "Mới",
    totalSpent: 800000,
    loyaltyPoints: 80,
    joinDate: "2023-10-10",
    orders: 1
  }
];

export default function CustomersPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [segmentFilter, setSegmentFilter] = useState("All");

  const filteredCustomers = MOCK_CUSTOMERS.filter(customer => {
    const matchesSearch =
      customer.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      customer.phone.includes(searchTerm) ||
      customer.email.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesFilter = segmentFilter === "All" || customer.segment === segmentFilter;

    return matchesSearch && matchesFilter;
  });

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold tracking-tight">Khách Hàng</h1>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 justify-between bg-card p-4 rounded-xl border shadow-sm">
        <div className="relative w-full max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Tìm theo tên, SĐT, email..."
            className="pl-9"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="flex gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="flex items-center gap-2">
                <Filter className="h-4 w-4" />
                <span>Phân khúc: {segmentFilter}</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuLabel>Chọn phân khúc</DropdownMenuLabel>
              <DropdownMenuItem onClick={() => setSegmentFilter("All")}>Tất cả</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setSegmentFilter("VIP")}>VIP</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setSegmentFilter("Thường xuyên")}>Thường xuyên</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setSegmentFilter("Mới")}>Mới</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="bg-card rounded-xl border shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-muted-foreground uppercase bg-muted/50 border-b">
              <tr>
                <th className="px-6 py-4 font-medium">Khách hàng</th>
                <th className="px-6 py-4 font-medium">Liên hệ</th>
                <th className="px-6 py-4 font-medium">Phân khúc</th>
                <th className="px-6 py-4 font-medium text-right">Tổng chi tiêu</th>
                <th className="px-6 py-4 font-medium text-right">Điểm thưởng</th>
                <th className="px-6 py-4 font-medium text-center">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredCustomers.length > 0 ? (
                filteredCustomers.map((customer) => (
                  <tr key={customer.id} className="hover:bg-muted/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-medium">
                          {customer.name.charAt(0)}
                        </div>
                        <div>
                          <p className="font-medium text-foreground">{customer.name}</p>
                          <p className="text-xs text-muted-foreground">Tham gia: {customer.joinDate}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <p>{customer.phone}</p>
                      <p className="text-xs text-muted-foreground">{customer.email}</p>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-medium border ${
                        customer.segment === 'VIP'
                          ? 'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800'
                          : customer.segment === 'Mới'
                          ? 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800'
                          : 'bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800'
                      }`}>
                        {customer.segment}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right font-medium">
                      {formatCurrency(customer.totalSpent)}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-1 text-amber-500">
                        <Star className="h-3 w-3 fill-current" />
                        <span className="font-medium">{customer.loyaltyPoints}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <Dialog>
                        <DialogTrigger asChild>
                          <Button variant="ghost" size="sm">Chi tiết</Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-[425px]">
                          <DialogHeader>
                            <DialogTitle>Chi tiết khách hàng</DialogTitle>
                          </DialogHeader>
                          <div className="grid gap-4 py-4">
                            <div className="flex items-center gap-4">
                              <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center text-primary text-xl font-bold">
                                {customer.name.charAt(0)}
                              </div>
                              <div>
                                <h3 className="font-semibold text-lg">{customer.name}</h3>
                                <p className="text-sm text-muted-foreground">{customer.segment}</p>
                              </div>
                            </div>

                            <div className="grid gap-2 border-t pt-4">
                              <div className="flex items-center gap-2 text-sm">
                                <User className="h-4 w-4 text-muted-foreground" />
                                <span>{customer.phone} - {customer.email}</span>
                              </div>
                              <div className="flex items-center gap-2 text-sm">
                                <History className="h-4 w-4 text-muted-foreground" />
                                <span>Tham gia từ: {customer.joinDate} ({customer.orders} đơn hàng)</span>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4 border-t pt-4">
                              <div className="bg-muted p-3 rounded-lg text-center">
                                <p className="text-xs text-muted-foreground mb-1">Tổng chi tiêu</p>
                                <p className="font-bold text-primary">{formatCurrency(customer.totalSpent)}</p>
                              </div>
                              <div className="bg-muted p-3 rounded-lg text-center">
                                <p className="text-xs text-muted-foreground mb-1">Điểm tích lũy</p>
                                <div className="flex items-center justify-center gap-1 text-amber-500">
                                  <Star className="h-4 w-4 fill-current" />
                                  <span className="font-bold">{customer.loyaltyPoints} pts</span>
                                </div>
                              </div>
                            </div>
                          </div>
                        </DialogContent>
                      </Dialog>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-muted-foreground">
                    Không tìm thấy khách hàng nào phù hợp
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
