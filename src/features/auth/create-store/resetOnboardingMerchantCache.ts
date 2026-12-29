import type { QueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query-keys";

/** Discard the old merchant context without touching the session or storefront data. */
export async function resetOnboardingMerchantCache(queryClient: QueryClient): Promise<void> {
  const account = { queryKey: queryKeys.authMe, exact: true };
  const admin = { queryKey: ["admin"] };
  const subscription = { queryKey: queryKeys.subscriptionState, exact: true };

  await Promise.all([
    queryClient.cancelQueries(account),
    queryClient.cancelQueries(admin),
    queryClient.cancelQueries(subscription),
  ]);
  queryClient.removeQueries(account);
  queryClient.removeQueries(admin);
  // The wizard currently observes this account-level query. Leave it mounted,
  // but force the next read to fetch the new subscription/provisioning state.
  await queryClient.invalidateQueries({ ...subscription, refetchType: "none" });
}
