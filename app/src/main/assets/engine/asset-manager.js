/* ==========================================================================
   VEXEDUS 3D Asset & Visual Quality Pipeline (v1.5)
   - Caches GLB/glTF scenes via Three.js GLTFLoader.
   - Generates lightweight procedural PBR normal/roughness micro-detail textures
     for organic tissue, lab metals, and planetary/molecular surfaces.
   - Inspects model topology (mesh names, triangle/vertex counts, bounds).
   - Recursively disposes GPU geometries, materials, and textures on scene exit.
   ========================================================================== */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory(root);
  } else {
    root.VexedusAssetManager = factory(root);
  }
})(typeof globalThis !== "undefined" ? globalThis : window, function (global) {
  "use strict";

  function createManager(THREE) {
    const glbCache = new Map();
    const proceduralTextures = {};

    function inspectModel(object3d) {
      const meshes = [];
      let totalTriangles = 0;
      let totalVertices = 0;
      const box = THREE ? new THREE.Box3() : null;

      if (object3d && typeof object3d.traverse === "function") {
        object3d.traverse((o) => {
          if (!o.isMesh || !o.geometry) return;
          const pos = o.geometry.attributes && o.geometry.attributes.position;
          const vCount = pos ? pos.count : 0;
          const idx = o.geometry.index;
          const tCount = idx ? Math.floor(idx.count / 3) : Math.floor(vCount / 3);
          totalVertices += vCount;
          totalTriangles += tCount;
          meshes.push({
            name: o.name || "(unnamed)",
            vertices: vCount,
            triangles: tCount,
            hasNormals: !!(o.geometry.attributes && o.geometry.attributes.normal),
            hasUvs: !!(o.geometry.attributes && o.geometry.attributes.uv),
            materialType: o.material ? o.material.type : "none"
          });
        });
        if (box) box.setFromObject(object3d);
      }

      return {
        meshCount: meshes.length,
        namedMeshes: meshes.map((m) => m.name).filter((n) => n !== "(unnamed)"),
        totalVertices,
        totalTriangles,
        bounds: box ? {
          min: box.min.toArray(),
          max: box.max.toArray(),
          size: box.getSize(new THREE.Vector3()).toArray()
        } : null,
        meshes
      };
    }

    function getProceduralBumpMap(kind) {
      if (!THREE || typeof document === "undefined") return null;
      if (proceduralTextures[kind]) return proceduralTextures[kind];

      const cv = document.createElement("canvas");
      cv.width = 128;
      cv.height = 128;
      const ctx = cv.getContext("2d");

      if (kind === "organic") {
        // Subtle striated myocardium/tissue micro-grain
        ctx.fillStyle = "#808080";
        ctx.fillRect(0, 0, 128, 128);
        for (let y = 0; y < 128; y += 2) {
          for (let x = 0; x < 128; x += 2) {
            const wave = Math.sin(x * 0.18 + Math.sin(y * 0.12) * 1.4) * 18;
            const grain = ((x * 73 + y * 139) % 29) - 14;
            const val = Math.max(0, Math.min(255, Math.round(128 + wave + grain)));
            ctx.fillStyle = `rgb(${val},${val},${val})`;
            ctx.fillRect(x, y, 2, 2);
          }
        }
      } else if (kind === "orbital") {
        // Soft radial density noise for electron clouds / gas shells
        const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
        g.addColorStop(0, "#ffffff");
        g.addColorStop(0.6, "#969696");
        g.addColorStop(1, "#303030");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 128, 128);
      } else {
        // Brushed laboratory finish
        ctx.fillStyle = "#808080";
        ctx.fillRect(0, 0, 128, 128);
        for (let y = 0; y < 128; y++) {
          const val = 120 + ((y * 37) % 18);
          ctx.fillStyle = `rgb(${val},${val},${val})`;
          ctx.fillRect(0, y, 128, 1);
        }
      }

      const tex = new THREE.CanvasTexture(cv);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(kind === "organic" ? 3 : 2, kind === "organic" ? 3 : 2);
      proceduralTextures[kind] = tex;
      return tex;
    }

    function loadGlb(url) {
      if (!THREE || !THREE.GLTFLoader) {
        return Promise.reject(new Error("GLTFLoader unavailable"));
      }
      if (glbCache.has(url)) {
        const cached = glbCache.get(url);
        return Promise.resolve({
          scene: cached.scene.clone(true),
          animations: cached.animations,
          inspection: cached.inspection,
          fromCache: true
        });
      }
      return new Promise((resolve, reject) => {
        const loader = new THREE.GLTFLoader();
        loader.load(
          url,
          (gltf) => {
            const inspection = inspectModel(gltf.scene);
            glbCache.set(url, { scene: gltf.scene, animations: gltf.animations || [], inspection });
            resolve({
              scene: gltf.scene.clone(true),
              animations: gltf.animations || [],
              inspection,
              fromCache: false
            });
          },
          undefined,
          (err) => reject(err || new Error("Failed to load GLB: " + url))
        );
      });
    }

    function disposeMaterial(mat) {
      if (!mat) return;
      const texKeys = ["map", "normalMap", "bumpMap", "roughnessMap", "metalnessMap", "emissiveMap", "alphaMap"];
      texKeys.forEach((k) => {
        if (mat[k] && typeof mat[k].dispose === "function") {
          // Do not dispose shared cached procedural textures
          const isShared = Object.values(proceduralTextures).includes(mat[k]);
          if (!isShared) mat[k].dispose();
        }
      });
      if (typeof mat.dispose === "function") mat.dispose();
    }

    function disposeObject3D(root) {
      if (!root || typeof root.traverse !== "function") return;
      root.traverse((o) => {
        if (o.geometry && typeof o.geometry.dispose === "function") {
          o.geometry.dispose();
        }
        if (o.material) {
          if (Array.isArray(o.material)) o.material.forEach(disposeMaterial);
          else disposeMaterial(o.material);
        }
      });
    }

    function clearCache() {
      glbCache.forEach((entry) => disposeObject3D(entry.scene));
      glbCache.clear();
    }

    return {
      inspectModel,
      getProceduralBumpMap,
      loadGlb,
      disposeObject3D,
      clearCache
    };
  }

  return { createManager };
});
