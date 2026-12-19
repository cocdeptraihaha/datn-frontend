import { unwrapData } from "@/lib/apiEnvelope";

type OnboardingTenant = { id?: string };
type OnboardingMePayload = {
  is_super_admin?: boolean;
  tenants?: OnboardingTenant[];
};
type OnboardingRedirectTarget = "/auth/login" | "/admin" | "/admin/select-store";
type OnboardingView = "checking" | "unverifiable" | "redirecting" | "welcome";

export const resolveOnboarding = ({
  envelope,
  isError,
  status,
}: {
  envelope: unknown;
  isError: boolean;
  status: "pending" | "error" | "success";
}): {
  view: OnboardingView;
  redirectTarget: OnboardingRedirectTarget | null;
} => {
  let me: OnboardingMePayload | null = null;
  if (status === "success" && envelope != null) {
    const data = unwrapData<OnboardingMePayload>(envelope);
    if (data != null && typeof data === "object") {
      me = data;
    }
  }

  const isSuperAdmin = me?.is_super_admin === true;
  const tenants = me !== null && Array.isArray(me.tenants) ? me.tenants : null;
  const tenantCount = tenants?.length ?? 0;

  let redirectTarget: OnboardingRedirectTarget | null = null;
  if (status === "success" && me !== null) {
    if (isSuperAdmin) {
      redirectTarget = "/auth/login";
    } else if (tenants !== null) {
      if (tenantCount === 1) {
        redirectTarget = "/admin";
      } else if (tenantCount > 1) {
        redirectTarget = "/admin/select-store";
      }
    }
  }

  const hasInvalidPayload = status === "success" && me === null;
  const hasMissingTenants = status === "success" && !isSuperAdmin && tenants === null;

  let view: OnboardingView;
  if (status === "pending") {
    view = "checking";
  } else if (isError || hasInvalidPayload || hasMissingTenants) {
    view = "unverifiable";
  } else if (status !== "success") {
    view = "checking";
  } else if (isSuperAdmin || tenantCount > 0) {
    view = "redirecting";
  } else {
    view = "welcome";
  }

  return { view, redirectTarget };
};
