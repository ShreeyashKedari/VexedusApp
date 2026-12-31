"""Validate VEXEDUS docs/assets-manifest.json schema using Python 3 stdlib only.

Usage:
    python3 blender/validate_manifest.py [docs/assets-manifest.json]
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

REQUIRED_ASSET_FIELDS = [
    "id",
    "role",
    "source_url",
    "license",
    "attribution",
    "format",
    "compression",
    "poly_count",
    "texture_budget",
    "rig_status",
    "animations",
    "android_tier",
    "blender_version",
    "shipped_in_apk",
]

VALID_TIERS = {"low", "medium", "high", "ultra", "all"}
VALID_RIG_STATUS = {"static", "rigged", "skinned", "procedural"}
VALID_COMPRESSIONS = {"none", "uncompressed", "draco", "ktx2"}


def validate_manifest(data: dict) -> list[str]:
    errors: list[str] = []
    if not isinstance(data, dict):
        return ["Manifest root must be a JSON object."]
    if "schema_version" not in data:
        errors.append("Missing top-level 'schema_version'.")
    assets = data.get("assets")
    if not isinstance(assets, list) or len(assets) == 0:
        errors.append("Top-level 'assets' must be a non-empty list.")
        return errors

    seen_ids = set()
    for idx, entry in enumerate(assets):
        prefix = f"assets[{idx}]"
        if not isinstance(entry, dict):
            errors.append(f"{prefix}: entry must be an object.")
            continue
        for field in REQUIRED_ASSET_FIELDS:
            if field not in entry:
                errors.append(f"{prefix}: missing required field '{field}'.")
        aid = entry.get("id")
        if not isinstance(aid, str) or not aid.strip():
            errors.append(f"{prefix}: 'id' must be a non-empty string.")
        elif aid in seen_ids:
            errors.append(f"{prefix}: duplicate id '{aid}'.")
        else:
            seen_ids.add(aid)

        if entry.get("android_tier") not in VALID_TIERS:
            errors.append(f"{prefix}: invalid android_tier {entry.get('android_tier')!r}.")
        if entry.get("rig_status") not in VALID_RIG_STATUS:
            errors.append(f"{prefix}: invalid rig_status {entry.get('rig_status')!r}.")
        if entry.get("compression") not in VALID_COMPRESSIONS:
            errors.append(f"{prefix}: invalid compression {entry.get('compression')!r}.")
        if entry.get("compression") == "draco" and entry.get("shipped_in_apk"):
            errors.append(f"{prefix}: Draco compression is disallowed for shipped APK assets in Milestone B.")
        if not isinstance(entry.get("animations"), list):
            errors.append(f"{prefix}: 'animations' must be a list.")
        if not isinstance(entry.get("shipped_in_apk"), bool):
            errors.append(f"{prefix}: 'shipped_in_apk' must be a boolean.")
        if not isinstance(entry.get("source_url"), str) or not entry["source_url"].strip():
            errors.append(f"{prefix}: 'source_url' must be a non-empty string.")
        if not isinstance(entry.get("license"), str) or not entry["license"].strip():
            errors.append(f"{prefix}: 'license' must be a non-empty string.")
        if not isinstance(entry.get("attribution"), str) or not entry["attribution"].strip():
            errors.append(f"{prefix}: 'attribution' must be a non-empty string.")

    return errors


def main() -> int:
    path = Path(sys.argv[1] if len(sys.argv) > 1 else "docs/assets-manifest.json")
    if not path.is_file():
        print(f"ERROR: manifest not found: {path}", file=sys.stderr)
        return 1
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except Exception as exc:
        print(f"ERROR: invalid JSON in {path}: {exc}", file=sys.stderr)
        return 1

    errors = validate_manifest(data)
    if errors:
        print(json.dumps({"valid": False, "file": str(path), "errors": errors}, indent=2))
        return 1
    print(json.dumps({
        "valid": True,
        "file": str(path),
        "schema_version": data.get("schema_version"),
        "asset_count": len(data.get("assets", [])),
        "asset_ids": [a.get("id") for a in data.get("assets", [])],
    }, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
