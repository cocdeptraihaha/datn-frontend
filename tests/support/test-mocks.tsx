import type { ReactNode } from "react";
import { vi } from "vitest";

type ApiMethod = "get" | "post" | "put" | "patch" | "delete";

export const createApiMockModule = (
  methods: readonly ApiMethod[],
  { tenantIdKey = false }: { tenantIdKey?: boolean } = {},
) => ({
  ...(tenantIdKey ? { TENANT_ID_KEY: "tenant_id" } : {}),
  default: Object.fromEntries(methods.map((method) => [method, vi.fn()])),
});

type ToastMethod = "success" | "error" | "warning" | "info";

export const createSonnerMockModule = (methods: readonly ToastMethod[]) => ({
  toast: Object.fromEntries(methods.map((method) => [method, vi.fn()])),
});

export type PermissionsAccessState = {
  role: string | null;
  tenantId: string | null;
  loading: boolean;
  permissions: string[];
};

export const createPermissionsAccessMockModule = (state: PermissionsAccessState) => ({
  useAdminAccess: () => ({
    ...state,
    can: (permission: string) =>
      state.permissions.includes("*") || state.permissions.includes(permission),
  }),
});

export const createAdminAccessMockModule = (
  getState: () => {
    can: (permission: string) => boolean;
    tenantId: string | null;
    loading: boolean;
  } = () => ({ can: () => true, tenantId: "tenant-1", loading: false }),
) => ({ useAdminAccess: getState });

export const createNavigationMockModule = (options: {
  push?: ReturnType<typeof vi.fn>;
  replace?: ReturnType<typeof vi.fn>;
  params?: Record<string, string>;
}) => ({
  useRouter: () => ({
    push: options.push ?? vi.fn(),
    replace: options.replace ?? vi.fn(),
  }),
  ...(options.params ? { useParams: () => options.params } : {}),
});

export const createLinkMockModule = () => ({
  default: ({
    href,
    children,
    ...rest
  }: { href: string | { pathname?: string }; children?: ReactNode } & Record<string, unknown>) => (
    <a href={typeof href === "string" ? href : "#"} {...rest}>
      {children}
    </a>
  ),
});
