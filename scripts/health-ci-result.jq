# Schema 1 is the original strict all-open contract. Schema 2 accepts only the
# separate, centrally verified subscription closure outcome. Neither changes
# the requirement to check every managed host and all three HTTP responses.
def nonnegative_integer: type == "number" and . >= 0 and floor == .;
def base:
  .required_scope_status == "passed" and .api_up_http == 200 and
  .managed_hosts > 0 and .active_tenants > 0 and
  .observed_storefront_rows == .managed_hosts and
  .homepage_http_200 == .managed_hosts and
  .storefront_status_http_200 == .managed_hosts and
  .shop_info_http_200 == .managed_hosts;
def legacy:
  .schema == 1 and base and
  .active_without_healthy_managed_host == 0 and
  .healthy_hosts == .managed_hosts and .healthy_rows == .managed_hosts;
def verified:
  .schema == 2 and base and .artisan_exit == 0 and
  ([.managed_hosts, .active_tenants, .healthy_hosts, .subscription_closed_hosts,
    .healthy_rows, .subscription_closed_rows, .verified_rows, .verified_hosts,
    .active_with_healthy_managed_host, .active_without_healthy_managed_host,
    .active_with_verified_managed_host, .active_without_verified_managed_host,
    .active_with_subscription_closed_only_managed_host,
    .active_with_mixed_sale_policy_managed_hosts] | all(.[]; nonnegative_integer)) and
  .unique_storefront_rows == .managed_hosts and
  .healthy_rows == .healthy_hosts and .subscription_closed_rows == .subscription_closed_hosts and
  .healthy_hosts + .subscription_closed_hosts == .managed_hosts and
  .verified_rows == .managed_hosts and .verified_hosts == .managed_hosts and
  .active_with_verified_managed_host == .active_tenants and .active_without_verified_managed_host == 0 and
  .active_with_mixed_sale_policy_managed_hosts == 0 and
  .active_with_subscription_closed_only_managed_host == .active_without_healthy_managed_host and
  .active_with_healthy_managed_host + .active_with_subscription_closed_only_managed_host == .active_tenants and
  .active_with_healthy_managed_host <= .healthy_hosts and
  .active_with_subscription_closed_only_managed_host <= .subscription_closed_hosts and
  ((.active_with_healthy_managed_host > 0) == (.healthy_hosts > 0)) and
  ((.active_with_subscription_closed_only_managed_host > 0) == (.subscription_closed_hosts > 0)) and
  ([.failed_hosts, .deadline_unchecked_hosts, .active_without_domains,
    .active_without_eligible_managed_host, .invalid_registered_domains,
    .maintenance_hosts, .closed_hosts] | all(.[]; . == 0)) and
  (.subscription_closed_hosts == 0 or
    (.storefront_coverage == "incomplete" and .artisan_overall_status == "required_probes_passed_with_incomplete_coverage"));
legacy or verified
