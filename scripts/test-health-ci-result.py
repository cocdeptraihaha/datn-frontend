"""Exercise the exact release jq program against anonymous synthetic results."""
import importlib.util
import json
from pathlib import Path
import subprocess
import sys
import unittest

GATE = Path(__file__).with_name("health-ci-result.jq")
RETRY = Path(__file__).with_name("health-ci-retry.py")
_retry_spec = importlib.util.spec_from_file_location("health_ci_retry", RETRY)
retry = importlib.util.module_from_spec(_retry_spec)
sys.modules[_retry_spec.name] = retry
_retry_spec.loader.exec_module(retry)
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


V2_MAINTENANCE_FAILURE = V2 | {
    "required_scope_status": "failed",
    "artisan_exit": 1,
    "artisan_overall_status": "failed",
}


def probe_output(payload, *, rows=0, duplicates=0):
    lines = [f'HEALTH_CI_ROW {{"row":{i}}}' for i in range(rows)]
    result_line = "HEALTH_CI_RESULT " + json.dumps(payload)
    lines.extend([result_line] * (1 + duplicates))
    return "\n".join(lines) + "\n"


class ScriptedProbe:
    def __init__(self, responses):
        self.responses = list(responses)
        self.calls = 0

    def __call__(self, attempt):
        response = self.responses[self.calls]
        self.calls += 1
        return response


def run_retry(responses):
    probe = ScriptedProbe(responses)
    sleeps = []
    logs = []
    outcome = retry.run_with_retry(probe, sleep=sleeps.append, log=logs.append)
    return outcome, probe, sleeps, logs


class TestHealthRetry(unittest.TestCase):
    def test_pass_on_first_attempt(self):
        outcome, probe, sleeps, logs = run_retry([(0, probe_output(V2))])
        self.assertTrue(outcome.ok)
        self.assertEqual(outcome.attempts, 1)
        self.assertEqual(outcome.rc, 0)
        self.assertEqual(probe.calls, 1)
        self.assertEqual(sleeps, [])
        self.assertTrue(any("attempt=1/2 rc=0 outcome=probe_returned_success" in line for line in logs))
        self.assertTrue(any("attempts=1 outcome=probe_returned_success" in line for line in logs))

    def test_transient_fail_then_pass_retries_once_after_30s(self):
        first = probe_output(V2_MAINTENANCE_FAILURE, rows=2)
        second = probe_output(V2, rows=1)
        outcome, probe, sleeps, logs = run_retry([(1, first), (0, second)])
        self.assertTrue(outcome.ok)
        self.assertEqual(outcome.attempts, 2)
        self.assertEqual(outcome.rc, 0)
        self.assertEqual(outcome.output, second)
        self.assertEqual(probe.calls, 2)
        self.assertEqual(sleeps, [30])
        self.assertTrue(any("attempt=2/2 rc=0 outcome=probe_returned_success" in line for line in logs))
        self.assertTrue(any("attempts=2 outcome=probe_returned_success" in line for line in logs))
        joined = "\n".join(logs)
        self.assertNotIn("HEALTH_CI_RESULT", joined)
        self.assertNotIn("HEALTH_CI_ROW", joined)

    def test_transient_fail_twice_fails(self):
        transient = probe_output(V2_MAINTENANCE_FAILURE)
        outcome, probe, sleeps, logs = run_retry([(1, transient), (1, transient)])
        self.assertFalse(outcome.ok)
        self.assertEqual(outcome.attempts, 2)
        self.assertEqual(outcome.rc, 1)
        self.assertEqual(probe.calls, 2)
        self.assertEqual(sleeps, [30])
        self.assertTrue(any("attempts=2 outcome=failed" in line for line in logs))

    def test_bad_data_fails_closed_without_retry(self):
        cases = {
            "invalid_json": "HEALTH_CI_RESULT {not-json}\n",
            "missing_result": 'HEALTH_CI_ROW {"row":0}\n',
            "duplicate_results": probe_output(V2_MAINTENANCE_FAILURE, duplicates=1),
            "not_object": "HEALTH_CI_RESULT []\n",
            "schema_1": probe_output(V2_MAINTENANCE_FAILURE | {"schema": 1}),
            "scope_passed": probe_output(V2_MAINTENANCE_FAILURE | {"required_scope_status": "passed"}),
            "artisan_exit_zero": probe_output(V2_MAINTENANCE_FAILURE | {"artisan_exit": 0}),
            "artisan_exit_bool": probe_output(V2_MAINTENANCE_FAILURE | {"artisan_exit": True}),
            "artisan_status_other": probe_output(V2_MAINTENANCE_FAILURE | {"artisan_overall_status": "required_probes_passed"}),
            "missing_artisan_status": "HEALTH_CI_RESULT " + json.dumps(
                {key: value for key, value in V2_MAINTENANCE_FAILURE.items() if key != "artisan_overall_status"}
            ) + "\n",
        }
        for name, first in cases.items():
            with self.subTest(case=name):
                outcome, probe, sleeps, logs = run_retry([(1, first), (0, probe_output(V2))])
                self.assertFalse(outcome.ok)
                self.assertEqual(outcome.attempts, 1)
                self.assertEqual(probe.calls, 1)
                self.assertEqual(sleeps, [])

    def test_bad_success_output_fails_closed(self):
        cases = {
            "invalid_json": (0, "HEALTH_CI_RESULT {not-json}\n"),
            "duplicate_results": (0, probe_output(V2, duplicates=1)),
            "missing_result": (0, ""),
            "not_object": (0, "HEALTH_CI_RESULT []\n"),
        }
        for name, response in cases.items():
            with self.subTest(case=name):
                outcome, probe, sleeps, logs = run_retry([response, (0, probe_output(V2))])
                self.assertFalse(outcome.ok)
                self.assertEqual(outcome.attempts, 1)
                self.assertEqual(probe.calls, 1)
                self.assertEqual(sleeps, [])

    def test_ssh_failure_and_timeout_fail_closed_without_retry(self):
        transient = probe_output(V2_MAINTENANCE_FAILURE)
        for rc, name in [(255, "ssh_failure"), (124, "timeout"), (2, "other_failure")]:
            with self.subTest(case=name):
                outcome, probe, sleeps, logs = run_retry([(rc, transient), (0, probe_output(V2))])
                self.assertFalse(outcome.ok)
                self.assertEqual(outcome.attempts, 1)
                self.assertEqual(outcome.rc, rc)
                self.assertEqual(probe.calls, 1)
                self.assertEqual(sleeps, [])

    def test_parse_cli_preserves_probe_command_after_separator(self):
        args, command = retry.parse_cli([
            "--output", "out.txt", "--summary", "summary.md", "--",
            "timeout", "410", "ssh", "-T", "-n", "tenantify-health-ci@example.invalid",
        ])
        self.assertEqual(args.output, "out.txt")
        self.assertEqual(args.summary, "summary.md")
        self.assertEqual(
            command,
            ["timeout", "410", "ssh", "-T", "-n", "tenantify-health-ci@example.invalid"],
        )


if __name__ == "__main__":
    unittest.main()
