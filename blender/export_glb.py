"""Deterministic, version-aware Blender (.blend -> uncompressed .glb) exporter.

Run with:
    blender --background source.blend --python blender/export_glb.py -- \\
        --output out.glb [--report out.report.json] [--selected-only] [--no-apply-modifiers]
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path


def parse_args() -> argparse.Namespace:
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1:]
    else:
        argv = []
    parser = argparse.ArgumentParser(description="Export current .blend scene to uncompressed GLB.")
    parser.add_argument("--output", required=True, help="Output .glb path")
    parser.add_argument("--report", default="", help="Optional JSON report path")
    parser.add_argument("--selected-only", action="store_true", help="Export only selected objects")
    parser.add_argument("--no-apply-modifiers", action="store_true", help="Do not apply modifiers on export")
    parser.add_argument("--no-animations", action="store_true", help="Exclude animations")
    parser.add_argument("--no-skins", action="store_true", help="Exclude skinning/armature weights")
    parser.add_argument("--allow-draco", action="store_true", help="Allow Draco (disabled by default in Milestone B)")
    return parser.parse_args(argv)


def main() -> int:
    import bpy  # type: ignore

    args = parse_args()
    out_path = Path(args.output).resolve()
    out_path.parent.mkdir(parents=True, exist_ok=True)

    op = bpy.ops.export_scene.gltf
    available = set(op.get_rna_type().properties.keys())

    # Desired glTF 2.0 export options; only pass keys supported by this Blender version.
    desired = {
        "filepath": str(out_path),
        "export_format": "GLB",
        "use_selection": bool(args.selected_only),
        "export_yup": True,
        "export_apply": not args.no_apply_modifiers,
        "export_texcoords": True,
        "export_normals": True,
        "export_tangents": False,
        "export_materials": "EXPORT",
        "export_colors": True,
        "export_cameras": False,
        "export_lights": False,
        "export_skins": not args.no_skins,
        "export_all_influences": False,
        "export_morph": True,
        "export_morph_normal": True,
        "export_animations": not args.no_animations,
        "export_frame_range": False,
        "export_force_sampling": True,
        "export_nla_strips": True,
        "export_optimize_animation_size": True,
        "export_draco_mesh_compression_enable": bool(args.allow_draco),
        "export_image_format": "AUTO",
    }

    kwargs = {k: v for k, v in desired.items() if k in available}
    skipped = sorted(k for k in desired.keys() if k not in available)

    # Note: In Blender 4.0+, export_apply=True strips modifiers; if skinned meshes have
    # armature modifiers, disable export_apply automatically so skin binding stays intact.
    has_armature_modifier = any(
        obj.type == "MESH" and any(m.type == "ARMATURE" for m in obj.modifiers)
        for obj in bpy.data.objects
    )
    if has_armature_modifier and kwargs.get("export_apply"):
        kwargs["export_apply"] = False

    res = op(**kwargs)
    if "FINISHED" not in res:
        print(f"ERROR: glTF export returned {res}", file=sys.stderr)
        return 1

    armatures = [o.name for o in bpy.data.objects if o.type == "ARMATURE"]
    meshes = [o.name for o in bpy.data.objects if o.type == "MESH"]
    actions = [a.name for a in bpy.data.actions]

    report = {
        "source_blend": bpy.data.filepath or "(unsaved)",
        "output_glb": str(out_path),
        "output_bytes": out_path.stat().st_size if out_path.is_file() else 0,
        "blender_version": bpy.app.version_string,
        "draco_enabled": bool(kwargs.get("export_draco_mesh_compression_enable", False)),
        "has_armature_modifier": has_armature_modifier,
        "applied_options": kwargs,
        "skipped_options_for_version": skipped,
        "scene_summary": {
            "meshes": meshes,
            "armatures": armatures,
            "actions": actions,
        },
    }

    if args.report:
        rp = Path(args.report).resolve()
        rp.parent.mkdir(parents=True, exist_ok=True)
        rp.write_text(json.dumps(report, indent=2), encoding="utf-8")

    print(json.dumps(report, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
