"use client";

import { useState } from "react";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const MOCK_APPS = [
  { id: 1, name: "ZaloPay Integration", category: "Payment", description: "Tích hợp cổng thanh toán ZaloPay.", installed: true },
  { id: 2, name: "Loyalty Points", category: "Marketing", description: "Hệ thống điểm thưởng cho khách hàng.", installed: false },
  { id: 3, name: "Advanced Analytics", category: "Analytics", description: "Báo cáo doanh thu và hành vi chi tiết.", installed: false },
];

export default function MerchantAppsPage() {
  const [apps, setApps] = useState(MOCK_APPS);

  const toggleInstall = (id: number) => {
    setApps(apps.map(app => app.id === id ? { ...app, installed: !app.installed } : app));
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-[var(--tenant-primary)]">Kho Ứng Dụng</h1>
        <p className="text-muted-foreground mt-2">Khám phá và cài đặt ứng dụng mở rộng cho cửa hàng của bạn.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {apps.map((app) => (
          <Card key={app.id} className="flex flex-col">
            <CardHeader>
              <div className="flex justify-between items-start">
                <CardTitle className="text-xl">{app.name}</CardTitle>
                <Badge variant={app.installed ? "default" : "secondary"}>
                  {app.installed ? "Đã cài đặt" : app.category}
                </Badge>
              </div>
              <CardDescription>{app.description}</CardDescription>
            </CardHeader>
            <CardContent className="flex-1">
              {/* Future feature info can go here */}
            </CardContent>
            <CardFooter>
              <Button
                variant={app.installed ? "outline" : "default"}
                className={!app.installed ? "bg-[var(--tenant-primary)] hover:opacity-90 w-full text-white" : "w-full"}
                onClick={() => toggleInstall(app.id)}
              >
                {app.installed ? "Gỡ cài đặt" : "Cài đặt"}
              </Button>
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  );
}
