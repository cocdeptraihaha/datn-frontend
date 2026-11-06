"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, User, Star, Loader2, Users } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import api from "@/lib/api";

interface Customer {
  id: number;
  name: string;
  email: string | null;
  phone: string;
  gender: string | null;
  loyalty_points: number;
  default_address: Record<string, unknown> | null;
  created_at: string;
}

const formatDate = (value: string) => {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("vi-VN");
};

const formatAddress = (address: Record<string, unknown> | null) => {
  if (!address) return "Chưa có địa chỉ";
  const parts = ["address", "ward", "district", "city", "province"]
    .map((key) => address[key])
    .filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "Chưa có địa chỉ";
};

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/admin/customers", {
        params: { per_page: 100 },
      });
      const list = res.data?.data ?? res.data;
      setCustomers(Array.isArray(list) ? list : []);
    } catch (error) {
      console.error("Failed to load customers", error);
      setCustomers([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const load = async () => {
      await fetchCustomers();
    };
    load();
  }, [fetchCustomers]);

  const filteredCustomers = customers.filter((customer) => {
    const term = searchTerm.toLowerCase();
    return (
      customer.name.toLowerCase().includes(term) ||
      (customer.phone ?? "").includes(searchTerm) ||
      (customer.email ?? "").toLowerCase().includes(term)
    );
  });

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
      </div>

      <div className="bg-card rounded-xl border shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-muted-foreground uppercase bg-muted/50 border-b">
              <tr>
                <th className="px-6 py-4 font-medium">Khách hàng</th>
                <th className="px-6 py-4 font-medium">Liên hệ</th>
                <th className="px-6 py-4 font-medium text-right">Điểm thưởng</th>
                <th className="px-6 py-4 font-medium text-center">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr>
                  <td colSpan={4} className="px-6 py-12 text-center">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground mx-auto" />
                  </td>
                </tr>
              ) : filteredCustomers.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-12 text-center text-muted-foreground">
                    <Users className="h-10 w-10 text-muted-foreground/40 mx-auto mb-3" />
                    <p className="font-medium">Không có dữ liệu</p>
                  </td>
                </tr>
              ) : (
                filteredCustomers.map((customer) => (
                  <tr key={customer.id} className="hover:bg-muted/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-medium">
                          {customer.name.charAt(0)}
                        </div>
                        <div>
                          <p className="font-medium text-foreground">{customer.name}</p>
                          <p className="text-xs text-muted-foreground">
                            Tham gia: {formatDate(customer.created_at)}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <p>{customer.phone}</p>
                      <p className="text-xs text-muted-foreground">{customer.email || "—"}</p>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-1 text-amber-500">
                        <Star className="h-3 w-3 fill-current" />
                        <span className="font-medium">{customer.loyalty_points}</span>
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
                                <p className="text-sm text-muted-foreground">
                                  {customer.gender || "Chưa cập nhật giới tính"}
                                </p>
                              </div>
                            </div>

                            <div className="grid gap-2 border-t pt-4">
                              <div className="flex items-center gap-2 text-sm">
                                <User className="h-4 w-4 text-muted-foreground" />
                                <span>{customer.phone} - {customer.email || "Chưa có email"}</span>
                              </div>
                              <div className="flex items-center gap-2 text-sm">
                                <User className="h-4 w-4 text-muted-foreground" />
                                <span>{formatAddress(customer.default_address)}</span>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4 border-t pt-4">
                              <div className="bg-muted p-3 rounded-lg text-center">
                                <p className="text-xs text-muted-foreground mb-1">Ngày tham gia</p>
                                <p className="font-bold text-primary">{formatDate(customer.created_at)}</p>
                              </div>
                              <div className="bg-muted p-3 rounded-lg text-center">
                                <p className="text-xs text-muted-foreground mb-1">Điểm tích lũy</p>
                                <div className="flex items-center justify-center gap-1 text-amber-500">
                                  <Star className="h-4 w-4 fill-current" />
                                  <span className="font-bold">{customer.loyalty_points} pts</span>
                                </div>
                              </div>
                            </div>
                          </div>
                        </DialogContent>
                      </Dialog>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
