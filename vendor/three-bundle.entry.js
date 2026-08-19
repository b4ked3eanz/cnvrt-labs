// Vendored three.js bundle for cnvrt.
// Exposes everything the site needs as globals so a CLASSIC <script src> can
// load it — which is the only script form that works on a file:// page.
import * as THREE from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
window.THREE = THREE;
window.THREE_EXTRAS = {
  SVGLoader, BufferGeometryUtils,
  EffectComposer, RenderPass, UnrealBloomPass, ShaderPass,
};
