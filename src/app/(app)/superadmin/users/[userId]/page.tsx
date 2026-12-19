"use client";

import UserDetailView from "@/features/superadmin/users/detail/UserDetailView";

export default function SuperAdminUserDetailPage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  return <UserDetailView params={params} />;
}
