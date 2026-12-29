"""Retry the managed-storefront health probe once on transient backend maintenance."""
import argparse
import json
import subprocess
import sys
import time
from dataclasses import dataclass
from pathlib import Path

MAX_ATTEMPTS = 2
RETRY_DELAY_SECONDS = 30
RESULT_PREFIX = "HEALTH_CI_RESULT "


@dataclass
class AttemptOutcome:
    ok: bool
    attempts: int
    rc: int
    output: str


def _single_result(output):
    results = [line for line in output.splitlines() if line.startswith(RESULT_PREFIX)]
    if len(results) != 1:
        return None
    return results[0][len(RESULT_PREFIX):]


def _parse_json(text):
    try:
        return json.loads(text), True
    except (TypeError, ValueError):
        return None, False


def classify_attempt(rc, output):
    """Return "pass", "retry", or "fail" without exposing probe output."""
    result_text = _single_result(output)
    if rc == 0:
        if result_text is None:
            return "fail"
        payload, parsed = _parse_json(result_text)
        if not parsed or not isinstance(payload, dict):
            return "fail"
        return "pass"
    if rc != 1 or result_text is None:
        return "fail"
    payload, parsed = _parse_json(result_text)
    if not parsed or not isinstance(payload, dict):
        return "fail"
    if type(payload.get("schema")) is not int or payload["schema"] != 2:
        return "fail"
    if payload.get("required_scope_status") != "failed":
        return "fail"
    if type(payload.get("artisan_exit")) is not int or payload["artisan_exit"] != 1:
        return "fail"
    if payload.get("artisan_overall_status") != "failed":
        return "fail"
    return "retry"


def run_with_retry(probe, sleep=time.sleep, log=None):
    if log is None:
        log = print
    attempt = 0
    rc = 1
    output = ""
    for attempt in range(1, MAX_ATTEMPTS + 1):
        rc, output = probe(attempt)
        outcome = classify_attempt(rc, output)
        display_outcome = "probe_returned_success" if outcome == "pass" else outcome
        log(f"Managed storefront health-only probe attempt={attempt}/{MAX_ATTEMPTS} rc={rc} outcome={display_outcome}")
        if outcome == "pass":
            log(f"Managed storefront health-only probe attempts={attempt} outcome=probe_returned_success")
            return AttemptOutcome(True, attempt, rc, output)
        if outcome != "retry" or attempt == MAX_ATTEMPTS:
            log(f"Managed storefront health-only probe attempts={attempt} outcome=failed")
            return AttemptOutcome(False, attempt, rc, output)
        log(f"Laravel health check failed, cause unknown; retrying once after {RETRY_DELAY_SECONDS}s")
        sleep(RETRY_DELAY_SECONDS)
    return AttemptOutcome(False, attempt or 1, rc, output)


def parse_cli(argv):
    argv = list(argv)
    if "--" in argv:
        separator = argv.index("--")
        options = argv[:separator]
        command = argv[separator + 1:]
    else:
        options = argv
        command = []
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", required=True)
    parser.add_argument("--summary")
    args = parser.parse_args(options)
    if not command:
        parser.error("probe command is required after --")
    return args, command


def _write_output(path, text):
    with open(path, "w", encoding="utf-8", newline="") as handle:
        handle.write(text)


def main(argv=None):
    args, command = parse_cli(sys.argv[1:] if argv is None else argv)

    def log(message):
        print(message)
        if args.summary:
            with open(args.summary, "a", encoding="utf-8") as handle:
                handle.write(message + "\n")

    def probe(attempt):
        completed = subprocess.run(
            command,
            stdin=subprocess.DEVNULL,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            check=False,
        )
        output = completed.stdout.decode("utf-8", "replace")
        _write_output(args.output, output)
        return completed.returncode, output

    outcome = run_with_retry(probe, log=log)
    if not outcome.ok:
        return outcome.rc if 1 <= outcome.rc <= 255 else 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
