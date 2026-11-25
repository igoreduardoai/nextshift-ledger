"""Freeze checks for the synthetic handover sets.

The routing assertions live in app/test/eval-handover.test.ts. This file checks
the frozen hashes and then runs that Vitest file. It does not relabel cases.
"""

from __future__ import annotations

import hashlib
import json
import subprocess
from pathlib import Path

import pytest

EVAL = Path(__file__).resolve().parent
APP = EVAL.parent / "app"


def _json_rels() -> list[str]:
    rels: list[str] = []
    for folder in ("dev", "holdout"):
        for path in sorted((EVAL / folder).glob("*.json")):
            rels.append(f"{folder}/{path.name}")
    return rels


def test_set_sizes() -> None:
    dev = list((EVAL / "dev").glob("*.json"))
    holdout = list((EVAL / "holdout").glob("*.json"))
    assert len(dev) >= 20
    assert len(holdout) >= 8


def test_sha256sums_match_files() -> None:
    lines = [line for line in (EVAL / "SHA256SUMS").read_text(encoding="utf-8").splitlines() if line.strip()]
    rels = _json_rels()
    assert len(lines) == len(rels)
    seen: list[str] = []
    for line in lines:
        digest, rel = line.split("  ", 1)
        seen.append(rel)
        got = hashlib.sha256((EVAL / rel).read_bytes()).hexdigest()
        assert got == digest, rel
    assert sorted(seen) == rels


def test_dev_and_holdout_ids_do_not_overlap() -> None:
    dev_ids = set()
    holdout_ids = set()
    for rel in _json_rels():
        payload = json.loads((EVAL / rel).read_text(encoding="utf-8"))
        if rel.startswith("dev/"):
            dev_ids.add(payload["id"])
        else:
            holdout_ids.add(payload["id"])
    assert dev_ids.isdisjoint(holdout_ids)


def test_vitest_eval_file() -> None:
    """Run the routing eval when the app dependencies are installed.

    The repository gate job installs Python only. It still runs the checksum
    tests above. This step needs app/node_modules, so it skips there.
    """
    if not (APP / "node_modules" / ".bin" / "vitest").is_file():
        pytest.skip("app dependencies are not installed")
    completed = subprocess.run(
        ["npm", "test", "--", "test/eval-handover.test.ts"],
        cwd=APP,
        check=False,
        text=True,
        capture_output=True,
    )
    print(completed.stdout)
    print(completed.stderr)
    assert completed.returncode == 0, completed.stderr
