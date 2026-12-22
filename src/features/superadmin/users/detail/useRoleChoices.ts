import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import { useSuperAdminSingleton } from "@/lib/superadmin/api";
import { PERMISSIONS } from "@/lib/superadmin/contract";

import type { RolesPayload, UserDetail } from "./types";

export function useRoleChoices(user: UserDetail, roleName: string) {
  const access = useSuperAdminAccess();
  const allowed =
    access.can(PERMISSIONS.rolesManage) &&
    String(access.user?.id) !== String(user.id);

  const query = useSuperAdminSingleton<RolesPayload>(
    "roles",
    undefined,
    allowed,
  );

  const grantableRoles = Array.isArray(access.grantableRoles)
    ? access.grantableRoles
    : [];
  const roles = Array.isArray(query.data?.roles) ? query.data.roles : [];
  const options = roles.filter((role) => grantableRoles.includes(role.name));

  const current =
    user.effective_platform_role ||
    user.platform_role ||
    (user.is_super_admin ? "super_admin" : "");

  const canRemove = access.role === "super_admin" && Boolean(current);
  const isRemove = roleName === "__remove";
  const selected = options.find((role) => role.name === roleName);

  const canSubmit =
    allowed &&
    !query.isLoading &&
    !query.isError &&
    roleName !== current &&
    Boolean(selected || (isRemove && canRemove));

  const catalog = query.data?.permissions ?? {};

  return {
    query,
    options,
    selected,
    canRemove,
    canSubmit,
    catalog,
  };
}
