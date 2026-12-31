import sys
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]

sys.path.insert(
    0,
    str(ROOT / "infrastructure/scripts"),
)

from delivery import (
    load_policy,
    validate_digest,
    validate_version,
    validate_environment,
    validate_manifest,
)


DIGEST = "sha256:" + "a" * 64


def descriptor(architecture, os_name="linux"):
    return {
        "digest": DIGEST,
        "platform": {
            "os": os_name,
            "architecture": architecture,
        },
    }


class DeliveryTests(unittest.TestCase):

    def setUp(self):
        self.policy = load_policy()

    def test_valid_digest(self):
        self.assertEqual(validate_digest(DIGEST), DIGEST)

    def test_mutable_tag_rejected(self):
        with self.assertRaises(ValueError):
            validate_digest("latest")

    def test_invalid_digest_rejected(self):
        with self.assertRaises(ValueError):
            validate_digest("sha256:invalid")

    def test_valid_version(self):
        self.assertEqual(
            validate_version("cloud-v0.5.0"),
            "cloud-v0.5.0",
        )

    def test_invalid_version(self):
        with self.assertRaises(ValueError):
            validate_version("mobile-v0.7.0")

    def test_staging_environment(self):
        self.assertEqual(
            validate_environment("staging", self.policy),
            "staging",
        )

    def test_production_environment(self):
        self.assertEqual(
            validate_environment("production", self.policy),
            "production",
        )

    def test_unknown_environment(self):
        with self.assertRaises(ValueError):
            validate_environment("unknown", self.policy)

    def test_multiarch_manifest(self):
        manifest = {
            "manifests": [
                descriptor("amd64"),
                descriptor("arm64"),
            ],
        }

        self.assertEqual(
            validate_manifest(manifest, self.policy),
            ["linux/amd64", "linux/arm64"],
        )

    def test_missing_platform(self):
        with self.assertRaises(ValueError):
            validate_manifest(
                {"manifests": [descriptor("amd64")]},
                self.policy,
            )

    def test_duplicate_platform(self):
        with self.assertRaises(ValueError):
            validate_manifest(
                {
                    "manifests": [
                        descriptor("amd64"),
                        descriptor("amd64"),
                        descriptor("arm64"),
                    ],
                },
                self.policy,
            )

    def test_attestation_descriptor(self):
        manifest = {
            "manifests": [
                descriptor("amd64"),
                descriptor("arm64"),
                descriptor("unknown", "unknown"),
            ],
        }

        self.assertEqual(
            len(validate_manifest(manifest, self.policy)),
            2,
        )

    def test_unexpected_platform(self):
        with self.assertRaises(ValueError):
            validate_manifest(
                {
                    "manifests": [
                        descriptor("amd64"),
                        descriptor("arm64"),
                        descriptor("386"),
                    ],
                },
                self.policy,
            )

    def test_cloud_provisioning_disabled(self):
        self.assertFalse(
            self.policy["security"][
                "cloud_provisioning_enabled"
            ]
        )


if __name__ == "__main__":
    unittest.main()
