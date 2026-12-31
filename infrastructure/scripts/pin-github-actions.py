#!/usr/bin/env python3

import re
import subprocess
from pathlib import Path

pattern = re.compile(
    r"^([ \t]*(?:-[ \t]*)?uses:[ \t]*)"
    r"([\w.-]+/[\w./-]+)"
    r"@([\w./-]+)"
    r"([ \t]*(?:#.*)?)$",
    re.MULTILINE,
)

cache = {}

def resolve(action, ref):
    repo = "/".join(action.split("/")[:2])
    key = (repo, ref)

    if key in cache:
        return cache[key]

    output = subprocess.check_output(
        [
            "git", "ls-remote",
            f"https://github.com/{repo}.git",
            f"refs/tags/{ref}",
            f"refs/tags/{ref}^{{}}",
        ],
        text=True,
    )

    refs = {}

    for line in output.splitlines():
        sha, name = line.split()
        refs[name] = sha

    sha = (
        refs.get(f"refs/tags/{ref}^{{}}")
        or refs.get(f"refs/tags/{ref}")
    )

    if not sha or not re.fullmatch(r"[a-f0-9]{40}", sha):
        raise RuntimeError(
            f"Unable to resolve {action}@{ref}"
        )

    cache[key] = sha
    return sha

def replace(match):
    prefix, action, ref, comment = match.groups()

    if re.fullmatch(r"[a-f0-9]{40}", ref):
        return match.group(0)

    sha = resolve(action, ref)

    print(f"{action}@{ref} -> {sha}")

    suffix = f" # {ref}"

    if comment.strip():
        suffix += " | " + comment.strip().lstrip("#").strip()

    return f"{prefix}{action}@{sha}{suffix}"

def main():
    root = Path(".github/workflows")

    files = sorted(
        list(root.glob("*.yml"))
        + list(root.glob("*.yaml"))
    )

    updates = {}

    for path in files:
        original = path.read_text(encoding="utf-8")
        updated = pattern.sub(replace, original)

        if updated != original:
            updates[path] = updated

    for path, content in updates.items():
        path.write_text(
            content,
            encoding="utf-8",
            newline="\n",
        )

        print(f"Updated: {path}")

    print(f"Updated workflows: {len(updates)}")

if __name__ == "__main__":
    main()
