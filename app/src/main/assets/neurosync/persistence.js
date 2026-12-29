/* ==========================================================================
   NeuroSync — Persistence Adapter
   Supports browser localStorage (Android WebView) and in-memory storage (Node).
   Zero cloud dependencies; learner data stays on the device.
   ========================================================================== */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory();
  } else {
    root.NeuroSyncPersistence = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  function createMemoryAdapter(initial) {
    const store = Object.assign({}, initial || {});
    return {
      kind: "memory",
      get(key) {
        return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null;
      },
      set(key, value) {
        store[key] = String(value);
        return true;
      },
      remove(key) {
        delete store[key];
        return true;
      }
    };
  }

  function createLocalStorageAdapter() {
    try {
      if (typeof localStorage === "undefined") return createMemoryAdapter();
      const probe = "__ns_probe__";
      localStorage.setItem(probe, "1");
      localStorage.removeItem(probe);
      return {
        kind: "localStorage",
        get(key) {
          try { return localStorage.getItem(key); } catch (_e) { return null; }
        },
        set(key, value) {
          try { localStorage.setItem(key, String(value)); return true; } catch (_e) { return false; }
        },
        remove(key) {
          try { localStorage.removeItem(key); return true; } catch (_e) { return false; }
        }
      };
    } catch (_e) {
      return createMemoryAdapter();
    }
  }

  return {
    createMemoryAdapter,
    createLocalStorageAdapter
  };
});
