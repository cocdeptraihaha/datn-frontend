"use client";

import { useState } from "react";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const MOCK_SUBMITTED_APPS = [
  { id: 1, name: "Advanced Shipping", developer: "Logistics Pro", status: "pending", date: "2023-10-10" },
  { id: 2, name: "Chatbot AI", developer: "AI Solutions", status: "approved", date: "2023-10-09" },
  { id: 3, name: "Email Marketing Sync", developer: "MailGuru", status: "rejected", date: "2023-10-08" },
];

export default function SuperadminAppsPage() {
  const [apps, setApps] = useState(MOCK_SUBMITTED_APPS);

  const handleAction = (id: number, newStatus: string) => {
    setApps(apps.map(app => app.id === id ? { ...app, status: newStatus } : app));
  };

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
                <TableHead className="text-right">Hành động</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {apps.map((app) => (
                <TableRow key={app.id}>
                  <TableCell className="font-medium">{app.name}</TableCell>
                  <TableCell>{app.developer}</TableCell>
                  <TableCell>{app.date}</TableCell>
                  <TableCell>
                    <Badge variant={app.status === "approved" ? "default" : app.status === "rejected" ? "destructive" : "secondary"}>
                      {app.status === "approved" ? "Đã duyệt" : app.status === "rejected" ? "Từ chối" : "Chờ duyệt"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right space-x-2">
                    {app.status === "pending" && (
                      <>
                        <Button size="sm" onClick={() => handleAction(app.id, "approved")} className="bg-green-600 hover:bg-green-700 text-white">Duyệt</Button>
                        <Button size="sm" variant="destructive" onClick={() => handleAction(app.id, "rejected")}>Từ chối</Button>
                      </>
                    )}
                    {app.status !== "pending" && (
                      <Button size="sm" variant="outline" onClick={() => handleAction(app.id, "pending")}>Đặt lại</Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
