"""Exercise the exact release jq program against anonymous synthetic results."""
import json
from pathlib import Path
import subprocess
import unittest

GATE = Path(__file__).with_name("health-ci-result.jq")
BASE = {
    "schema": 1, "required_scope_status": "passed", "api_up_http": 200,
    "managed_hosts": 3, "active_tenants": 2, "active_without_healthy_managed_host": 0,
    "healthy_hosts": 3, "observed_storefront_rows": 3, "homepage_http_200": 3,
    "storefront_status_http_200": 3, "shop_info_http_200": 3, "healthy_rows": 3,
}
V2 = BASE | {
    "schema": 2, "artisan_exit": 0, "healthy_hosts": 1, "healthy_rows": 1,
    "subscription_closed_hosts": 2, "subscription_closed_rows": 2,
    "unique_storefront_rows": 3, "verified_hosts": 3, "verified_rows": 3,
    "active_with_healthy_managed_host": 1, "active_without_healthy_managed_host": 1,
    "active_with_verified_managed_host": 2, "active_without_verified_managed_host": 0,
    "active_with_subscription_closed_only_managed_host": 1, "active_with_mixed_sale_policy_managed_hosts": 0,
    "failed_hosts": 0, "deadline_unchecked_hosts": 0, "active_without_domains": 0,
    "active_without_eligible_managed_host": 0, "invalid_registered_domains": 0,
    "maintenance_hosts": 0, "closed_hosts": 0,
    "storefront_coverage": "incomplete", "artisan_overall_status": "required_probes_passed_with_incomplete_coverage",
}


def gate(payload):
    return subprocess.run(["jq", "-e", "-f", str(GATE)], input=json.dumps(payload), text=True, capture_output=True).returncode == 0


class TestHealthGate(unittest.TestCase):
    def test_legacy_only_accepts_all_open(self):
        self.assertTrue(gate(BASE))
        self.assertFalse(gate(BASE | {"healthy_hosts": 2}))
        self.assertFalse(gate(BASE | {"active_without_healthy_managed_host": 1}))

    def test_v2_policy_closed_is_not_healthy(self):
        self.assertTrue(gate(V2))
        self.assertFalse(gate(V2 | {"healthy_hosts": 3}))
        self.assertFalse(gate(V2 | {"schema": 1}))
        all_open = V2 | {"healthy_hosts": 3, "healthy_rows": 3, "subscription_closed_hosts": 0, "subscription_closed_rows": 0, "active_with_healthy_managed_host": 2, "active_without_healthy_managed_host": 0, "active_with_subscription_closed_only_managed_host": 0, "storefront_coverage": "all_discovered_active_managed_hosts_healthy", "artisan_overall_status": "required_probes_passed"}
        self.assertTrue(gate(all_open))

    def test_v2_any_missing_or_inconsistent_count_fails(self):
        for key in V2:
            with self.subTest(key=key):
                value=V2.copy(); del value[key]
                self.assertFalse(gate(value))
        for key in ["failed_hosts", "deadline_unchecked_hosts", "active_without_domains", "active_without_eligible_managed_host", "invalid_registered_domains", "maintenance_hosts", "closed_hosts", "active_without_verified_managed_host", "active_with_mixed_sale_policy_managed_hosts"]:
            with self.subTest(key=key):
                self.assertFalse(gate(V2 | {key: 1}))
        for key,val in [("api_up_http",503),("homepage_http_200",2),("storefront_status_http_200",2),("shop_info_http_200",2),("observed_storefront_rows",2),("unique_storefront_rows",2),("healthy_rows",0),("subscription_closed_rows",1),("verified_rows",2),("verified_hosts",2),("active_with_verified_managed_host",1),("active_with_subscription_closed_only_managed_host",0),("subscription_closed_hosts",True),("managed_hosts","3"),("active_tenants",2.5),("artisan_exit",1),("required_scope_status","failed")]:
            with self.subTest(key=key,val=val):
                self.assertFalse(gate(V2 | {key:val}))


if __name__ == "__main__":
    unittest.main()
