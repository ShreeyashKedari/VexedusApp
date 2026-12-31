# VEXEDUS Blender Asset Pipeline (Milestone B)

## Policy & Compatibility
- **Compression:** **Uncompressed GLB (glTF 2.0)** initially. Do **not** enable Draco mesh compression (`KHR_draco_mesh_compression`) or KTX2 until a decoder is explicitly approved and bundled for Three.js `0.128.0`.
- **Blender Versions:**
  - **DevBox (automated headless CI/authoring):** Blender **4.0.2** (bundled Python 3.12.3, NumPy 1.26.4, `io_scene_gltf2` 4.0.44).
  - **Windows Workstation (external):** Blender **5.3.1** (not directly accessible from DevBox).
- Scripts probe `bpy.ops.export_scene.gltf` properties dynamically so they stay safe across Blender 4.0.x and 5.x API changes.
- Always run scripts that import `bpy` or `numpy` through Blender's bundled Python (`blender --background --python ...`), since the host pyenv Python does not bundle `numpy`.

## Commands
Check Blender environment and exporter capabilities:
```bash
blender --background --python blender/check_env.py
```

Export a `.blend` file to uncompressed `.glb` with a JSON report:
```bash
blender --background path/to/source.blend --python blender/export_glb.py -- --output path/to/model.glb --report path/to/report.json
```

Validate an exported `.glb` (uses Python 3 stdlib only):
```bash
python3 blender/validate_glb.py path/to/model.glb --tier medium --require-skin --require-animation
```

Validate the asset attribution manifest (uses Python 3 stdlib only):
```bash
python3 blender/validate_manifest.py docs/assets-manifest.json
```

Regenerate the Milestone B **non-shipped** pipeline test fixture (2-bone skinned test rig + 1s clip):
```bash
blender --background --factory-startup --python blender/make_test_rig.py
```

## Fixture Note
`blender/fixtures/pipeline_test_rig.blend` and `blender/fixtures/pipeline_test_rig.glb` are **automated pipeline test fixtures only**. They are NOT shipped in the Android APK and are NOT hero assets.

## Compatibility Notes (Blender 4.0.2 ↔ 5.3.1)
- Avoid Blender 5.x-only geometry node sockets or shader properties if a `.blend` must open cleanly in 4.0.2.
- Principled BSDF v2 (introduced in Blender 4.0) exports base color, metallic, roughness, normal, and emissive channels cleanly to glTF 2.0, but sheen/transmission/subsurface extensions should be visually verified under Three.js `0.128.0`.
- Prefer baked PBR image textures (PNG/JPEG, power-of-two, packed in `.blend`) over procedural Blender shader trees for Android glTF exports.
- Round-trip verification on Windows Blender **5.3.1** is currently **unverified** (no workstation access from DevBox).
