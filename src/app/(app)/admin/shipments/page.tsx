"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table";
import { Package, Truck, Loader2 } from "lucide-react";
import api from "@/lib/api";

interface Fulfillment {
  id: number;
  order_id: number;
  status: string;
  tracking_number: string | null;
  shipping_provider: string | null;
  created_at: string;
  order?: {
    order_number: string;
    customer_name: string;
    customer_phone: string;
    shipping_address: Record<string, unknown> | null;
  };
}

const STATUS_MAP: Record<string, { label: string; color: string }> = {
  pending: { label: "Chờ xử lý", color: "bg-yellow-500/10 text-yellow-600 hover:bg-yellow-500/20" },
  processing: { label: "Đang xử lý", color: "bg-yellow-500/10 text-yellow-600 hover:bg-yellow-500/20" },
  picked_up: { label: "Đã lấy hàng", color: "bg-blue-500/10 text-blue-600 hover:bg-blue-500/20" },
  in_transit: { label: "Đang giao", color: "bg-purple-500/10 text-purple-600 hover:bg-purple-500/20" },
  delivered: { label: "Đã giao", color: "bg-green-500/10 text-green-600 hover:bg-green-500/20" },
  cancelled: { label: "Đã hủy", color: "bg-red-500/10 text-red-600 hover:bg-red-500/20" },
};

const getStatus = (status: string) =>
  STATUS_MAP[status] ?? { label: status, color: "bg-muted text-muted-foreground" };

const formatAddress = (address: Record<string, unknown> | null | undefined) => {
  if (!address) return "";
  const parts = ["address", "ward", "district", "city", "province"]
    .map((key) => address[key])
    .filter(Boolean);
  return parts.join(", ");
};

export default function ShipmentsPage() {
  const [shipments, setShipments] = useState<Fulfillment[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchShipments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/admin/fulfillments");
      const list = res.data?.data ?? res.data;
      setShipments(Array.isArray(list) ? list : []);
    } catch (error) {
      console.error("Failed to load fulfillments", error);
      setShipments([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const load = async () => {
      await fetchShipments();
    };
    load();
  }, [fetchShipments]);

  const pendingCount = shipments.filter((s) =>
    ["pending", "processing"].includes(s.status)
  ).length;
  const inTransitCount = shipments.filter((s) =>
    ["picked_up", "in_transit"].includes(s.status)
  ).length;

  return (
    <div className="p-6 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Vận chuyển (Fulfillments)</h1>
          <p className="text-muted-foreground mt-2">Theo dõi các kiện hàng và trạng thái giao hàng.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Chờ lấy hàng</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{pendingCount}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Đang giao</CardTitle>
            <Truck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{inTransitCount}</div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Danh sách kiện hàng</CardTitle>
          <CardDescription>Chi tiết các kiện hàng cần xử lý</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Mã kiện</TableHead>
                <TableHead>Đơn hàng</TableHead>
                <TableHead>Khách hàng</TableHead>
                <TableHead>Vận đơn</TableHead>
                <TableHead>Trạng thái</TableHead>
                <TableHead>Ngày tạo</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-12">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground mx-auto" />
                  </TableCell>
                </TableRow>
              ) : shipments.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-12">
                    <Package className="h-10 w-10 text-muted-foreground/40 mx-auto mb-3" />
                    <p className="font-medium text-muted-foreground">Không có dữ liệu</p>
                  </TableCell>
                </TableRow>
              ) : (
                shipments.map((shipment) => {
                  const status = getStatus(shipment.status);
                  const address = formatAddress(shipment.order?.shipping_address);

                  return (
                    <TableRow key={shipment.id}>
                      <TableCell className="font-medium">#{shipment.id}</TableCell>
                      <TableCell>
                        {shipment.order?.order_number || `#${shipment.order_id}`}
                      </TableCell>
                      <TableCell>
                        <div>{shipment.order?.customer_name || "—"}</div>
                        {address && (
                          <div className="text-xs text-muted-foreground truncate max-w-[220px]" title={address}>
                            {address}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <div>{shipment.tracking_number || "—"}</div>
                        <div className="text-xs text-muted-foreground">
                          {shipment.shipping_provider || ""}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className={status.color}>
                          {status.label}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {new Date(shipment.created_at).toLocaleDateString("vi-VN")}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
