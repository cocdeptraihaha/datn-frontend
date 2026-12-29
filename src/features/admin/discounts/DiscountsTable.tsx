"use client";

import { Loader2, TicketPercent, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  formatDiscountCurrency,
  formatDiscountDate,
  getDiscountValueDisplay,
  getTypeLabel,
  type Discount,
  type DiscountStatus,
} from "./types";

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

export default function DiscountsTable({
  loading,
  totalDiscountCount,
  discounts,
  isPending,
  onDelete,
  onVisibility,
}: {
  loading: boolean;
  totalDiscountCount: number;
  discounts: Discount[];
  isPending: (id: number) => boolean;
  onDelete: (id: number) => void;
  onVisibility: (id: number, visible: boolean) => void;
}) {
  return (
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
          {loading && totalDiscountCount === 0 ? (
            <TableRow>
              <TableCell colSpan={8} className="text-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground mx-auto" />
              </TableCell>
            </TableRow>
          ) : discounts.length === 0 ? (
            <TableRow>
              <TableCell colSpan={8} className="text-center py-12">
                <TicketPercent className="h-10 w-10 text-muted-foreground/40 mx-auto mb-3" />
                <p className="font-medium text-muted-foreground">
                  Không có dữ liệu
                </p>
              </TableCell>
            </TableRow>
          ) : (
            discounts.map((discount) => (
              <TableRow key={discount.id}>
                <TableCell>
                  <p className="font-medium">{discount.code}</p>
                  <label className="mt-1 inline-flex items-center gap-2 text-xs text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={discount.show_at_checkout === true}
                      disabled={isPending(discount.id)}
                      aria-label={`Gợi ý mã ${discount.code} tại thanh toán`}
                      onChange={(event) => onVisibility(discount.id, event.target.checked)}
                    />
                    Gợi ý tại thanh toán
                  </label>
                </TableCell>
                <TableCell>{getTypeLabel(discount.type)}</TableCell>
                <TableCell className="font-semibold text-[var(--app-accent-foreground)]">
                  {getDiscountValueDisplay(discount.type, discount.value)}
                </TableCell>
                <TableCell>
                  {Number(discount.min_requirement) > 0
                    ? `Từ ${formatDiscountCurrency(Number(discount.min_requirement))}`
                    : "Không có"}
                </TableCell>
                <TableCell>
                  {discount.usage_limit
                    ? discount.usage_limit
                    : "Không giới hạn"}
                  {discount.usage_limit_per_customer != null && (
                    <div className="text-xs text-muted-foreground">
                      {discount.usage_limit_per_customer} lượt/khách
                    </div>
                  )}
                </TableCell>
                <TableCell>
                  <div className="text-sm">
                    <div>{formatDiscountDate(discount.start_date)}</div>
                    <div className="text-muted-foreground">
                      {formatDiscountDate(discount.end_date)}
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
                    onClick={() => onDelete(discount.id)}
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
  );
}
