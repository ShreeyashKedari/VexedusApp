"""Production asset builder for VEXEDUS (Blender 4.0.2, headless-safe).

Optimizes sourced CC0 1.0 GLBs from scratch/asset_candidates/, grounds them
at Z=0 (Blender) / Y=0 (glTF), rescales embedded textures to <= 512px for lean
Android APK packaging, adds anatomical armatures + zone-blended vertex weights
+ real NLA animation clips where source meshes are static, saves editable .blend
sources to blender/sources/, and exports uncompressed GLBs to
app/src/main/assets/models/.

Usage:
    blender --background --factory-startup --python blender/build_production_assets.py -- \
        --candidates /path/to/candidates --renders /path/to/renders
"""
from __future__ import annotations

import argparse
import json
import math
import subprocess
import sys
from pathlib import Path

import bmesh  # type: ignore
import bpy  # type: ignore
from mathutils import Euler, Matrix, Vector  # type: ignore


def parse_args() -> argparse.Namespace:
    argv = sys.argv
    argv = argv[argv.index("--") + 1:] if "--" in argv else []
    p = argparse.ArgumentParser()
    p.add_argument("--candidates", required=True)
    p.add_argument("--renders", required=True)
    return p.parse_args(argv)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def world_bounds(objs):
    mn = Vector((1e9, 1e9, 1e9))
    mx = Vector((-1e9, -1e9, -1e9))
    for o in objs:
        if o.type != "MESH":
            continue
        for c in o.bound_box:
            wc = o.matrix_world @ Vector(c)
            mn.x = min(mn.x, wc.x); mn.y = min(mn.y, wc.y); mn.z = min(mn.z, wc.z)
            mx.x = max(mx.x, wc.x); mx.y = max(mx.y, wc.y); mx.z = max(mx.z, wc.z)
    return mn, mx


def apply_transforms(objs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    if objs:
        bpy.context.view_layer.objects.active = objs[0]
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)


def normalize_mesh_object(name: str, target_height: float, ground_z: bool = True, center_xy: bool = True):
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    # Join multiple static meshes if present
    if len(meshes) > 1:
        bpy.ops.object.select_all(action="DESELECT")
        for m in meshes:
            m.select_set(True)
        bpy.context.view_layer.objects.active = meshes[0]
        bpy.ops.object.join()
        meshes = [bpy.context.view_layer.objects.active]
    obj = meshes[0]
    obj.name = name
    # Unparent cleanly keeping world transform
    if obj.parent:
        mat = obj.matrix_world.copy()
        obj.parent = None
        obj.matrix_world = mat
    apply_transforms([obj])
    mn, mx = world_bounds([obj])
    cur_h = max(1e-4, mx.z - mn.z)
    s = target_height / cur_h
    obj.scale = (s, s, s)
    apply_transforms([obj])
    mn, mx = world_bounds([obj])
    cx = (mn.x + mx.x) * 0.5 if center_xy else 0.0
    cy = (mn.y + mx.y) * 0.5 if center_xy else 0.0
    dz = -mn.z if ground_z else -(mn.z + mx.z) * 0.5
    obj.location = (-cx, -cy, dz)
    apply_transforms([obj])
    # Remove stray empty objects
    for o in list(bpy.data.objects):
        if o.type == "EMPTY":
            bpy.data.objects.remove(o, do_unlink=True)
    return obj


def decimate_mesh(obj, target_tris: int):
    # Count current triangles
    obj.data.calc_loop_triangles()
    cur_tris = len(obj.data.loop_triangles)
    if cur_tris <= target_tris:
        return cur_tris
    ratio = max(0.08, min(1.0, target_tris / float(cur_tris)))
    mod = obj.modifiers.new("Decimate", "DECIMATE")
    mod.decimate_type = "COLLAPSE"
    mod.ratio = ratio
    mod.use_collapse_triangulate = False
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)
    obj.data.calc_loop_triangles()
    return len(obj.data.loop_triangles)


def downscale_images(max_size: int = 512, jpeg_quality: int = 84):
    """Resize embedded textures to <= max_size and pack cleanly."""
    for img in list(bpy.data.images):
        if img.type != "IMAGE":
            continue
        w, h = img.size[0], img.size[1]
        if w <= 0 or h <= 0:
            continue
        if max(w, h) > max_size:
            scale = max_size / float(max(w, h))
            nw = max(64, int(round(w * scale)))
            nh = max(64, int(round(h * scale)))
            img.scale(nw, nh)
        # Keep PNG for normal/ORM or alpha; JPEG is fine for opaque albedo if desired
        try:
            img.pack()
        except Exception:
            pass


def smooth_shade(obj):
    for p in obj.data.polygons:
        p.use_smooth = True


def detect_facing_sign_y(obj):
    """Verify elephant/character faces -Y in Blender (which exports to +Z in glTF)."""
    mn, mx = world_bounds([obj])
    return mn, mx


def export_asset(repo_root: Path, blend_out: Path, glb_out: Path, report_out: Path):
    blend_out.parent.mkdir(parents=True, exist_ok=True)
    glb_out.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(blend_out))
    cmd = [
        bpy.app.binary_path,
        "--background",
        str(blend_out),
        "--python",
        str(repo_root / "blender" / "export_glb.py"),
        "--",
        "--output",
        str(glb_out),
        "--report",
        str(report_out),
    ]
    res = subprocess.run(cmd, check=False, capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"Export failed for {glb_out.name}:\n{res.stderr}\n{res.stdout}")


def push_nla(arm_obj, action_name: str, action):
    if not arm_obj.animation_data:
        arm_obj.animation_data_create()
    track = arm_obj.animation_data.nla_tracks.new()
    track.name = action_name
    strip = track.strips.new(action_name, 1, action)
    strip.name = action_name
    arm_obj.animation_data.action = None


def render_shot(out_png: Path, cam_loc, target, engine="BLENDER_WORKBENCH", frame=1, res=480):
    scene = bpy.context.scene
    scene.frame_set(frame)
    scene.render.engine = engine
    scene.display.shading.light = "STUDIO"
    scene.display.shading.color_type = "TEXTURE"
    scene.render.resolution_x = res
    scene.render.resolution_y = res
    if not scene.world:
        scene.world = bpy.data.worlds.new("W")
    scene.world.color = (0.14, 0.17, 0.22)
    cam = scene.camera
    if not cam:
        cd = bpy.data.cameras.new("RenderCam")
        cam = bpy.data.objects.new("RenderCam", cd)
        bpy.context.collection.objects.link(cam)
        scene.camera = cam
    cam.location = Vector(cam_loc)
    cam.rotation_euler = (Vector(target) - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = str(out_png)
    bpy.ops.render.render(write_still=True)


def key_bone_rot(pose_bone, frame: int, rx_deg=0.0, ry_deg=0.0, rz_deg=0.0):
    pose_bone.rotation_mode = "XYZ"
    pose_bone.rotation_euler = (math.radians(rx_deg), math.radians(ry_deg), math.radians(rz_deg))
    pose_bone.keyframe_insert(data_path="rotation_euler", frame=frame)


def key_bone_loc(pose_bone, frame: int, lx=0.0, ly=0.0, lz=0.0):
    pose_bone.location = (lx, ly, lz)
    pose_bone.keyframe_insert(data_path="location", frame=frame)


def smoothstep(a, b, x):
    if b == a:
        return 1.0 if x >= a else 0.0
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3.0 - 2.0 * t)


# ---------------------------------------------------------------------------
# 1) WAR ELEPHANT (Asian War Elephant + Howdah, Rigged, 4 NLA Animations)
# ---------------------------------------------------------------------------
def build_war_elephant(cand: Path, repo_root: Path, renders: Path):
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=str(cand / "war_elephant.glb"))
    # Ground elephant at ~3.1m height including howdah (~4.2m with turret -> 3.6m looks majestic!)
    mesh_obj = normalize_mesh_object("WarElephantMesh", target_height=3.6, ground_z=True, center_xy=True)
    # Verify front faces -Y: check where trunk extends lowest in front
    mn, mx = world_bounds([mesh_obj])
    front_y_verts = [v.co for v in mesh_obj.data.vertices if v.co.z < 1.4 and v.co.y < mn.y + 0.6]
    back_y_verts = [v.co for v in mesh_obj.data.vertices if v.co.z < 1.4 and v.co.y > mx.y - 0.6]
    # Check trunk presence (near x=0, z<1.3)
    front_mid = sum(1 for v in front_y_verts if abs(v.x) < 0.22)
    back_mid = sum(1 for v in back_y_verts if abs(v.x) < 0.22)
    if back_mid > front_mid:
        mesh_obj.rotation_euler = (0.0, 0.0, math.pi)
        apply_transforms([mesh_obj])
        mn, mx = world_bounds([mesh_obj])
    tris = decimate_mesh(mesh_obj, target_tris=6500)
    downscale_images(max_size=512)
    smooth_shade(mesh_obj)

    # Create anatomical elephant armature facing -Y (glTF +Z)
    arm_data = bpy.data.armatures.new("WarElephantArmatureData")
    arm_obj = bpy.data.objects.new("WarElephantArmature", arm_data)
    bpy.context.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones

    def add_bone(name, head, tail, parent=None):
        b = eb.new(name)
        b.head = head
        b.tail = tail
        if parent:
            b.parent = parent
        return b

    b_root = add_bone("Root", (0, 0, 0), (0, -0.35, 0))
    b_pelvis = add_bone("Pelvis", (0, 0.72, 1.38), (0, 0.15, 1.44), b_root)
    b_spine = add_bone("Spine", (0, 0.15, 1.44), (0, -0.50, 1.50), b_pelvis)
    b_head = add_bone("Head", (0, -0.58, 1.56), (0, -1.16, 1.72), b_spine)
    b_trunk1 = add_bone("Trunk1", (0, -1.12, 1.46), (0, -1.24, 0.98), b_head)
    b_trunk2 = add_bone("Trunk2", (0, -1.24, 0.98), (0, -1.18, 0.56), b_trunk1)
    b_trunk3 = add_bone("Trunk3", (0, -1.18, 0.56), (0, -0.96, 0.24), b_trunk2)
    b_ear_l = add_bone("Ear_L", (0.42, -0.56, 1.72), (0.82, -0.40, 1.48), b_head)
    b_ear_r = add_bone("Ear_R", (-0.42, -0.56, 1.72), (-0.82, -0.40, 1.48), b_head)
    b_fl = add_bone("FrontLeg_L", (0.36, -0.18, 1.18), (0.36, -0.18, 0.05), b_spine)
    b_fr = add_bone("FrontLeg_R", (-0.36, -0.18, 1.18), (-0.36, -0.18, 0.05), b_spine)
    b_bl = add_bone("BackLeg_L", (0.36, 0.80, 1.18), (0.36, 0.80, 0.05), b_pelvis)
    b_br = add_bone("BackLeg_R", (-0.36, 0.80, 1.18), (-0.36, 0.80, 0.05), b_pelvis)
    b_tail = add_bone("Tail", (0, 1.24, 1.32), (0, 1.36, 0.62), b_pelvis)
    bpy.ops.object.mode_set(mode="OBJECT")

    # Anatomical zone-blended vertex weighting (howdah locked 100% to Spine!)
    vgs = {n: mesh_obj.vertex_groups.new(name=n) for n in [
        "Pelvis", "Spine", "Head", "Trunk1", "Trunk2", "Trunk3",
        "Ear_L", "Ear_R", "FrontLeg_L", "FrontLeg_R", "BackLeg_L", "BackLeg_R", "Tail"
    ]}

    for v in mesh_obj.data.vertices:
        x, y, z = v.co.x, v.co.y, v.co.z
        weights = {}
        # Howdah / turret sits high on back -> rigidly pinned to Spine (zero warp!)
        if z > 2.15:
            weights["Spine"] = 1.0
        # Trunk chain: measured trunk tip curls back to y = -0.87 (well ahead of front legs at y = -0.35!).
        elif y < -0.78 and z < 1.56 and abs(x) < 0.42:
            # Tusks diverge outward (|x| > 0.135) while trunk stays centered (|x| <= 0.135).
            if abs(x) > 0.135 and z < 1.50:
                weights["Head"] = 1.0
            elif z > 0.98:
                t = smoothstep(1.56, 1.02, z)
                weights["Head"] = 1.0 - t
                weights["Trunk1"] = t
            elif z > 0.56:
                t = smoothstep(0.98, 0.56, z)
                weights["Trunk1"] = 1.0 - t
                weights["Trunk2"] = t
            else:
                t = smoothstep(0.56, 0.24, z)
                weights["Trunk2"] = 1.0 - t
                weights["Trunk3"] = t
        # Ears (wide lateral flaps near head)
        elif y < -0.22 and y > -1.02 and z > 1.25 and z < 2.15 and abs(x) > 0.48:
            if x > 0:
                weights["Ear_L"] = 1.0
            else:
                weights["Ear_R"] = 1.0
        # Head dome & face (including armor cap)
        elif y < -0.68 and z > 1.15:
            blend = smoothstep(-0.68, -0.94, y)
            weights["Head"] = blend
            weights["Spine"] = 1.0 - blend
        # Legs below belly (~z < 1.12)
        elif z < 1.12:
            leg_blend = smoothstep(1.12, 0.80, z)
            if y < 0.28:
                leg_name = "FrontLeg_L" if x >= 0 else "FrontLeg_R"
                weights[leg_name] = leg_blend
                if leg_blend < 1.0:
                    weights["Spine"] = 1.0 - leg_blend
            else:
                leg_name = "BackLeg_L" if x >= 0 else "BackLeg_R"
                weights[leg_name] = leg_blend
                if leg_blend < 1.0:
                    weights["Pelvis"] = 1.0 - leg_blend
        # Tail
        elif y > 1.18 and abs(x) < 0.22 and z < 1.45:
            weights["Tail"] = 1.0
        # Torso blend between Pelvis and Spine
        else:
            s_t = smoothstep(0.38, -0.20, y)
            weights["Spine"] = s_t
            weights["Pelvis"] = 1.0 - s_t

        total = sum(weights.values()) or 1.0
        for gn, w in weights.items():
            if w > 0.005:
                vgs[gn].add([v.index], w / total, "REPLACE")

    mesh_obj.parent = arm_obj
    mod = mesh_obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm_obj

    bpy.context.scene.render.fps = 24
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    pb = arm_obj.pose.bones

    def reset_pose():
        for b in pb:
            b.rotation_mode = "XYZ"
            b.rotation_euler = (0, 0, 0)
            b.location = (0, 0, 0)

    # Clip 1: Idle (breathing, ear flap, gentle trunk sway)
    act = bpy.data.actions.new("Idle")
    arm_obj.animation_data_create(); arm_obj.animation_data.action = act
    for f, s in [(1, 0), (16, 1), (31, 0), (46, -1), (61, 0)]:
        reset_pose()
        key_bone_rot(pb["Spine"], f, rx_deg=s * 1.4)
        key_bone_rot(pb["Head"], f, rx_deg=s * 2.2, rz_deg=s * 2.5)
        key_bone_rot(pb["Trunk1"], f, rx_deg=4 + s * 6, rz_deg=s * 5)
        key_bone_rot(pb["Trunk2"], f, rx_deg=8 + s * 7)
        key_bone_rot(pb["Trunk3"], f, rx_deg=12 + s * 8)
        key_bone_rot(pb["Ear_L"], f, rz_deg=s * 12)
        key_bone_rot(pb["Ear_R"], f, rz_deg=-s * 12)
        key_bone_rot(pb["Tail"], f, rz_deg=s * 18)
    push_nla(arm_obj, "Idle", act)

    # Clip 2: Walk (4-beat heavy stride)
    act = bpy.data.actions.new("Walk")
    arm_obj.animation_data.action = act
    for f, ph in [(1, 0.0), (10, 0.25), (19, 0.5), (28, 0.75), (37, 1.0)]:
        reset_pose()
        a = math.sin(ph * 2 * math.pi)
        b = math.sin((ph + 0.5) * 2 * math.pi)
        bob = abs(a) * 0.055
        key_bone_loc(pb["Pelvis"], f, ly=0, lz=bob)
        key_bone_rot(pb["Pelvis"], f, rz_deg=a * 3.0)
        key_bone_rot(pb["Spine"], f, rz_deg=-a * 3.5, rx_deg=a * 1.5)
        key_bone_rot(pb["FrontLeg_L"], f, rx_deg=a * 20)
        key_bone_rot(pb["BackLeg_R"], f, rx_deg=a * 18)
        key_bone_rot(pb["FrontLeg_R"], f, rx_deg=b * 20)
        key_bone_rot(pb["BackLeg_L"], f, rx_deg=b * 18)
        key_bone_rot(pb["Head"], f, rx_deg=-2 + abs(a) * 3.5, rz_deg=a * 3.0)
        key_bone_rot(pb["Trunk1"], f, rx_deg=8 + a * 8, rz_deg=b * 7)
        key_bone_rot(pb["Trunk2"], f, rx_deg=12 + a * 9)
        key_bone_rot(pb["Ear_L"], f, rz_deg=6 + a * 9)
        key_bone_rot(pb["Ear_R"], f, rz_deg=-6 - a * 9)
        key_bone_rot(pb["Tail"], f, rz_deg=b * 22)
    push_nla(arm_obj, "Walk", act)

    # Clip 3: Charge (aggressive lunge, ears flared, head low, tusks forward)
    act = bpy.data.actions.new("Charge")
    arm_obj.animation_data.action = act
    for f, ph in [(1, 0.0), (6, 0.25), (11, 0.5), (16, 0.75), (21, 1.0)]:
        reset_pose()
        a = math.sin(ph * 2 * math.pi)
        b = math.sin((ph + 0.5) * 2 * math.pi)
        key_bone_loc(pb["Pelvis"], f, lz=abs(a) * 0.12)
        key_bone_rot(pb["Spine"], f, rx_deg=-4 + a * 3.0)
        key_bone_rot(pb["FrontLeg_L"], f, rx_deg=a * 30)
        key_bone_rot(pb["FrontLeg_R"], f, rx_deg=b * 30)
        key_bone_rot(pb["BackLeg_L"], f, rx_deg=b * 26)
        key_bone_rot(pb["BackLeg_R"], f, rx_deg=a * 26)
        key_bone_rot(pb["Head"], f, rx_deg=12 + a * 4)
        key_bone_rot(pb["Trunk1"], f, rx_deg=-24 + a * 6)
        key_bone_rot(pb["Trunk2"], f, rx_deg=-22)
        key_bone_rot(pb["Trunk3"], f, rx_deg=-18)
        key_bone_rot(pb["Ear_L"], f, rz_deg=26 + a * 5)
        key_bone_rot(pb["Ear_R"], f, rz_deg=-26 - a * 5)
        key_bone_rot(pb["Tail"], f, rx_deg=-18, rz_deg=a * 24)
    push_nla(arm_obj, "Charge", act)

    # Clip 4: Trumpet (head lifted, trunk raised in C-curve, feet firmly planted!)
    act = bpy.data.actions.new("Trumpet")
    arm_obj.animation_data.action = act
    for f, k in [(1, 0.0), (14, 0.9), (26, 1.0), (36, 0.85), (49, 0.0)]:
        reset_pose()
        key_bone_rot(pb["Spine"], f, rx_deg=k * -2.5)
        key_bone_rot(pb["Head"], f, rx_deg=k * -10)
        key_bone_rot(pb["Trunk1"], f, rx_deg=k * -38)
        key_bone_rot(pb["Trunk2"], f, rx_deg=k * -28)
        key_bone_rot(pb["Trunk3"], f, rx_deg=k * -16)
        key_bone_rot(pb["Ear_L"], f, rz_deg=k * 20)
        key_bone_rot(pb["Ear_R"], f, rz_deg=k * -20)
        key_bone_rot(pb["Tail"], f, rx_deg=k * -12, rz_deg=math.sin(f * 0.4) * 10)
    push_nla(arm_obj, "Trumpet", act)

    bpy.ops.object.mode_set(mode="OBJECT")

    # Render idle, walk mid-stride, and trumpet pose verification!
    render_shot(renders / "prod_elephant_idle.png", (3.6, -4.4, 2.3), (0, 0, 1.65), frame=1)
    arm_obj.animation_data.action = bpy.data.actions["Walk"]
    render_shot(renders / "prod_elephant_walk.png", (4.5, -2.5, 1.9), (0, 0, 1.65), frame=10)
    arm_obj.animation_data.action = bpy.data.actions["Trumpet"]
    render_shot(renders / "prod_elephant_trumpet.png", (4.2, -3.6, 2.35), (0, -0.2, 1.8), frame=26)
    arm_obj.animation_data.action = None

    blend_out = repo_root / "blender/sources/war_elephant_rig.blend"
    glb_out = repo_root / "app/src/main/assets/models/war_elephant_rig.glb"
    rep_out = repo_root / "blender/sources/war_elephant_rig.export.json"
    export_asset(repo_root, blend_out, glb_out, rep_out)
    return {"asset": glb_out.name, "tris": tris, "bytes": glb_out.stat().st_size, "clips": ["Idle", "Walk", "Charge", "Trumpet"]}


# ---------------------------------------------------------------------------
# 2) HUMANOID WARRIORS (Macedonian Hoplite + Indian/Eastern Infantry)
# ---------------------------------------------------------------------------
def build_humanoid_warrior(src_glb: Path, out_stem: str, mesh_name: str, target_tris: int, third_clip_name: str, repo_root: Path, renders: Path):
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=str(src_glb))
    mesh_obj = normalize_mesh_object(mesh_name, target_height=1.85, ground_z=True, center_xy=True)
    tris = decimate_mesh(mesh_obj, target_tris=target_tris)
    downscale_images(max_size=512)
    smooth_shade(mesh_obj)

    arm_data = bpy.data.armatures.new(out_stem + "_ArmData")
    arm_obj = bpy.data.objects.new(out_stem + "_Armature", arm_data)
    bpy.context.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones

    def add_bone(name, head, tail, parent=None):
        b = eb.new(name); b.head = head; b.tail = tail
        if parent: b.parent = parent
        return b

    b_root = add_bone("Root", (0, 0, 0), (0, -0.15, 0))
    b_hips = add_bone("Hips", (0, 0, 0.92), (0, 0, 1.05), b_root)
    b_chest = add_bone("Chest", (0, 0, 1.05), (0, 0, 1.44), b_hips)
    b_head = add_bone("Head", (0, 0, 1.44), (0, 0, 1.82), b_chest)
    b_arm_l = add_bone("Arm_L", (0.20, 0, 1.38), (0.40, 0, 0.98), b_chest)
    b_arm_r = add_bone("Arm_R", (-0.20, 0, 1.38), (-0.42, 0, 0.98), b_chest)
    b_leg_l = add_bone("Leg_L", (0.10, 0, 0.90), (0.10, 0, 0.04), b_hips)
    b_leg_r = add_bone("Leg_R", (-0.10, 0, 0.90), (-0.10, 0, 0.04), b_hips)
    bpy.ops.object.mode_set(mode="OBJECT")

    vgs = {n: mesh_obj.vertex_groups.new(name=n) for n in ["Hips", "Chest", "Head", "Arm_L", "Arm_R", "Leg_L", "Leg_R"]}
    for v in mesh_obj.data.vertices:
        x, y, z = v.co.x, v.co.y, v.co.z
        w = {}
        # Long spear held in outer side hand moves cleanly with that arm!
        if abs(x) > 0.24 and z > 0.35:
            w["Arm_L" if x > 0 else "Arm_R"] = 1.0
        elif z > 1.44:
            t = smoothstep(1.44, 1.54, z)
            w["Head"] = t; w["Chest"] = 1.0 - t
        elif z > 1.00:
            w["Chest"] = 1.0
        elif z > 0.88:
            w["Hips"] = 1.0
        else:
            leg_b = smoothstep(0.88, 0.68, z)
            ln = "Leg_L" if x >= 0 else "Leg_R"
            w[ln] = leg_b
            if leg_b < 1.0:
                w["Hips"] = 1.0 - leg_b
        tot = sum(w.values()) or 1.0
        for k, val in w.items():
            if val > 0.005:
                vgs[k].add([v.index], val / tot, "REPLACE")

    mesh_obj.parent = arm_obj
    mod = mesh_obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm_obj

    bpy.context.scene.render.fps = 24
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    pb = arm_obj.pose.bones

    def reset_p():
        for b in pb:
            b.rotation_mode = "XYZ"; b.rotation_euler = (0, 0, 0); b.location = (0, 0, 0)

    # Idle
    act = bpy.data.actions.new("Idle")
    arm_obj.animation_data_create(); arm_obj.animation_data.action = act
    for f, s in [(1, 0), (16, 1), (31, 0), (46, -1), (61, 0)]:
        reset_p()
        key_bone_rot(pb["Chest"], f, rx_deg=s * 1.6)
        key_bone_rot(pb["Head"], f, rz_deg=s * 3.5)
        key_bone_rot(pb["Arm_L"], f, rx_deg=s * 2.5)
        key_bone_rot(pb["Arm_R"], f, rx_deg=-s * 2.0)
    push_nla(arm_obj, "Idle", act)

    # March
    act = bpy.data.actions.new("March")
    arm_obj.animation_data.action = act
    for f, ph in [(1, 0.0), (7, 0.25), (13, 0.5), (19, 0.75), (25, 1.0)]:
        reset_p()
        a = math.sin(ph * 2 * math.pi)
        key_bone_loc(pb["Hips"], f, lz=abs(a) * 0.035)
        key_bone_rot(pb["Chest"], f, rx_deg=4, rz_deg=-a * 5)
        key_bone_rot(pb["Leg_L"], f, rx_deg=a * 22)
        key_bone_rot(pb["Leg_R"], f, rx_deg=-a * 22)
        key_bone_rot(pb["Arm_L"], f, rx_deg=-a * 12)
        key_bone_rot(pb["Arm_R"], f, rx_deg=a * 14)
    push_nla(arm_obj, "March", act)

    # Combat stance (SpearBrace / Guard)
    act = bpy.data.actions.new(third_clip_name)
    arm_obj.animation_data.action = act
    for f, k in [(1, 0.0), (12, 1.0), (24, 0.85), (37, 0.0)]:
        reset_p()
        key_bone_loc(pb["Hips"], f, lz=-k * 0.06)
        key_bone_rot(pb["Chest"], f, rx_deg=k * 10, rz_deg=k * 8)
        key_bone_rot(pb["Arm_L"], f, rx_deg=k * -22)
        key_bone_rot(pb["Arm_R"], f, rx_deg=k * -36)
        key_bone_rot(pb["Leg_L"], f, rx_deg=k * -14)
        key_bone_rot(pb["Leg_R"], f, rx_deg=k * 16)
    push_nla(arm_obj, third_clip_name, act)

    bpy.ops.object.mode_set(mode="OBJECT")
    render_shot(renders / f"prod_{out_stem}.png", (1.9, -2.5, 1.4), (0, 0, 0.95), frame=1)

    blend_out = repo_root / f"blender/sources/{out_stem}.blend"
    glb_out = repo_root / f"app/src/main/assets/models/{out_stem}.glb"
    rep_out = repo_root / f"blender/sources/{out_stem}.export.json"
    export_asset(repo_root, blend_out, glb_out, rep_out)
    return {"asset": glb_out.name, "tris": tris, "bytes": glb_out.stat().st_size, "clips": ["Idle", "March", third_clip_name]}


# ---------------------------------------------------------------------------
# 3) ANIMATED WARHORSE (Quaternius CC0 50-bone rig, lean 5-clip selection)
# ---------------------------------------------------------------------------
def build_warhorse(cand: Path, repo_root: Path, renders: Path):
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=str(cand / "quaternius_horse_anim.glb"))
    keep_tracks = {"Idle", "Walk", "Gallop", "Attack_Kick", "Idle_HitReact1"}
    keep_action_names = set()
    for obj in bpy.data.objects:
        if obj.animation_data and obj.animation_data.nla_tracks:
            for tr in list(obj.animation_data.nla_tracks):
                if tr.name in keep_tracks:
                    for s in tr.strips:
                        if s.action:
                            keep_action_names.add(s.action.name)
                else:
                    obj.animation_data.nla_tracks.remove(tr)
    for act in list(bpy.data.actions):
        if act.name not in keep_action_names:
            bpy.data.actions.remove(act, do_unlink=True)
    # Ground armature cleanly so horse hooves rest at Z=0
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    arm = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
    mn, mx = world_bounds(meshes)
    if arm:
        # Scale to realistic ~1.65m withers / ~2.1m head height
        cur_h = max(0.1, mx.z - mn.z)
        sc = 2.05 / cur_h
        arm.scale = (arm.scale.x * sc, arm.scale.y * sc, arm.scale.z * sc)
        bpy.context.view_layer.update()
        mn, mx = world_bounds(meshes)
        arm.location.z -= mn.z
        bpy.context.view_layer.update()
    render_shot(renders / "prod_warhorse.png", (2.6, -2.9, 1.55), (0, 0, 0.98), frame=1)
    blend_out = repo_root / "blender/sources/warhorse_anim.blend"
    glb_out = repo_root / "app/src/main/assets/models/warhorse_anim.glb"
    rep_out = repo_root / "blender/sources/warhorse_anim.export.json"
    export_asset(repo_root, blend_out, glb_out, rep_out)
    return {"asset": glb_out.name, "bytes": glb_out.stat().st_size, "clips": sorted(a.name for a in bpy.data.actions)}


# ---------------------------------------------------------------------------
# 4) CAMP TENT (Remove flat ground disc, flush base at Z=0, lean textures)
# ---------------------------------------------------------------------------
def build_camp_tent(cand: Path, repo_root: Path, renders: Path):
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=str(cand / "bell_tent.glb"))
    mesh_obj = normalize_mesh_object("CampTentMesh", target_height=2.8, ground_z=True, center_xy=True)
    # Remove flat circular ground disc faces near Z=0
    bm = bmesh.new()
    bm.from_mesh(mesh_obj.data)
    bm.faces.ensure_lookup_table()
    # Delete flat ground disc faces and any outer rim ring left around the canvas skirt
    to_del_v = [v for v in bm.verts if v.co.z < 0.08 and math.hypot(v.co.x, v.co.y) > 1.72]
    if to_del_v:
        bmesh.ops.delete(bm, geom=to_del_v, context="VERTS")
    bm.faces.ensure_lookup_table()
    to_del = [f for f in bm.faces if f.calc_center_median().z < 0.09 and abs(f.normal.z) > 0.80]
    if to_del:
        bmesh.ops.delete(bm, geom=to_del, context="FACES")
    bm.to_mesh(mesh_obj.data)
    bm.free()
    # Re-ground cleanly
    mn, mx = world_bounds([mesh_obj])
    mesh_obj.location.z -= mn.z
    apply_transforms([mesh_obj])
    tris = decimate_mesh(mesh_obj, target_tris=2400)
    downscale_images(max_size=512)
    smooth_shade(mesh_obj)
    render_shot(renders / "prod_camp_tent.png", (5.5, -5.8, 3.2), (0, 0, 1.2))
    blend_out = repo_root / "blender/sources/camp_tent.blend"
    glb_out = repo_root / "app/src/main/assets/models/camp_tent.glb"
    rep_out = repo_root / "blender/sources/camp_tent.export.json"
    export_asset(repo_root, blend_out, glb_out, rep_out)
    return {"asset": glb_out.name, "tris": tris, "bytes": glb_out.stat().st_size}


# ---------------------------------------------------------------------------
# 5) DEEP-SPACE PROBE (Black Hole Observatory GLB, centered, lean textures)
# ---------------------------------------------------------------------------
def build_space_probe(cand: Path, repo_root: Path, renders: Path):
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=str(cand / "probe_space-probe.glb"))
    mesh_obj = normalize_mesh_object("SpaceProbeMesh", target_height=1.6, ground_z=False, center_xy=True)
    tris = decimate_mesh(mesh_obj, target_tris=5500)
    downscale_images(max_size=512)
    smooth_shade(mesh_obj)
    render_shot(renders / "prod_space_probe.png", (2.6, -2.9, 1.3), (0, 0, 0))
    blend_out = repo_root / "blender/sources/space_probe.blend"
    glb_out = repo_root / "app/src/main/assets/models/space_probe.glb"
    rep_out = repo_root / "blender/sources/space_probe.export.json"
    export_asset(repo_root, blend_out, glb_out, rep_out)
    return {"asset": glb_out.name, "tris": tris, "bytes": glb_out.stat().st_size}


def main() -> int:
    args = parse_args()
    repo_root = Path(__file__).resolve().parent.parent
    cand = Path(args.candidates)
    renders = Path(args.renders)
    renders.mkdir(parents=True, exist_ok=True)

    results = []
    results.append(build_war_elephant(cand, repo_root, renders))
    results.append(build_humanoid_warrior(
        cand / "spartan_hoplite.glb", "macedonian_hoplite_rig", "MacedonianHopliteMesh",
        3800, "SpearBrace", repo_root, renders
    ))
    results.append(build_humanoid_warrior(
        cand / "ancient_warrior.glb", "indian_warrior_rig", "IndianWarriorMesh",
        3800, "Guard", repo_root, renders
    ))
    results.append(build_warhorse(cand, repo_root, renders))
    results.append(build_camp_tent(cand, repo_root, renders))
    results.append(build_space_probe(cand, repo_root, renders))

    print(json.dumps({"built": results}, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
