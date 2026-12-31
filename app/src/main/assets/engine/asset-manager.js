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
      let skinnedMeshCount = 0;
      let boneCount = 0;
      const box = THREE ? new THREE.Box3() : null;

      if (object3d && typeof object3d.traverse === "function") {
        object3d.traverse((o) => {
          if (o.isBone) boneCount += 1;
          if (!o.isMesh || !o.geometry) return;
          if (o.isSkinnedMesh) skinnedMeshCount += 1;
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
            isSkinnedMesh: !!o.isSkinnedMesh,
            hasNormals: !!(o.geometry.attributes && o.geometry.attributes.normal),
            hasUvs: !!(o.geometry.attributes && o.geometry.attributes.uv),
            materialType: o.material ? o.material.type : "none"
          });
        });
        if (box) box.setFromObject(object3d);
      }

      return {
        meshCount: meshes.length,
        skinnedMeshCount,
        boneCount,
        hasSkins: skinnedMeshCount > 0,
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

    function parallelTraverse(a, b, callback) {
      callback(a, b);
      const childrenA = a.children || [];
      const childrenB = b.children || [];
      for (let i = 0; i < childrenA.length; i++) {
        if (childrenB[i]) parallelTraverse(childrenA[i], childrenB[i], callback);
      }
    }

    function hasSkinnedMesh(object3d) {
      let found = false;
      if (object3d && typeof object3d.traverse === "function") {
        object3d.traverse((o) => {
          if (o.isSkinnedMesh) found = true;
        });
      }
      return found;
    }

    function cloneWithSkeleton(source) {
      if (!source || typeof source.clone !== "function") return source;
      if (!hasSkinnedMesh(source)) return source.clone(true);

      const sourceLookup = new Map();
      const cloneLookup = new Map();
      const cloned = source.clone(true);

      parallelTraverse(source, cloned, (sourceNode, clonedNode) => {
        sourceLookup.set(clonedNode, sourceNode);
        cloneLookup.set(sourceNode, clonedNode);
      });

      cloned.traverse((node) => {
        if (!node.isSkinnedMesh) return;
        const sourceMesh = sourceLookup.get(node);
        if (!sourceMesh || !sourceMesh.skeleton) return;
        const sourceBones = sourceMesh.skeleton.bones || [];
        const clonedBones = sourceBones.map((bone) => cloneLookup.get(bone) || bone);
        const clonedInverses = Array.isArray(sourceMesh.skeleton.boneInverses)
          ? sourceMesh.skeleton.boneInverses.map((m) => (m && typeof m.clone === "function" ? m.clone() : m))
          : [];

        if (THREE && typeof THREE.Skeleton === "function") {
          node.skeleton = new THREE.Skeleton(clonedBones, clonedInverses);
        } else {
          node.skeleton = {
            bones: clonedBones,
            boneInverses: clonedInverses,
            dispose() {}
          };
        }
        if (typeof node.bind === "function" && node.bindMatrix) {
          const bm = typeof node.bindMatrix.clone === "function" ? node.bindMatrix.clone() : node.bindMatrix;
          node.bind(node.skeleton, bm);
        }
      });

      return cloned;
    }

    function createAnimationController(targetRoot, clips, options) {
      const opts = options || {};
      if (!THREE || typeof THREE.AnimationMixer !== "function") {
        throw new Error("THREE.AnimationMixer unavailable");
      }
      if (!targetRoot) {
        throw new Error("Animation controller requires a target Object3D root");
      }
      const clipList = Array.isArray(clips) ? clips : [];
      const mixer = new THREE.AnimationMixer(targetRoot);
      const actions = new Map();
      let activeName = null;
      let paused = false;
      let disposed = false;
      let timeScale = typeof opts.timeScale === "number" ? opts.timeScale : 1.0;
      let updateRateHz = typeof opts.updateRateHz === "number" && opts.updateRateHz > 0 ? opts.updateRateHz : 0;
      let accDt = 0;

      clipList.forEach((clip) => {
        if (!clip || !clip.name) return;
        actions.set(clip.name, mixer.clipAction(clip));
      });

      function resolveAction(name) {
        if (!name && clipList[0]) return { name: clipList[0].name, action: actions.get(clipList[0].name) };
        if (actions.has(name)) return { name, action: actions.get(name) };
        return null;
      }

      function applyActionOptions(action, playOpts) {
        const p = playOpts || {};
        if (typeof action.setLoop === "function") {
          const loopMode = p.loop === false
            ? (THREE.LoopOnce !== undefined ? THREE.LoopOnce : 2200)
            : (THREE.LoopRepeat !== undefined ? THREE.LoopRepeat : 2201);
          action.setLoop(loopMode, p.loop === false ? 1 : Infinity);
        }
        if (typeof p.clampWhenFinished === "boolean") action.clampWhenFinished = p.clampWhenFinished;
        if (typeof p.timeScale === "number" && typeof action.setEffectiveTimeScale === "function") {
          action.setEffectiveTimeScale(p.timeScale);
        }
        if (p.reset && typeof action.reset === "function") action.reset();
        if (typeof p.fadeIn === "number" && p.fadeIn > 0 && typeof action.fadeIn === "function") {
          action.fadeIn(p.fadeIn);
        }
      }

      function play(name, playOpts) {
        if (disposed) return false;
        const found = resolveAction(name);
        if (!found || !found.action) return false;
        applyActionOptions(found.action, playOpts);
        if (typeof found.action.play === "function") found.action.play();
        activeName = found.name;
        return true;
      }

      function crossFadeTo(name, duration, playOpts) {
        if (disposed) return false;
        const next = resolveAction(name);
        if (!next || !next.action) return false;
        const dur = typeof duration === "number" && duration > 0 ? duration : 0.25;
        applyActionOptions(next.action, Object.assign({ reset: true }, playOpts));
        if (typeof next.action.play === "function") next.action.play();
        if (activeName && activeName !== next.name) {
          const prev = actions.get(activeName);
          if (prev && typeof prev.crossFadeTo === "function") {
            prev.crossFadeTo(next.action, dur, false);
          } else if (prev && typeof prev.stop === "function") {
            prev.stop();
          }
        }
        activeName = next.name;
        return true;
      }

      function stop(name) {
        if (disposed) return;
        const action = actions.get(name);
        if (action && typeof action.stop === "function") action.stop();
        if (activeName === name) activeName = null;
      }

      function stopAll() {
        if (disposed) return;
        if (typeof mixer.stopAllAction === "function") mixer.stopAllAction();
        activeName = null;
      }

      function setPaused(flag) {
        paused = !!flag;
      }

      function setTimeScale(scale) {
        timeScale = Math.max(0, Number(scale) || 0);
        mixer.timeScale = timeScale;
      }

      function setUpdateRateHz(hz) {
        updateRateHz = typeof hz === "number" && hz > 0 ? hz : 0;
        if (updateRateHz === 0) accDt = 0;
      }

      function update(rawDt) {
        if (disposed || paused) return false;
        const dt = Math.max(0, Math.min(Number(rawDt) || 0, 0.25));
        if (dt === 0) return false;
        if (updateRateHz > 0) {
          accDt += dt;
          const minStep = 1 / updateRateHz;
          if (accDt < minStep) return false;
          const stepDt = accDt;
          accDt = 0;
          mixer.update(stepDt);
          return true;
        }
        mixer.update(dt);
        return true;
      }

      function dispose() {
        if (disposed) return;
        disposed = true;
        if (typeof mixer.stopAllAction === "function") mixer.stopAllAction();
        if (typeof mixer.uncacheRoot === "function") mixer.uncacheRoot(targetRoot);
        actions.clear();
        activeName = null;
      }

      mixer.timeScale = timeScale;

      return {
        mixer,
        play,
        crossFadeTo,
        stop,
        stopAll,
        setPaused,
        setTimeScale,
        setUpdateRateHz,
        update,
        listClips() { return Array.from(actions.keys()); },
        getState() {
          return {
            activeClip: activeName,
            clipCount: actions.size,
            paused,
            disposed,
            timeScale,
            updateRateHz,
            time: typeof mixer.time === "number" ? mixer.time : 0
          };
        },
        dispose
      };
    }

    function loadGlb(url) {
      if (!THREE || !THREE.GLTFLoader) {
        return Promise.reject(new Error("GLTFLoader unavailable"));
      }
      if (glbCache.has(url)) {
        const cached = glbCache.get(url);
        return Promise.resolve({
          scene: cloneWithSkeleton(cached.scene),
          animations: cached.animations,
          animationNames: cached.animationNames,
          inspection: cached.inspection,
          fromCache: true
        });
      }
      return new Promise((resolve, reject) => {
        const loader = new THREE.GLTFLoader();
        loader.load(
          url,
          (gltf) => {
            const animations = gltf.animations || [];
            const animationNames = animations.map((c) => c && c.name).filter(Boolean);
            const inspection = Object.assign({}, inspectModel(gltf.scene), {
              animationCount: animations.length,
              animationNames
            });
            glbCache.set(url, { scene: gltf.scene, animations, animationNames, inspection });
            resolve({
              scene: cloneWithSkeleton(gltf.scene),
              animations,
              animationNames,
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
        if (o.isSkinnedMesh && o.skeleton && typeof o.skeleton.dispose === "function") {
          try { o.skeleton.dispose(); } catch (_e) {}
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
      cloneWithSkeleton,
      createAnimationController,
      getProceduralBumpMap,
      getProceduralPBRSet,
      loadGlb,
      disposeObject3D,
      clearCache
    };
  }

  return { createManager };
});
