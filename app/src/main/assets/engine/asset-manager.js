/* ==========================================================================
   VEXEDUS 3D Asset & Procedural PBR Quality Pipeline (v2.0)
   - Caches GLB/glTF scenes via Three.js GLTFLoader.
   - Generates deterministic procedural PBR CanvasTextures (albedo, bump,
     roughness) for myocardium tissue, Hydaspes terrain & riverwaves,
     ancient stone/camp fabric, bronze armor, and lab metals.
   - Handles InstancedMesh, Points, Line, and Mesh GPU disposal cleanly.
   ========================================================================== */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory(root);
  } else {
    root.VexedusAssetManager = factory(root);
  }
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  function createManager(THREE) {
    const glbCache = new Map();
    const proceduralTextures = {};
    const proceduralPBRSets = {};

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

    function makeCanvasTex(drawFn, repeatX, repeatY, isColor) {
      const cv = document.createElement("canvas");
      cv.width = 128;
      cv.height = 128;
      const ctx = cv.getContext("2d");
      drawFn(ctx, 128, 128);
      const tex = new THREE.CanvasTexture(cv);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatX || 2, repeatY || 2);
      if (isColor && THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
      return tex;
    }

    function getProceduralBumpMap(kind) {
      if (!THREE || typeof document === "undefined") return null;
      if (proceduralTextures[kind]) return proceduralTextures[kind];

      const tex = makeCanvasTex((ctx, w, h) => {
        if (kind === "organic") {
          ctx.fillStyle = "#808080";
          ctx.fillRect(0, 0, w, h);
          for (let y = 0; y < h; y += 2) {
            for (let x = 0; x < w; x += 2) {
              const fiber = Math.sin(x * 0.24 + Math.sin(y * 0.14) * 1.8) * 22;
              const capillary = Math.cos(x * 0.08 - y * 0.19) * 12;
              const grain = ((x * 73 + y * 139) % 27) - 13;
              const val = Math.max(0, Math.min(255, Math.round(128 + fiber + capillary + grain)));
              ctx.fillStyle = `rgb(${val},${val},${val})`;
              ctx.fillRect(x, y, 2, 2);
            }
          }
        } else if (kind === "terrain") {
          ctx.fillStyle = "#808080";
          ctx.fillRect(0, 0, w, h);
          for (let y = 0; y < h; y += 2) {
            for (let x = 0; x < w; x += 2) {
              const ridge = Math.sin(x * 0.11 + y * 0.09) * 20;
              const grit = ((x * 59 + y * 97) % 35) - 17;
              const val = Math.max(0, Math.min(255, Math.round(128 + ridge + grit)));
              ctx.fillStyle = `rgb(${val},${val},${val})`;
              ctx.fillRect(x, y, 2, 2);
            }
          }
        } else if (kind === "orbital") {
          const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
          g.addColorStop(0, "#ffffff");
          g.addColorStop(0.6, "#969696");
          g.addColorStop(1, "#303030");
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, w, h);
        } else {
          ctx.fillStyle = "#808080";
          ctx.fillRect(0, 0, w, h);
          for (let y = 0; y < h; y++) {
            const val = 120 + ((y * 37) % 18);
            ctx.fillStyle = `rgb(${val},${val},${val})`;
            ctx.fillRect(0, y, w, 1);
          }
        }
      }, kind === "organic" ? 3 : kind === "terrain" ? 6 : 2, kind === "organic" ? 3 : kind === "terrain" ? 6 : 2, false);

      proceduralTextures[kind] = tex;
      return tex;
    }

    function getProceduralPBRSet(kind) {
      if (!THREE || typeof document === "undefined") return { map: null, bumpMap: null, roughnessMap: null };
      if (proceduralPBRSets[kind]) return proceduralPBRSets[kind];

      const bumpMap = getProceduralBumpMap(kind === "organic-heart" ? "organic" : kind === "terrain-hydaspes" ? "terrain" : "metal");

      let map = null;
      let roughnessMap = null;

      if (kind === "organic-heart") {
        map = makeCanvasTex((ctx, w, h) => {
          ctx.fillStyle = "#a8333a";
          ctx.fillRect(0, 0, w, h);
          for (let y = 0; y < h; y += 2) {
            for (let x = 0; x < w; x += 2) {
              const fiber = Math.sin(x * 0.22 + Math.sin(y * 0.15) * 1.6);
              const r = Math.max(90, Math.min(210, Math.round(164 + fiber * 16)));
              const g = Math.max(25, Math.min(90, Math.round(52 + fiber * 8)));
              const b = Math.max(30, Math.min(95, Math.round(58 + fiber * 8)));
              ctx.fillStyle = `rgb(${r},${g},${b})`;
              ctx.fillRect(x, y, 2, 2);
            }
          }
          // Subtle fine coronary surface capillary hints
          ctx.strokeStyle = "rgba(86, 20, 28, 0.35)";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(8, 12); ctx.bezierCurveTo(42, 40, 56, 76, 98, 118);
          ctx.moveTo(92, 6); ctx.bezierCurveTo(72, 34, 48, 62, 18, 108);
          ctx.stroke();
        }, 3, 3, true);

        roughnessMap = makeCanvasTex((ctx, w, h) => {
          ctx.fillStyle = "#5c5c5c"; // ~0.36 roughness baseline for hydrated wet tissue
          ctx.fillRect(0, 0, w, h);
          for (let y = 0; y < h; y += 4) {
            for (let x = 0; x < w; x += 4) {
              const sheen = Math.round(78 + Math.sin(x * 0.18 + y * 0.21) * 28);
              ctx.fillStyle = `rgb(${sheen},${sheen},${sheen})`;
              ctx.fillRect(x, y, 4, 4);
            }
          }
        }, 3, 3, false);
      } else if (kind === "terrain-hydaspes") {
        map = makeCanvasTex((ctx, w, h) => {
          ctx.fillStyle = "#5f6848";
          ctx.fillRect(0, 0, w, h);
          for (let y = 0; y < h; y += 2) {
            for (let x = 0; x < w; x += 2) {
              const n = Math.sin(x * 0.12 + y * 0.08) * 12 + (((x * 43 + y * 83) % 19) - 9);
              const r = Math.max(40, Math.min(140, Math.round(96 + n)));
              const g = Math.max(50, Math.min(150, Math.round(106 + n)));
              const b = Math.max(30, Math.min(100, Math.round(70 + n * 0.6)));
              ctx.fillStyle = `rgb(${r},${g},${b})`;
              ctx.fillRect(x, y, 2, 2);
            }
          }
        }, 6, 6, true);

        roughnessMap = makeCanvasTex((ctx, w, h) => {
          ctx.fillStyle = "#d8d8d8";
          ctx.fillRect(0, 0, w, h);
          for (let y = 0; y < h; y += 4) {
            for (let x = 0; x < w; x += 4) {
              const patch = Math.round(190 + (((x * 31 + y * 67) % 45) - 22));
              ctx.fillStyle = `rgb(${patch},${patch},${patch})`;
              ctx.fillRect(x, y, 4, 4);
            }
          }
        }, 6, 6, false);
      }

      const bundle = { map, bumpMap, roughnessMap };
      proceduralPBRSets[kind] = bundle;
      return bundle;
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

    function isSharedTex(tex) {
      if (Object.values(proceduralTextures).includes(tex)) return true;
      for (const k in proceduralPBRSets) {
        const s = proceduralPBRSets[k];
        if (s && (s.map === tex || s.bumpMap === tex || s.roughnessMap === tex)) return true;
      }
      return false;
    }

    function disposeMaterial(mat) {
      if (!mat) return;
      const texKeys = ["map", "normalMap", "bumpMap", "roughnessMap", "metalnessMap", "emissiveMap", "alphaMap"];
      texKeys.forEach((k) => {
        if (mat[k] && typeof mat[k].dispose === "function" && !isSharedTex(mat[k])) {
          mat[k].dispose();
        }
      });
      if (mat.uniforms) {
        Object.keys(mat.uniforms).forEach((uk) => {
          const val = mat.uniforms[uk] && mat.uniforms[uk].value;
          if (val && val.isTexture && typeof val.dispose === "function" && !isSharedTex(val)) {
            val.dispose();
          }
        });
      }
      if (typeof mat.dispose === "function") mat.dispose();
    }

    function disposeObject3D(root) {
      if (!root || typeof root.traverse !== "function") return;
      root.traverse((o) => {
        if (o.isInstancedMesh && typeof o.dispose === "function") {
          try { o.dispose(); } catch (_e) {}
        }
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
      getProceduralPBRSet,
      loadGlb,
      disposeObject3D,
      clearCache
    };
  }

  return { createManager };
});
