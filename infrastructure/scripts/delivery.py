#!/usr/bin/env python3

"""Validate immutable CollabSpace delivery artifacts."""

import argparse
import json
import re
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
POLICY_PATH = ROOT / "infrastructure/delivery/policy.json"

DIGEST_PATTERN = re.compile(r"sha256:[a-f0-9]{64}")
VERSION_PATTERN = re.compile(r"cloud-v\d+\.\d+\.\d+")


def load_policy():
    with POLICY_PATH.open(encoding="utf-8") as stream:
        return json.load(stream)


def validate_digest(value):
    if not isinstance(value, str):
        raise ValueError("Digest must be a string")

    if not DIGEST_PATTERN.fullmatch(value):
        raise ValueError("Invalid SHA256 digest")

    return value


def validate_version(value):
    if not isinstance(value, str):
        raise ValueError("Version must be a string")

    if not VERSION_PATTERN.fullmatch(value):
        raise ValueError("Invalid cloud release version")

    return value


def validate_environment(value, policy):
    if value not in policy["environments"]:
        raise ValueError("Unsupported delivery environment")

    return value


def validate_manifest(manifest, policy):
    required = set(policy["required_platforms"])
    found = set()

    for item in manifest.get("manifests", []):
        platform = item.get("platform", {})
        os_name = platform.get("os")
        architecture = platform.get("architecture")

        if os_name == "unknown" and architecture == "unknown":
            continue

        if not os_name or not architecture:
            raise ValueError("Missing platform metadata")

        name = f"{os_name}/{architecture}"

        if name in found:
            raise ValueError(f"Duplicate platform: {name}")

        validate_digest(item.get("digest"))
        found.add(name)

    if found != required:
        raise ValueError(
            f"Expected platforms {sorted(required)}, "
            f"received {sorted(found)}"
        )

    return sorted(found)


def main():
    parser = argparse.ArgumentParser(
        description="CollabSpace delivery validation"
    )

    commands = parser.add_subparsers(
        dest="command",
        required=True,
    )

    digest = commands.add_parser("digest")
    digest.add_argument("value")

    version = commands.add_parser("version")
    version.add_argument("value")

    environment = commands.add_parser("environment")
    environment.add_argument("value")

    manifest = commands.add_parser("manifest")
    manifest.add_argument("path", type=Path)

    args = parser.parse_args()
    policy = load_policy()

    try:
        if args.command == "digest":
            print(validate_digest(args.value))

        elif args.command == "version":
            print(validate_version(args.value))

        elif args.command == "environment":
            name = validate_environment(args.value, policy)
            print(policy["environments"][name]["tag"])

        elif args.command == "manifest":
            data = json.loads(
                args.path.read_text(encoding="utf-8")
            )
            platforms = validate_manifest(data, policy)
            print("Validated platforms:", ", ".join(platforms))

    except (ValueError, OSError, KeyError, TypeError) as error:
        parser.exit(1, f"Delivery validation failed: {error}\n")


if __name__ == "__main__":
    main()
