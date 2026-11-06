import { Blocks } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function SuperadminAppsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-[var(--tenant-primary)]">Duyệt Ứng Dụng</h1>
        <p className="text-muted-foreground mt-2">Quản lý và kiểm duyệt ứng dụng từ bên thứ 3.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Danh sách ứng dụng chờ duyệt</CardTitle>
          <CardDescription>Xem xét và phê duyệt các ứng dụng trước khi hiển thị trên Kho Ứng Dụng.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tên ứng dụng</TableHead>
                <TableHead>Nhà phát triển</TableHead>
                <TableHead>Ngày nộp</TableHead>
                <TableHead>Trạng thái</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell colSpan={4} className="text-center py-12">
                  <Blocks className="h-10 w-10 text-muted-foreground/40 mx-auto mb-3" />
                  <p className="font-medium text-muted-foreground">Không có dữ liệu</p>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
