import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import type { SuperAdminAccessState } from "@/components/superadmin/SuperAdminAccess";
import { ALL_PERMISSIONS } from "@/lib/superadmin/contract";

/** Retry is off so tests fail fast instead of waiting on backoff delays. */
export const createTestQueryClient = () =>
  new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });

export function QueryWrapper({ children }: { children: React.ReactNode }) {
  const [client] = useState(createTestQueryClient);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

export const createSuperAdminAccess = (
  overrides: Partial<SuperAdminAccessState> = {},
): SuperAdminAccessState => ({
  role: "platform_admin",
  roleLabel: "Quản trị viên nền tảng",
  permissions: [...ALL_PERMISSIONS],
  grantableRoles: ["super_admin", "platform_admin", "platform_viewer"],
  user: { id: 1, name: "Test Admin", email: "admin@example.com", is_super_admin: true, is_platform_user: true },
  supportAccess: null,
  isLegacyFallback: false,
  apiAvailable: true,
  error: null,
  ...overrides,
});
