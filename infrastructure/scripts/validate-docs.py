#!/usr/bin/env python3

from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[2]

required = [
    "docs/cloud/kubernetes.md",
    "docs/cloud/adr/0006-kubernetes-helm.md",
    "docs/cloud/releases/v0.6.0.md",

    "docs/cloud/cicd.md",
    "docs/cloud/adr/0005-immutable-delivery.md",
    "docs/cloud/releases/v0.5.0.md",

    "docs/cloud/releases/v0.4.0.md",
    "docs/cloud/adr/0004-multiarch-containers.md",
    "docs/cloud/containers.md",
    "docs/cloud/releases/v0.3.0.md",
    "docs/cloud/adr/0003-oci-multicloud.md",
    "docs/cloud/oci.md",
    "README.md",
    "infrastructure/README.md",
    "infrastructure/SECURITY.md",
    "infrastructure/CHANGELOG.md",
    "docs/cloud/architecture.md",
    "docs/cloud/roadmap.md",
    "docs/cloud/adr/0001-cloud-agnostic-foundations.md",
    "docs/cloud/releases/v0.1.0.md",
    "docs/cloud/releases/v0.1.1.md",
    "docs/cloud/aws.md",
    "docs/cloud/cost-management.md",
    "docs/cloud/adr/0002-aws-single-instance.md",
    "docs/cloud/releases/v0.2.0.md",

]

errors = []

for name in required:
    path = ROOT / name

    if not path.is_file():
        errors.append(f"Missing file: {name}")
        continue

    content = path.read_text(encoding="utf-8")
    fence = None

    for number, line in enumerate(content.splitlines(), 1):
        match = re.match(r"^\s{0,3}(`{3,}|~{3,})(.*)$", line)

        if not match:
            continue

        marker, suffix = match.groups()

        if fence is None:
            fence = marker
        elif (
            marker[0] == fence[0]
            and len(marker) >= len(fence)
            and not suffix.strip()
        ):
            fence = None

    if fence is not None:
        errors.append(f"Unclosed Markdown fence: {name}")

    if name == "docs/cloud/architecture.md":
        if "cat > docs/cloud/" in content:
            errors.append(f"Unexpected shell instructions: {name}")

        if not re.search(r"(?m)^(?:`{3,}|~{3,})mermaid\s*$", content):
            errors.append(f"Missing Mermaid diagram: {name}")

    print(f"Checked: {name}")

if errors:
    for error in errors:
        print(f"ERROR: {error}", file=sys.stderr)
    sys.exit(1)

print("Documentation integrity checks passed.")
