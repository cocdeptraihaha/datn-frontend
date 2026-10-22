"use client";

import React, { useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Package,
  Printer,
  Split,
  Truck,
  CheckCircle2,
  Clock,
} from "lucide-react";

// Mock Data
const MOCK_SHIPMENTS = [
  {
    id: "SHP-1001",
    orderId: "ORD-5001",
    customer: "Nguyễn Văn A",
    status: "processing", // processing, picked_up, in_transit, delivered
    address: "123 Đường Lê Lợi, Quận 1, TP.HCM",
    createdAt: "2026-10-12T08:00:00Z",
    items: [
      { id: "ITM-1", name: "Áo thun nam", quantity: 2, sku: "TSH-01" },
      { id: "ITM-2", name: "Quần jean", quantity: 1, sku: "JNS-02" }
    ],
    timeline: [
      { status: "Đã xác nhận", time: "08:00 12/10/2026", done: true },
      { status: "Chờ lấy hàng", time: "09:00 12/10/2026", done: true },
      { status: "Đang giao", time: null, done: false },
      { status: "Hoàn thành", time: null, done: false }
    ]
  },
  {
    id: "SHP-1002",
    orderId: "ORD-5002",
    customer: "Trần Thị B",
    status: "in_transit",
    address: "456 Nguyễn Thị Minh Khai, Quận 3, TP.HCM",
    createdAt: "2026-10-11T14:30:00Z",
    items: [
      { id: "ITM-3", name: "Giày sneaker", quantity: 1, sku: "SNK-05" }
    ],
    timeline: [
      { status: "Đã xác nhận", time: "14:30 11/10/2026", done: true },
      { status: "Đã lấy hàng", time: "16:00 11/10/2026", done: true },
      { status: "Đang giao", time: "08:00 12/10/2026", done: true },
      { status: "Hoàn thành", time: null, done: false }
    ]
  }
];

const STATUS_MAP = {
  processing: { label: "Chờ xử lý", color: "bg-yellow-500/10 text-yellow-500 hover:bg-yellow-500/20" },
  picked_up: { label: "Đã lấy hàng", color: "bg-blue-500/10 text-blue-500 hover:bg-blue-500/20" },
  in_transit: { label: "Đang giao", color: "bg-purple-500/10 text-purple-500 hover:bg-purple-500/20" },
  delivered: { label: "Đã giao", color: "bg-green-500/10 text-green-500 hover:bg-green-500/20" }
};

export default function ShipmentsPage() {
  const [shipments] = useState(MOCK_SHIPMENTS);
  const [splitDialogOpen, setSplitDialogOpen] = useState(false);
  const [selectedShipment, setSelectedShipment] = useState<Record<string, unknown> | null>(null);
  const [splitQuantities, setSplitQuantities] = useState<Record<string, number>>({});

  const handlePrint = (id: string) => {
    alert(`Đang in vận đơn cho kiện hàng ${id}... (Mock)`);
  };

  const openSplitDialog = (shipment: Record<string, unknown>) => {
    setSelectedShipment(shipment);
    const initialQs: Record<string, number> = {};
    (shipment.items as Array<Record<string, unknown>>).forEach((item: Record<string, unknown>) => {
      initialQs[item.id as string] = 0;
    });
    setSplitQuantities(initialQs);
    setSplitDialogOpen(true);
  };

  const handleSplitQuantityChange = (itemId: string, val: number, max: number) => {
    if (val < 0) val = 0;
    if (val > max) val = max;
    setSplitQuantities(prev => ({ ...prev, [itemId]: val }));
  };

  const executeSplit = () => {
    if (!selectedShipment) return;

    // Logic tách kiện hàng (Mock)
    const hasItemsToSplit = Object.values(splitQuantities).some(q => q > 0);
    if (!hasItemsToSplit) {
      alert("Vui lòng chọn số lượng để tách");
      return;
    }

    alert(`Tách kiện hàng ${selectedShipment.id} thành công! (Mock)`);
    setSplitDialogOpen(false);
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Vận chuyển (Fulfillments)</h1>
          <p className="text-muted-foreground mt-2">Quản lý kiện hàng, in vận đơn và theo dõi giao hàng.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Chờ lấy hàng</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">12</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Đang giao</CardTitle>
            <Truck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">5</div>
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
                <TableHead>Trạng thái</TableHead>
                <TableHead>Chi tiết SP</TableHead>
                <TableHead className="text-right">Hành động</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shipments.map((shipment) => (
                <TableRow key={shipment.id}>
                  <TableCell className="font-medium">{shipment.id}</TableCell>
                  <TableCell>{shipment.orderId}</TableCell>
                  <TableCell>
                    <div>{shipment.customer}</div>
                    <div className="text-xs text-muted-foreground truncate max-w-[200px]" title={shipment.address}>
                      {shipment.address}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary" className={STATUS_MAP[shipment.status as keyof typeof STATUS_MAP].color}>
                      {STATUS_MAP[shipment.status as keyof typeof STATUS_MAP].label}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="text-sm">
                      {shipment.items.map(i => (
                        <div key={i.id}>{i.quantity}x {i.name}</div>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell className="text-right space-x-2">
                    <Button variant="outline" size="sm" onClick={() => openSplitDialog(shipment)} disabled={shipment.status !== 'processing'}>
                      <Split className="h-4 w-4 mr-1" /> Tách kiện
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => handlePrint(shipment.id)}>
                      <Printer className="h-4 w-4 mr-1" /> In vận đơn
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Mock Timeline - showing for the first shipment as an example */}
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Theo dõi hành trình: {shipments[0].id}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="relative border-l border-muted-foreground/20 ml-3 space-y-6">
            {shipments[0].timeline.map((step, idx) => (
              <div key={idx} className="relative pl-6">
                <span className={`absolute -left-3 flex h-6 w-6 items-center justify-center rounded-full ${step.done ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
                  {step.done ? <CheckCircle2 className="h-4 w-4" /> : <Clock className="h-4 w-4" />}
                </span>
                <div className="flex flex-col">
                  <span className={`text-sm font-medium ${step.done ? 'text-foreground' : 'text-muted-foreground'}`}>
                    {step.status}
                  </span>
                  {step.time && <span className="text-xs text-muted-foreground">{step.time}</span>}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Split Dialog */}
      <Dialog open={splitDialogOpen} onOpenChange={setSplitDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Tách kiện hàng {selectedShipment?.id ? String(selectedShipment.id) : ""}</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-sm text-muted-foreground mb-4">
              Chọn số lượng sản phẩm muốn tách sang kiện hàng mới.
            </p>
            <ScrollArea className="max-h-[300px]">
              <div className="space-y-4 pr-4">
                {((selectedShipment?.items as Array<Record<string, unknown>>) || []).map((item: Record<string, unknown>) => (
                  <div key={item.id as string} className="flex items-center justify-between">
                    <div>
                      <div className="font-medium">{item.name as string}</div>
                      <div className="text-xs text-muted-foreground">SKU: {item.sku as string} | Tối đa: {item.quantity as number}</div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <span className="text-sm">Tách:</span>
                      <Input
                        type="number"
                        min="0"
                        max={item.quantity as number}
                        value={splitQuantities[item.id as string] || 0}
                        onChange={(e) => handleSplitQuantityChange(item.id as string, parseInt(e.target.value) || 0, item.quantity as number)}
                        className="w-20"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSplitDialogOpen(false)}>Hủy</Button>
            <Button onClick={executeSplit}>Tách kiện</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
