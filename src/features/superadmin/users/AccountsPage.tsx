"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import { SA_FOCUS } from "@/components/superadmin/ui";
import { PERMISSIONS } from "@/lib/superadmin/contract";
import RolesPage from "../roles/RolesPage";
import UsersList from "./UsersList";

const USERS_PATH = "/superadmin/users";
const ROLES_PATH = "/superadmin/users/roles";

function tabClassName(active: boolean) {
  return [
    "inline-flex min-h-11 items-center rounded-full border px-4 py-2 text-sm font-medium transition-colors",
    SA_FOCUS,
    active
      ? "border-[var(--sa-accent)] bg-[var(--sa-accent)] text-[var(--sa-on-accent)]"
      : "border-[var(--sa-border)] bg-[var(--sa-panel)] hover:border-[var(--sa-accent)]",
  ].join(" ");
}

export default function AccountsPage({ roles = false }: { roles?: boolean }) {
  const pathname = usePathname();
  const { can } = useSuperAdminAccess();

  const canViewUsers = can(PERMISSIONS.usersView);
  const canViewRoles = can(PERMISSIONS.rolesView);
  const showTabs = canViewUsers && canViewRoles;
  const renderRoles = roles || (!canViewUsers && canViewRoles);

  return (
    <section>
      {showTabs ? (
        <nav
          aria-label="Điều hướng tài khoản và vai trò"
          className="mb-6 flex min-h-11 flex-wrap items-center gap-2"
        >
          <Link
            href={USERS_PATH}
            aria-current={pathname === USERS_PATH ? "page" : undefined}
            className={tabClassName(pathname === USERS_PATH)}
          >
            Tài khoản
          </Link>
          <Link
            href={ROLES_PATH}
            aria-current={pathname === ROLES_PATH ? "page" : undefined}
            className={tabClassName(pathname === ROLES_PATH)}
          >
            Vai trò &amp; quyền
          </Link>
        </nav>
      ) : null}
      {renderRoles ? <RolesPage /> : <UsersList />}
    </section>
  );
}
