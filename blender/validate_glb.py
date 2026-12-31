"""Validate binary GLB (glTF 2.0) files using Python 3 stdlib only.

Checks:
- Binary magic (0x46546C67 / 'glTF'), version 2, declared byte length
- JSON chunk presence and optional BIN chunk integrity
- Compression policy (rejects KHR_draco_mesh_compression unless --allow-draco)
- Node hierarchy, meshes, triangle/vertex counts, skins/joints, animation clips
- Optional quality-tier triangle/texture budget checks

Usage:
    python3 blender/validate_glb.py path/to/file.glb [--tier medium]
        [--require-skin] [--require-animation] [--allow-draco] [--json]
"""
from __future__ import annotations

import argparse
import json
import struct
import sys
from pathlib import Path

TIER_BUDGETS = {
    "low": {"max_triangles": 25000, "max_bytes": 4 * 1024 * 1024, "max_draw_primitives": 24},
    "medium": {"max_triangles": 60000, "max_bytes": 8 * 1024 * 1024, "max_draw_primitives": 48},
    "high": {"max_triangles": 120000, "max_bytes": 16 * 1024 * 1024, "max_draw_primitives": 96},
    "ultra": {"max_triangles": 250000, "max_bytes": 32 * 1024 * 1024, "max_draw_primitives": 192},
}

CHUNK_JSON = 0x4E4F534A
CHUNK_BIN = 0x004E4942
GLB_MAGIC = b"glTF"


def inspect_glb(path: Path) -> dict:
    data = path.read_bytes()
    size = len(data)
    if size < 20:
        raise ValueError(f"File too small for GLB header: {size} bytes")

    magic = data[:4]
    version, declared_length = struct.unpack_from("<II", data, 4)
    if magic != GLB_MAGIC:
        raise ValueError(f"Invalid GLB magic: {magic!r} (expected b'glTF')")
    if version != 2:
        raise ValueError(f"Unsupported glTF binary version: {version} (expected 2)")
    if declared_length != size:
        raise ValueError(f"Declared length {declared_length} != actual size {size}")

    offset = 12
    gltf = None
    bin_bytes = 0
    while offset < size:
        if offset + 8 > size:
            raise ValueError(f"Truncated chunk header at offset {offset}")
        chunk_len, chunk_type = struct.unpack_from("<II", data, offset)
        offset += 8
        if offset + chunk_len > size:
            raise ValueError(f"Truncated chunk body at offset {offset} (need {chunk_len} bytes)")
        payload = data[offset:offset + chunk_len]
        offset += chunk_len
        if chunk_type == CHUNK_JSON:
            gltf = json.loads(payload.decode("utf-8").rstrip(" \0"))
        elif chunk_type == CHUNK_BIN:
            bin_bytes += chunk_len

    if gltf is None:
        raise ValueError("Missing JSON chunk in GLB")

    accessors = gltf.get("accessors", [])
    meshes = gltf.get("meshes", [])
    nodes = gltf.get("nodes", [])
    skins = gltf.get("skins", [])
    animations = gltf.get("animations", [])
    images = gltf.get("images", [])
    materials = gltf.get("materials", [])
    extensions_used = gltf.get("extensionsUsed", [])
    extensions_required = gltf.get("extensionsRequired", [])

    total_vertices = 0
    total_triangles = 0
    primitive_count = 0
    has_normals = True
    has_uvs = True
    has_skin_weights = False

    for m in meshes:
        for prim in m.get("primitives", []):
            primitive_count += 1
            attrs = prim.get("attributes", {})
            pos_idx = attrs.get("POSITION")
            if pos_idx is not None and pos_idx < len(accessors):
                v_count = accessors[pos_idx].get("count", 0)
            else:
                v_count = 0
            total_vertices += v_count
            if "NORMAL" not in attrs:
                has_normals = False
            if "TEXCOORD_0" not in attrs:
                has_uvs = False
            if "JOINTS_0" in attrs and "WEIGHTS_0" in attrs:
                has_skin_weights = True
            idx_acc = prim.get("indices")
            mode = prim.get("mode", 4)  # 4 = TRIANGLES
            if mode == 4:
                if idx_acc is not None and idx_acc < len(accessors):
                    total_triangles += accessors[idx_acc].get("count", 0) // 3
                else:
                    total_triangles += v_count // 3

    anim_summaries = []
    for a in animations:
        samplers = a.get("samplers", [])
        channels = a.get("channels", [])
        max_time = 0.0
        for s in samplers:
            in_idx = s.get("input")
            if in_idx is not None and in_idx < len(accessors):
                mx = accessors[in_idx].get("max")
                if isinstance(mx, list) and mx:
                    max_time = max(max_time, float(mx[0]))
        anim_summaries.append({
            "name": a.get("name", "(unnamed)"),
            "channels": len(channels),
            "samplers": len(samplers),
            "duration_sec": round(max_time, 4),
        })

    return {
        "file": str(path),
        "bytes": size,
        "magic": magic.hex(),
        "version": version,
        "bin_bytes": bin_bytes,
        "generator": gltf.get("asset", {}).get("generator", ""),
        "copyright": gltf.get("asset", {}).get("copyright", ""),
        "extensions_used": extensions_used,
        "extensions_required": extensions_required,
        "node_count": len(nodes),
        "named_nodes": [n.get("name") for n in nodes if n.get("name")],
        "mesh_count": len(meshes),
        "primitive_count": primitive_count,
        "total_vertices": total_vertices,
        "total_triangles": total_triangles,
        "has_normals": has_normals if primitive_count > 0 else False,
        "has_uvs": has_uvs if primitive_count > 0 else False,
        "material_count": len(materials),
        "image_count": len(images),
        "skin_count": len(skins),
        "joint_counts": [len(s.get("joints", [])) for s in skins],
        "has_skin_weights": has_skin_weights,
        "animation_count": len(animations),
        "animations": anim_summaries,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Validate GLB binary structure, rigs, animations, and budgets.")
    parser.add_argument("glb", help="Path to .glb file")
    parser.add_argument("--tier", choices=sorted(TIER_BUDGETS.keys()), default="medium")
    parser.add_argument("--require-skin", action="store_true")
    parser.add_argument("--require-animation", action="store_true")
    parser.add_argument("--allow-draco", action="store_true")
    parser.add_argument("--json", action="store_true", help="Output raw JSON report only")
    args = parser.parse_args()

    path = Path(args.glb)
    if not path.is_file():
        print(f"ERROR: file not found: {path}", file=sys.stderr)
        return 1

    errors = []
    warnings = []
    try:
        report = inspect_glb(path)
    except Exception as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1

    uses_draco = (
        "KHR_draco_mesh_compression" in report["extensions_used"]
        or "KHR_draco_mesh_compression" in report["extensions_required"]
    )
    if uses_draco and not args.allow_draco:
        errors.append("Draco compression detected (KHR_draco_mesh_compression); disallowed under uncompressed-GLB policy.")

    if report["mesh_count"] == 0:
        errors.append("GLB contains zero meshes.")
    if report["total_triangles"] == 0:
        errors.append("GLB contains zero triangles.")
    if not report["has_normals"]:
        warnings.append("One or more primitives lack NORMAL attributes.")
    if not report["has_uvs"]:
        warnings.append("One or more primitives lack TEXCOORD_0 attributes.")

    if args.require_skin and (report["skin_count"] == 0 or not report["has_skin_weights"]):
        errors.append("Skinning required but GLB lacks skins or JOINTS_0/WEIGHTS_0 attributes.")
    if args.require_animation and report["animation_count"] == 0:
        errors.append("Animation required but GLB contains zero animation clips.")

    budget = TIER_BUDGETS[args.tier]
    if report["total_triangles"] > budget["max_triangles"]:
        errors.append(f"Triangle count {report['total_triangles']} exceeds {args.tier} budget {budget['max_triangles']}.")
    if report["bytes"] > budget["max_bytes"]:
        errors.append(f"File size {report['bytes']} exceeds {args.tier} budget {budget['max_bytes']} bytes.")
    if report["primitive_count"] > budget["max_draw_primitives"]:
        warnings.append(f"Primitive count {report['primitive_count']} exceeds {args.tier} guideline {budget['max_draw_primitives']}.")

    report["tier"] = args.tier
    report["errors"] = errors
    report["warnings"] = warnings
    report["valid"] = len(errors) == 0

    print(json.dumps(report, indent=2))
    return 0 if report["valid"] else 1


if __name__ == "__main__":
    sys.exit(main())
