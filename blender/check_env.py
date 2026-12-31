"""Check Blender environment, NumPy, and glTF 2.0 exporter compatibility.

Run with:
    blender --background --python blender/check_env.py
"""
from __future__ import annotations

import json
import sys

def main() -> int:
    report = {
        "python_version": sys.version.split()[0],
        "in_blender": False,
        "blender_version": None,
        "numpy_available": False,
        "numpy_version": None,
        "gltf_addon_available": False,
        "gltf_addon_version": None,
        "gltf_export_props": [],
        "supports_uncompressed_toggle": False,
        "warnings": [],
    }

    try:
        import numpy as np  # type: ignore
        report["numpy_available"] = True
        report["numpy_version"] = getattr(np, "__version__", "unknown")
    except Exception as exc:
        report["warnings"].append(f"numpy unavailable: {exc}")

    try:
        import bpy  # type: ignore
        report["in_blender"] = True
        report["blender_version"] = bpy.app.version_string
        ver = tuple(bpy.app.version)
        if ver[0] >= 5:
            report["warnings"].append(
                f"Running Blender {bpy.app.version_string}; verify .blend backward compatibility with DevBox 4.0.2."
            )
        elif ver < (4, 0, 0):
            report["warnings"].append(
                f"Running Blender {bpy.app.version_string}; older than DevBox baseline 4.0.2."
            )

        try:
            import addon_utils  # type: ignore
            for mod in addon_utils.modules():
                if mod.__name__ == "io_scene_gltf2":
                    report["gltf_addon_available"] = True
                    report["gltf_addon_version"] = list(mod.bl_info.get("version", ()))
                    break
        except Exception as exc:
            report["warnings"].append(f"addon_utils check failed: {exc}")

        op = getattr(getattr(bpy.ops, "export_scene", None), "gltf", None)
        if op is not None:
            rna = op.get_rna_type()
            props = sorted(rna.properties.keys())
            report["gltf_export_props"] = props
            report["supports_uncompressed_toggle"] = "export_draco_mesh_compression_enable" in props
        else:
            report["warnings"].append("bpy.ops.export_scene.gltf not registered")
    except ImportError:
        report["warnings"].append("Not running inside Blender; run via `blender --background --python blender/check_env.py`.")

    print(json.dumps(report, indent=2))
    if not report["in_blender"]:
        return 1
    if not report["gltf_addon_available"] or not report["gltf_export_props"]:
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
