"""Generate a minimal, NON-SHIPPED 2-bone skinned GLB pipeline test fixture.

Used strictly in Milestone B to verify:
  Blender 4.0.2 -> .blend -> export_glb.py (uncompressed .glb) -> validate_glb.py
  -> Three.js r128 GLTFLoader + safe SkinnedMesh cloning + AnimationMixer.

Run with:
    blender --background --factory-startup --python blender/make_test_rig.py
"""
from __future__ import annotations

import math
import subprocess
import sys
from pathlib import Path


def main() -> int:
    import bpy  # type: ignore

    repo_root = Path(__file__).resolve().parent.parent
    fixtures_dir = repo_root / "blender" / "fixtures"
    fixtures_dir.mkdir(parents=True, exist_ok=True)
    blend_path = fixtures_dir / "pipeline_test_rig.blend"
    glb_path = fixtures_dir / "pipeline_test_rig.glb"
    report_path = fixtures_dir / "pipeline_test_rig.export.json"

    bpy.ops.wm.read_factory_settings(use_empty=True)

    # Create a clean 2-bone vertical armature
    arm_data = bpy.data.armatures.new("FixtureArmatureData")
    arm_obj = bpy.data.objects.new("FixtureArmature", arm_data)
    bpy.context.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")
    b0 = arm_data.edit_bones.new("RootBone")
    b0.head = (0.0, 0.0, 0.0)
    b0.tail = (0.0, 0.0, 1.0)
    b1 = arm_data.edit_bones.new("UpperBone")
    b1.head = (0.0, 0.0, 1.0)
    b1.tail = (0.0, 0.0, 2.0)
    b1.parent = b0
    b1.use_connect = True
    bpy.ops.object.mode_set(mode="OBJECT")

    # Create a segmented, UV-mapped cylinder mesh via bmesh (headless-safe)
    import bmesh  # type: ignore

    bm = bmesh.new()
    segs = 12
    rings = 5
    radius = 0.22
    height = 2.0
    uv_layer = bm.loops.layers.uv.new("UVMap")
    ring_verts = []
    for r in range(rings + 1):
        z = (r / rings) * height
        row = []
        for s in range(segs):
            ang = (2.0 * math.pi * s) / segs
            row.append(bm.verts.new((radius * math.cos(ang), radius * math.sin(ang), z)))
        ring_verts.append(row)

    for r in range(rings):
        v0 = r / rings
        v1 = (r + 1) / rings
        for s in range(segs):
            s_next = (s + 1) % segs
            u0 = s / segs
            u1 = (s + 1) / segs
            f = bm.faces.new((
                ring_verts[r][s],
                ring_verts[r][s_next],
                ring_verts[r + 1][s_next],
                ring_verts[r + 1][s],
            ))
            f.smooth = True
            for loop, uv in zip(f.loops, ((u0, v0), (u1, v0), (u1, v1), (u0, v1))):
                loop[uv_layer].uv = uv

    # Cap bottom and top
    f_bot = bm.faces.new(list(reversed(ring_verts[0])))
    for loop in f_bot.loops:
        loop[uv_layer].uv = (0.5 + loop.vert.co.x, 0.5 + loop.vert.co.y)
    f_top = bm.faces.new(ring_verts[-1])
    for loop in f_top.loops:
        loop[uv_layer].uv = (0.5 + loop.vert.co.x, 0.5 + loop.vert.co.y)

    mesh_data = bpy.data.meshes.new("FixtureMeshData")
    bm.to_mesh(mesh_data)
    bm.free()
    mesh_obj = bpy.data.objects.new("FixtureMesh", mesh_data)
    bpy.context.collection.objects.link(mesh_obj)

    # Principled BSDF material (version-safe)
    mat = bpy.data.materials.new("FixtureMaterial")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf and "Base Color" in bsdf.inputs:
        bsdf.inputs["Base Color"].default_value = (0.22, 0.81, 0.77, 1.0)
    if bsdf and "Roughness" in bsdf.inputs:
        bsdf.inputs["Roughness"].default_value = 0.45
    mesh_obj.data.materials.append(mat)

    # Create explicit vertex weights for RootBone & UpperBone
    vg_root = mesh_obj.vertex_groups.new(name="RootBone")
    vg_upper = mesh_obj.vertex_groups.new(name="UpperBone")
    for v in mesh_obj.data.vertices:
        z_world = v.co.z
        t = max(0.0, min(1.0, (z_world - 0.6) / 0.8))
        w_upper = t
        w_root = 1.0 - t
        if w_root > 0.001:
            vg_root.add([v.index], w_root, "REPLACE")
        if w_upper > 0.001:
            vg_upper.add([v.index], w_upper, "REPLACE")

    # Parent mesh to armature with Armature modifier
    mesh_obj.parent = arm_obj
    mod = mesh_obj.modifiers.new(name="Armature", type="ARMATURE")
    mod.object = arm_obj

    # Keyframe a simple 24-fps, 1.0-second wave action
    scene = bpy.context.scene
    scene.render.fps = 24
    scene.frame_start = 1
    scene.frame_end = 25

    action = bpy.data.actions.new(name="FixtureWave")
    arm_obj.animation_data_create()
    arm_obj.animation_data.action = action

    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    pose_upper = arm_obj.pose.bones["UpperBone"]
    pose_upper.rotation_mode = "XYZ"

    for frame, angle_deg in [(1, 0.0), (7, 32.0), (13, 0.0), (19, -32.0), (25, 0.0)]:
        scene.frame_set(frame)
        pose_upper.rotation_euler = (math.radians(angle_deg), 0.0, 0.0)
        pose_upper.keyframe_insert(data_path="rotation_euler", frame=frame)

    bpy.ops.object.mode_set(mode="OBJECT")

    # Push action to NLA strip so glTF exports it deterministically by name
    track = arm_obj.animation_data.nla_tracks.new()
    track.name = "FixtureWave"
    strip = track.strips.new(action.name, 1, action)
    strip.name = "FixtureWave"
    arm_obj.animation_data.action = None

    bpy.ops.wm.save_as_mainfile(filepath=str(blend_path))
    print(f"Saved fixture blend: {blend_path}")

    # Export using the standard export_glb.py script
    cmd = [
        bpy.app.binary_path,
        "--background",
        str(blend_path),
        "--python",
        str(repo_root / "blender" / "export_glb.py"),
        "--",
        "--output",
        str(glb_path),
        "--report",
        str(report_path),
    ]
    res = subprocess.run(cmd, check=False)
    return res.returncode


if __name__ == "__main__":
    sys.exit(main())
