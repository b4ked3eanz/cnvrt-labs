/* three-loader.js — the one place the site asks for three.js.
 * CLASSIC script. Load it AFTER vendor/three-bundle.js and BEFORE any module
 * that needs THREE:
 *
 *   <script src="vendor/three-bundle.js"></script>
 *   <script src="vendor/three-loader.js"></script>
 *
 * WHY THIS EXISTS
 * ---------------
 * Run 3 imported three.js from a CDN in three separate places:
 *   index.html:4622   pricing cards   await import("https://esm.sh/three@0.185.1")
 *   index.html:5122   footer stars    await import("https://esm.sh/three@0.185.1")
 *   index.html:10931  glass ring      + SVGLoader + BufferGeometryUtils
 *
 * That made the cards, the starfield and the glass ring all depend on a remote
 * host at runtime. Offline, on a slow link, or if esm.sh is down, they silently
 * degrade — the cards fall back to flat SVG and the starfield never appears.
 * There is no error the user sees, which is the worst kind of failure.
 *
 * The obvious fix — vendor three.js and `import("./vendor/three.module.js")` —
 * DOES NOT WORK on a file:// page. ES module imports are fetched under CORS,
 * and on file:// every local file is cross-origin, so the import is blocked.
 * Classic <script src> is exempt (see the file:// table in demon.md §0), which
 * is why the bundle is an IIFE that assigns globals rather than an ES module.
 *
 * So: three-bundle.js is an esbuild IIFE bundle of three@0.185.1 — the exact
 * version run 3 pinned — that sets window.THREE and window.THREE_EXTRAS.
 * This file wraps that in the same `await` shape the old CDN import had, so
 * call sites change by one line.
 *
 * Rebuild the bundle with:
 *   npm i three@0.185.1 esbuild
 *   npx esbuild vendor/three-bundle.entry.js --bundle --format=iife \
 *       --minify --target=es2020 --outfile=vendor/three-bundle.js
 *
 * 766 KB raw / 199 KB gzipped. Serve it gzipped and it costs less than one of
 * the work stills.
 */
(function () {
  "use strict";

  var CDN = "https://esm.sh/three@0.185.1";
  var cached = null;

  /* Resolves to the THREE namespace, with the examples/jsm helpers hung off it
     as .SVGLoader / .BufferGeometryUtils / .EffectComposer / .RenderPass /
     .UnrealBloomPass / .ShaderPass, so a call site can destructure whatever it
     needs from one object.

     Local bundle first. The CDN is a FALLBACK, not the path — it only runs if
     someone deleted three-bundle.js or the <script> tag. Keeping it means a
     stripped checkout still renders instead of silently losing three sections. */
  function loadTHREE() {
    if (cached) return cached;

    if (window.THREE) {
      var T = window.THREE;
      var X = window.THREE_EXTRAS || {};
      for (var k in X) if (!(k in T)) { try { T[k] = X[k]; } catch (e) {} }
      T.__source = "local";
      cached = Promise.resolve(T);
      return cached;
    }

    console.warn(
      "[three-loader] vendor/three-bundle.js did not load — falling back to " +
      CDN + ". This will not work offline or on file://."
    );

    cached = Promise.all([
      import(CDN),
      import(CDN + "/examples/jsm/loaders/SVGLoader.js").catch(function () { return {}; }),
      import(CDN + "/examples/jsm/utils/BufferGeometryUtils.js").catch(function () { return {}; })
    ]).then(function (mods) {
      var T = Object.assign({}, mods[0]);
      if (mods[1].SVGLoader) T.SVGLoader = mods[1].SVGLoader;
      T.BufferGeometryUtils = mods[2];
      T.__source = "cdn";
      return T;
    });
    return cached;
  }

  window.loadTHREE = loadTHREE;
})();
