// Toon materials (ramp shading, rim, glow, wind sway, occluder dither, near-camera dither, instance distance fades and
// LOD crossfades), clip-space pixel outlines, and a small geometry builder that bakes vertex colours so a whole model
// merges into one draw call. WP7: NEAR_FADE, px outlines, instance fades (arch §6.4, §9.2).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { patchLeafPrint } from './leaf-print.js';
import { perf as TP } from './tune.js';

// Shared uniforms (referenced by every material — update once per frame).
export const U = {
  uTime: { value: 0 },
  uNight: { value: 0 },
  uCloudShade: { value: new THREE.Vector4() }, // sun XZ, drift, daylight
  uPip: { value: new THREE.Vector3(0, -999, 0) },
  uOccC: { value: new THREE.Vector2(-9999, -9999) },
  uOccR: { value: 1 },
  uOccDepth: { value: 0 },
  uRim: { value: new THREE.Color(1, 0.97, 0.9) },
  uRimStr: { value: 0.32 },
  // WP7: size of the pass being drawn (px outlines, particle caps), its px scale (height / 1080, floored so small screens
  // keep a readable line) and the main pass's dynamic-resolution scale; near-camera dither bands (view depth, m)
  uRes: { value: new THREE.Vector2(1920, 1080) },
  uPxK: { value: 1 },
  uPassK: { value: 1 },
  uOlCap: { value: TP.outlineCap },
  uNearFade: { value: new THREE.Vector2(...TP.nearFade) },
  uNearFadeF: { value: new THREE.Vector2(...TP.nearFadeFoliage) },
  uOlNear: { value: new THREE.Vector2(...TP.outlineNear) },
  uOlThin: { value: new THREE.Vector3(...TP.outlineThin) },
  // r3 canopy cutaway: 0 with the camera at the eye (FP) … 1 once it is off the eye (TP, the V blend, shots), set every
  // frame by wp7-perf; the band (m beyond a tree's canopy radius) over which a tree beside the camera comes back
  uCutK: { value: 0 },
  uCutBand: { value: new THREE.Vector2(...TP.cutaway.band) },
  // r4: (camera forward x, z in the ground plane, Pip's depth along it in m): a tree at or past Pip's depth keeps its
  // crown (uCutDepth: the fade band around that depth); and a crown whose base is uCutHigh m above the camera keeps it too
  uCutFwd: { value: new THREE.Vector3(0, 1, 1e3) },
  uCutDepth: { value: new THREE.Vector2(...TP.cutaway.depth) },
  uCutHigh: { value: new THREE.Vector2(...TP.cutaway.high) },
};
/** WP7: keep the px-outline / particle uniforms in step with the pass being drawn (perf module: resize, quality, and the
 *  scaled main pass of dynamic resolution, passK = its size / the drawing buffer's) */
export function setBufferSize(w, h, passK = 1) {
  U.uRes.value.set(Math.max(1, w), Math.max(1, h));
  U.uPxK.value = Math.max(Math.max(1, h) / 1080, TP.outlinePxKMin * passK);
  U.uPassK.value = passK;
}

const GRAD_STEPS = {
  char: [85, 163, 255],
  soft: [80, 136, 195, 255],
  terrain: [150, 175, 215, 255],
};
const gradSteps = (name) => GRAD_STEPS[name] || GRAD_STEPS.char;
const gradCache = {};
/** the 1-px ramp texture of a toon gradient (kept as each toonMat's .gradientMap, and for terrain / grass that still
 *  sample it); toonMat itself shades with the same ramp in ALU (TOON_RAMP), no texture fetch per light */
export function gradientTex(name) {
  if (gradCache[name]) return gradCache[name];
  const steps = gradSteps(name);
  const data = new Uint8Array(steps.length * 4);
  steps.forEach((v, i) => { data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = v; data[i * 4 + 3] = 255; });
  const t = new THREE.DataTexture(data, steps.length, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = name === 'terrain' ? THREE.LinearFilter : THREE.NearestFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  gradCache[name] = t;
  return t;
}

/** ALU toon ramp: exactly what three's gradientmap_pars_fragment samples from gradientTex(name) (coord.x = dotNL * 0.5 +
 *  0.5, clamp-to-edge): NearestFilter = the step of texel floor(x * N), LinearFilter ('terrain') = the piecewise-linear
 *  ramp through the texel centres. uGrad = the ramp's values / 255 (a 3-step ramp repeats its last value), uGradN = (N,
 *  linear 0 | 1). Per-material uniforms (rampUniforms), so materials with different ramps share one program */
export const TOON_RAMP = /* glsl */`
uniform vec4 uGrad; uniform vec2 uGradN;
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
  float s = clamp( dot( normal, lightDirection ) * 0.5 + 0.5, 0.0, 1.0 ) * uGradN.x;
  float g;
  if ( uGradN.y > 0.5 ) {
    float t = s - 0.5;
    g = uGrad.x + ( uGrad.y - uGrad.x ) * clamp( t, 0.0, 1.0 ) + ( uGrad.z - uGrad.y ) * clamp( t - 1.0, 0.0, 1.0 ) + ( uGrad.w - uGrad.z ) * clamp( t - 2.0, 0.0, 1.0 );
  } else {
    g = uGrad.x + ( uGrad.y - uGrad.x ) * step( 1.0, s ) + ( uGrad.z - uGrad.y ) * step( 2.0, s ) + ( uGrad.w - uGrad.z ) * step( 3.0, s );
  }
  return vec3( g );
}`;
const rampCache = {};
/** { uGrad, uGradN } uniform objects of a named ramp (shared, read-only) for TOON_RAMP */
export function rampUniforms(name) {
  const k = GRAD_STEPS[name] ? name : 'char';
  if (rampCache[k]) return rampCache[k];
  const st = gradSteps(k), v = (i) => st[Math.min(i, st.length - 1)] / 255;
  return (rampCache[k] = { uGrad: { value: new THREE.Vector4(v(0), v(1), v(2), v(3)) }, uGradN: { value: new THREE.Vector2(st.length, k === 'terrain' ? 1 : 0) } });
}
/** swap a MeshToonMaterial shader's gradient-map fetch for the ALU ramp (onBeforeCompile; the material keeps its
 *  gradientMap, so USE_GRADIENTMAP and the program parameters are unchanged; the sampler is simply never declared) */
export function patchToonRamp(sh, name) {
  if (!sh.fragmentShader.includes('#include <gradientmap_pars_fragment>')) return false;
  Object.assign(sh.uniforms, rampUniforms(name));
  sh.fragmentShader = sh.fragmentShader.replace('#include <gradientmap_pars_fragment>', TOON_RAMP);
  return true;
}
/** lights_fragment_begin with a range test per point light: a fragment beyond a light's cutoff distance skips its
 *  direction, attenuation, shadow and RE_Direct (it would add exactly 0: getDistanceAttenuation is 0 at d ≥ distance).
 *  An if, not a continue: three unrolls that loop into plain blocks. null if the chunk text is not the expected one */
let lightsChunk;
function pointRangeChunk() {
  if (lightsChunk !== undefined) return lightsChunk;
  const c = THREE.ShaderChunk.lights_fragment_begin || '';
  const rx = /(\t\tpointLight = pointLights\[ i \];\n)((?:(?!#pragma unroll_loop_end)[\s\S])*?RE_Direct\( directLight,[^;]*;\n)(\t\}\n\t#pragma unroll_loop_end)/;
  const out = c.replace(rx, (_, a, body, end) => a
    + '\t\t{ vec3 plV = pointLight.position - geometryPosition;\n\t\tif ( pointLight.distance <= 0.0 || dot( plV, plV ) < pointLight.distance * pointLight.distance ) {\n'
    + body + '\t\t} }\n' + end);
  return (lightsChunk = out === c ? null : out);
}
// toonMat's `lightMin`: the light keeps its direction, and its strength is the one it has at that distance (plV: pointRangeChunk's)
const POINT_INFO = 'getPointLightInfo( pointLight, geometryPosition, directLight );';
const LIGHT_MIN = '\n\t\tif ( uLightMin > 0.0 ) directLight.color = pointLight.color * getDistanceAttenuation( max( length( plV ), uLightMin ), pointLight.distance, pointLight.decay );';
/** put the point-light range test (pointRangeChunk) into a three material shader in onBeforeCompile (the near grass
 *  cards, any MeshToon / MeshLambert-style material): out-of-range lamps cost a fragment one dot product, not their
 *  attenuation, shadow and RE_Direct. → true when patched (false: no lights chunk to replace, or an unexpected chunk) */
export function patchPointLightSkip(sh) {
  const lc = pointRangeChunk();
  if (!lc || !sh.fragmentShader.includes('#include <lights_fragment_begin>')) return false;
  sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>', lc);
  return true;
}

const PROF_BINS = 12;   // WP7: height bands of an instanced hull's radial profile (radialProfile / outlineMat)

const BAYER = /* glsl */`
float bayer4(vec2 p) {
  // the 4×4 Bayer matrix {0,8,2,10, 12,4,14,6, 3,11,1,9, 15,7,13,5}[x + 4y] by bit interleave (no local array: an indexed
  // array lands in scratch memory on some GPUs): bit3 = (x^y)&1, bit2 = y&1, bit1 = (x^y)&2, bit0 = (y>>1)&1
  ivec2 i = ivec2(mod(p, 4.0));
  int a = i.x ^ i.y;
  return float(((a & 1) << 3) | ((i.y & 1) << 2) | (a & 2) | ((i.y >> 1) & 1)) * 0.0625 + 0.03125;
}`;

const OCC_FRAG = /* glsl */`
  {
    if (vViewDepth < uOccDepth) {
      vec2 occd = gl_FragCoord.xy - uOccC;
      float od = length(occd * vec2(1.0, 0.8)) / uOccR;
      if (od < 1.0) {
        float a = smoothstep(0.35, 1.0, od);
        if (a * 0.95 < bayer4(gl_FragCoord.xy)) discard;
      }
    }
  }`;

// wind sway and Pip's push are per-material uniforms (uSwayOn, uPushOn: 0 | 1), not defines, so they add no program
// variants; a rigid material takes three's own project_vertex path (the sins are skipped, a uniform branch)
const SWAY_PROJECT = /* glsl */`
  vec4 mvPosition = vec4( transformed, 1.0 );
  #ifdef USE_BATCHING
    mvPosition = batchingMatrix * mvPosition;
  #endif
  #ifdef USE_INSTANCING
    mvPosition = instanceMatrix * mvPosition;
  #endif
  if (uSwayOn > 0.5) {
    vec4 swW = modelMatrix * mvPosition;
    float swH = max(transformed.y - uSwayBase, 0.0);
    #ifdef NEAR_FOLIAGE
      vSwayH = swH;
    #endif
    float swS = sin(uTime * 1.7 + swW.x * 0.33 + swW.z * 0.27) + 0.45 * sin(uTime * 3.1 + swW.z * 0.61 + swW.x * 0.2);
    swW.x += swS * uSway * swH;
    swW.z += swS * 0.55 * uSway * swH;
    if (uPushOn > 0.5) {
      vec2 swD = swW.xz - uPip.xz;
      float swL = length(swD) + 1e-4;
      float swP = (1.0 - smoothstep(0.25, 1.05, swL)) * step(abs(swW.y - uPip.y), 2.0);
      swW.xz += swD / swL * swP * swH * 0.65;
      swW.y -= swP * swH * 0.25;
    }
    mvPosition = viewMatrix * swW;
  } else {
    mvPosition = modelViewMatrix * mvPosition;
  }
  gl_Position = projectionMatrix * mvPosition;
`;

// Project soft, slowly travelling pools of light across everything in the world.
// Compute them after instancing and sway, once per vertex. A shadow only cools
// the reflected light, leaving emissive details (windows, lanterns) luminous.
export function patchDaylight(sh) {
  sh.uniforms.uCloudShade = U.uCloudShade;
  sh.vertexShader = 'uniform vec4 uCloudShade; varying float vCloud;\n' + sh.vertexShader.replace('#include <fog_vertex>', /* glsl */`
    #include <fog_vertex>
    vec3 terrainP = cameraPosition + (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz;
    vec2 cpXZ = terrainP.xz - terrainP.y * uCloudShade.xy;
    vec2 drift = vec2(0.95, 0.42) * uCloudShade.z;
    vec2 bands = sin(vec2(dot(cpXZ, vec2(0.29, 0.12)), dot(cpXZ, vec2(-0.17, 0.21))) - drift);
    vCloud = (1.0 - smoothstep(-1.35, 0.45, bands.x + bands.y)) * uCloudShade.w;
  `);
  sh.fragmentShader = 'varying float vCloud;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', /* glsl */`
    vec3 indirect = reflectedLight.indirectDiffuse;
    vec3 direct = reflectedLight.directDiffuse;
    outgoingLight -= vCloud * (direct * vec3(0.57, 0.44, 0.20) + indirect * vec3(0.18, 0.10, 0.0));
    // The ground and nearby foliage throw a little violet skylight back into the shadows.
    float shade = clamp(1.0 - dot(direct, vec3(0.6, 1.15, 0.25)), 0.0, 1.0);
    outgoingLight += shade * vec3(0.012, 0.018, 0.032) * (0.27 + dot(diffuseColor.rgb, vec3(0.4, 0.7, 0.3)));
    #include <opaque_fragment>
  `);
}

// WP7 fragment dithers: near-camera fade (NEAR_FADE; swaying foliage above its sway base uses the wider band) and the
// instanced LOD crossfade (uLodSide 0 = the full model fades out, 1 = the proxy fades in, complementary Bayer masks; −1 =
// none). The LOD side and the instance fade are uniforms, not defines, so they add no program variants (boot compiles)
const LOD_FRAG = /* glsl */`
  if (uLodSide > -0.5) {
    float lk = smoothstep(uLodBand.x, uLodBand.y, vInstD), lb = bayer4(gl_FragCoord.xy);
    if (uLodSide < 0.5 ? lk > lb : lk <= lb) discard;
  }`;
const NEAR_FRAG = /* glsl */`
  #ifdef NEAR_FADE
  {
    vec2 nfB = uNearFadeM;
    #ifdef NEAR_FOLIAGE
      if (vSwayH > 0.02) nfB = uNearFadeF;
    #endif
    if (vViewDepth < nfB.y && smoothstep(nfB.x, nfB.y, vViewDepth) <= bayer4(gl_FragCoord.xy)) discard;
  }
  #endif
  ${LOD_FRAG}
  #ifdef CUTAWAY
  if (vCutK > 0.004) {
    float cK = vCutK * smoothstep(uCut.x - 0.3, uCut.x - 0.02, vCutP.x);   // full at the canopy base (a tier's flat underside)
    #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
      if (vCutP.y <= uCut.z && vColor.r > vColor.g * 1.2) cK = 0.0;   // keep the bole, cut the forks with the canopy
    #endif
    if (cK > bayer4(gl_FragCoord.xy)) discard;
  }
  #endif`;
// WP7 instance distance (XZ, camera to the instance origin, the same measure as the CPU culler) and scale fade (a no-op
// with the default band [1e9, 2e9])
const INST_VERT = /* glsl */`
  #ifdef USE_INSTANCING
  {
    vec3 iO = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz;
    float iD = length(iO.xz - cameraPosition.xz);
    vInstD = iD;
    transformed *= 1.0 - smoothstep(uInstFade.x, uInstFade.y, iD);
  }
  #else
    vInstD = 0.0;
  #endif`;
// r3 canopy cutaway (CUTAWAY, instanced trees; RULINGS r3): a tree whose axis is within its canopy radius (+ uCutBand) of
// the camera in the ground plane, with the camera below its top, is dithered out above its canopy base while the camera is
// off the eye (uCutK). Per instance (its origin, width and height), so it never pops; the trunk (brown vertex colour) stays,
// and the shadow too (the depth pass never runs this material). uCut = (canopy base, canopy radius, trunk radius kept by
// the hull, top) in model units: vCutK = this instance's amount, vCutP = (model y, model radius).
// r4: only trees beside or behind the camera — one whose axis is at or past Pip's depth along the view (uCutFwd.z +
// uCutDepth) keeps its crown (the TP camera 2.6 m back put the tree Pip walks up to inside the band: its crown went to a
// screen door), and so does a crown whose base is uCutHigh m over the camera (a palm looked up at: the flat underside the
// ruling removes only exists at camera height)
const CUT_VERT = /* glsl */`
  #ifdef CUTAWAY
    vCutK = 0.0; vCutP = vec2(transformed.y, length(transformed.xz));
    #ifdef USE_INSTANCING
    {
      mat4 cM = modelMatrix * instanceMatrix;
      float cS = length(cM[1].xyz), cD = length(cM[3].xz - cameraPosition.xz), cR = uCut.y * length(cM[0].xyz);
      vCutK = uCutK * (1.0 - smoothstep(cR + uCutBand.x, cR + uCutBand.y, cD)) * (1.0 - smoothstep(uCut.w * cS, uCut.w * cS + 1.5, cameraPosition.y - cM[3].y));
      float cDep = dot(cM[3].xz - cameraPosition.xz, uCutFwd.xy);
      vCutK *= (1.0 - smoothstep(uCutFwd.z + uCutDepth.x, uCutFwd.z + uCutDepth.y, cDep)) * (1.0 - smoothstep(uCutHigh.x, uCutHigh.y, uCut.x * cS + cM[3].y - cameraPosition.y));
    }
    #endif
  #endif`;
const CUT_PARS = /* glsl */`
  #ifdef CUTAWAY
    uniform vec4 uCut; uniform float uCutK; uniform vec2 uCutBand; uniform vec3 uCutFwd; uniform vec2 uCutDepth; uniform vec2 uCutHigh; varying float vCutK; varying vec2 vCutP;
  #endif`;

/**
 * Toon material.
 * o: { color, map, vc (vertex colours, default true), grad, glow (uses 'glow' attribute), nightGlow,
 *      glowBase, sway, swayBase, push, occ, transparent, opacity, side, rim,
 *      nearFade (WP7, default true: dithered out near the camera; false = off (viewmodel); [a, b] = own band in m),
 *      glowLum [lo, hi] (S-062): only what is light in the map glows: the glow comes in from luminance lo to hi (0-1, as the
 *      painter sees it), lightMin (m, S-091): no point light lights it as if it were nearer than this (what Pip holds up over his
 *      head is a hand's breadth from his own night light, which burned it out to white), px (accepted: every shared outline is
 *      pixel-width since WP7), instFade [a, b] (instanced: scale to 0 by camera distance), lod 0 | 1 + lodBand [a, b] (instanced: Bayer crossfade between a full model and its proxy),
 *      cut [canopy base, canopy radius, trunk radius, top] (r3, instanced trees: canopy cutaway beside the TP camera) }
 */
export function toonMat(o = {}) {
  const m = new THREE.MeshToonMaterial({
    color: o.color ?? 0xffffff,
    vertexColors: o.vc !== false,
    gradientMap: gradientTex(o.grad || 'char'),
    map: o.map || null,
    transparent: !!o.transparent,
    opacity: o.opacity ?? 1,
    side: o.side ?? THREE.FrontSide,
    depthWrite: o.depthWrite ?? true,
    alphaTest: o.alphaTest || 0,
  });
  const flash = { value: 0 };
  const flashColor = { value: new THREE.Color(1, 1, 1) };
  const sway = { value: o.sway || 0 };
  const swayBase = { value: o.swayBase || 0 };
  const glowK = { value: new THREE.Vector2(o.glowBase ?? 1, o.nightGlow ? (o.nightGlowAmt ?? 1.6) : 0) };
  // (S-062: linear light; the default lets everything glow. A uniform, not a define: no new program)
  const glowLum = { value: new THREE.Vector2(...(o.glowLum ? o.glowLum.map((v) => Math.pow(v, 2.2)) : [-2, -1])) };
  const lightMin = { value: o.lightMin || 0 };   // (a uniform, not a define: no new program)
  const rimStr = { value: o.rim ?? 1 };
  const nearOn = o.nearFade !== false;
  const nearM = Array.isArray(o.nearFade) ? { value: new THREE.Vector2(o.nearFade[0], o.nearFade[1]) } : U.uNearFade;
  const instFade = { value: new THREE.Vector2(...(o.instFade || [1e9, 2e9])) };
  const lod = o.lod === 0 || o.lod === 1 ? o.lod : -1;
  const lodBand = { value: new THREE.Vector2(...(o.lodBand || TP.lodBand)) }, lodSide = { value: lod };
  m.userData.flash = flash;
  m.userData.flashColor = flashColor;
  m.userData.sway = sway;
  m.userData.glowK = glowK;
  m.userData.glowLum = glowLum;
  if (nearM !== U.uNearFade) m.userData.nearFade = nearM;   // (its own band: S-073's fading hood moves it)
  m.userData.instFade = instFade;
  m.userData.lodBand = lodBand;
  m.userData.px = !!o.px;
  const cut = { value: new THREE.Vector4(...(o.cut || [0, 0, 0, 0])) };
  m.userData.cut = cut;
  // WP7 perf: glow, sway, push and occ are per-material uniforms (0 | 1), not defines: one program serves them all (the
  // program key keeps only map, NEAR_FADE and CUTAWAY). A mesh without a 'glow' attribute reads it as 0 under uGlowOn 0
  // (gated in the vertex shader, so a stale generic attribute value can never light it); the ramp is ALU (TOON_RAMP)
  const flags = { near: nearOn, cut: !!o.cut };
  const gates = { uGlowOn: { value: o.glow ? 1 : 0 }, uSwayOn: { value: o.sway ? 1 : 0 }, uPushOn: { value: o.sway && o.push ? 1 : 0 }, uOccOn: { value: o.occ ? 1 : 0 } };
  const ramp = rampUniforms(o.grad || 'char');
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, gates, { uFlash: flash, uFlashColor: flashColor, uSway: sway, uSwayBase: swayBase, uGlowK: glowK, uGlowLum: glowLum, uLightMin: lightMin, uRimK: rimStr, uNearFadeM: nearM, uInstFade: instFade, uLodBand: lodBand, uLodSide: lodSide, uCut: cut });
    let vs = sh.vertexShader;
    let fs = sh.fragmentShader;
    const defs = (flags.near ? '#define NEAR_FADE\n#define NEAR_FOLIAGE\n' : '') + (flags.cut ? '#define CUTAWAY\n' : '');
    vs = defs + CUT_PARS + `
      uniform float uTime; uniform float uSway; uniform float uSwayBase; uniform vec3 uPip; uniform vec2 uInstFade;
      uniform float uGlowOn; uniform float uSwayOn; uniform float uPushOn;
      varying float vViewDepth; varying float vInstD;
      #ifdef NEAR_FOLIAGE
        varying float vSwayH;
      #endif
      attribute float glow; varying float vGlow;
    ` + vs;
    vs = vs.replace('#include <begin_vertex>', `#include <begin_vertex>\nvGlow = uGlowOn > 0.5 ? glow : 0.0;\n${CUT_VERT}\n${INST_VERT}\n#ifdef NEAR_FOLIAGE\n vSwayH = 0.0;\n#endif`);
    vs = vs.replace('#include <project_vertex>', SWAY_PROJECT);
    vs = vs.replace('#include <fog_vertex>', '#include <fog_vertex>\n vViewDepth = -mvPosition.z;');
    fs = defs + CUT_PARS + `
      uniform float uFlash; uniform vec3 uFlashColor; uniform float uNight; uniform vec2 uGlowK; uniform vec2 uGlowLum; uniform float uLightMin;
      uniform vec3 uRim; uniform float uRimStr; uniform float uRimK;
      uniform vec2 uOccC; uniform float uOccR; uniform float uOccDepth; uniform float uOccOn;
      uniform vec2 uNearFadeM; uniform vec2 uNearFadeF; uniform vec2 uLodBand; uniform float uLodSide;
      varying float vViewDepth; varying float vInstD;
      #ifdef NEAR_FOLIAGE
        varying float vSwayH;
      #endif
      varying float vGlow;
      ${BAYER}
    ` + fs;
    Object.assign(sh.uniforms, ramp);
    fs = fs.replace('#include <gradientmap_pars_fragment>', TOON_RAMP);
    const lc = pointRangeChunk();
    if (lc) fs = fs.replace('#include <lights_fragment_begin>', lc.replace(POINT_INFO, POINT_INFO + LIGHT_MIN));
    fs = fs.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n  if (uOccOn > 0.5)' + OCC_FRAG + NEAR_FRAG);
    fs = fs.replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
        #ifdef USE_MAP
          float glowL = smoothstep(uGlowLum.x, uGlowLum.y, dot(sampledDiffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)));
        #else
          const float glowL = 1.0;
        #endif
        totalEmissiveRadiance += diffuseColor.rgb * vGlow * glowL * (uGlowK.x + uNight * uGlowK.y);`);
    fs = fs.replace('#include <opaque_fragment>', `
      {
        float rimF = 1.0 - max(dot(normalize(vViewPosition), normal), 0.0);
        outgoingLight += uRim * smoothstep(0.62, 1.0, rimF) * uRimStr * uRimK * diffuseColor.rgb * (1.0 - 0.6 * uNight);
      }
      outgoingLight = mix(outgoingLight, uFlashColor, uFlash);
      #include <opaque_fragment>`);
    sh.vertexShader = vs;
    sh.fragmentShader = fs;
    if (nearOn) patchDaylight(sh);
    if (flags.cut || o.leafPrint) patchLeafPrint(sh, o.leafPrint);
  };
  m.userData.gates = gates;
  m.customProgramCacheKey = () => 'toon' + (o.map ? 'm' : '') + (flags.near ? 'n' : '') + (flags.cut ? 'c' : '') + (o.leafPrint || '');
  return m;
}

/**
 * Inverted-hull outline. Works with InstancedMesh.
 * - WP7 pixel mode (o.px: width in px at 1080p, scaled with the pass height; true = derived from o.width): extruded in clip
 *   space so far lines keep their pixel width, thinned with distance and faded to nothing over o.far = [start, end] m
 *   (camera distance to the instance origin when instanced, else the view depth). Near the eye the line never gets thinner
 *   than o.w metres projected (the foundation's world-space ink, so characters, bosses and near props keep a bold line),
 *   capped at TUNE.perf.outlineCap px; it ramps in over the near band (fragments nearer than its start are discarded).
 *   Instanced hulls with a radial profile (setHullProfile) draw nothing while the eye is inside that instance's crown /
 *   bush (+ TUNE.perf.outlineInside m): from inside, a closed hull is all back faces and would fill the view.
 * - legacy world mode (no o.px: the viewmodel's 4 mm line): view-space extrusion of o.width × clamp(dist / 11, 0.75, 4).
 * The LOD side (o.lod 0 | 1 with o.lodBand) and the instance fade (o.instFade) are uniforms: no extra program variants.
 * r3: o.cut (instanced trees, as toonMat's): the hull of a canopy cut away beside the TP camera goes with it (the trunk's
 * hull, inside o.cut[2] of the axis, stays).
 */
export function outlineMat(o = {}) {
  const px = o.px == null || o.px === false ? 0 : o.px === true ? Math.min(3.5, Math.max(1.2, (o.width ?? 0.03) * 60)) : +o.px;
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uColor: { value: new THREE.Color(o.color ?? 0x3d2416) },
    uWidth: { value: o.width ?? 0.03 },
    uSway: { value: o.sway || 0 },
    uSwayBase: { value: o.swayBase || 0 },
    uPx: { value: px },
    uWorldW: { value: px ? (o.w ?? 0) : 0 },
    uFar: { value: new THREE.Vector2(...(o.far || [40, 55])) },
    uLodBand: { value: new THREE.Vector2(...(o.lodBand || [1e9, 2e9])) },
    uLodSide: { value: px && o.lodBand ? (o.lod === 1 ? 1 : 0) : -1 },
    uInstFade: { value: new THREE.Vector2(...(o.instFade || [1e9, 2e9])) },
    uProf: { value: new Float32Array(PROF_BINS) },
    uProfY: { value: new THREE.Vector3(0, -1, TP.outlineInside) },   // y0, y1 (model units; y1 ≤ y0 = no profile), margin m
    uCut: { value: new THREE.Vector4(...(o.cut || [0, 0, 0, 0])) },
    // sway / push / occluder dither: uniforms, not defines (no program variants; a rigid hull skips the sway math)
    uSwayOn: { value: o.sway ? 1 : 0 },
    uPushOn: { value: o.sway && o.push ? 1 : 0 },
    uOccOn: { value: o.occ ? 1 : 0 },
  }]);
  Object.assign(uniforms, { uTime: U.uTime, uPip: U.uPip, uOccC: U.uOccC, uOccR: U.uOccR, uOccDepth: U.uOccDepth, uNight: U.uNight, uRes: U.uRes, uPxK: U.uPxK, uOlNear: U.uOlNear, uOlThin: U.uOlThin, uOlCap: U.uOlCap, uCutK: U.uCutK, uCutBand: U.uCutBand, uCutFwd: U.uCutFwd, uCutDepth: U.uCutDepth, uCutHigh: U.uCutHigh });
  const defs = (px ? '#define PX_OUTLINE\n' : '') + (o.cut ? '#define CUTAWAY\n' : '');
  const m = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    fog: true,
    vertexShader: defs + /* glsl */`
      #include <common>
      #include <fog_pars_vertex>
      uniform float uWidth; uniform float uTime; uniform float uSway; uniform float uSwayBase; uniform vec3 uPip;
      uniform float uSwayOn; uniform float uPushOn;
      uniform float uPx; uniform float uWorldW; uniform vec2 uFar; uniform vec2 uRes; uniform float uPxK; uniform float uOlCap;
      uniform vec2 uOlNear; uniform vec3 uOlThin; uniform vec2 uInstFade; uniform float uProf[${PROF_BINS}]; uniform vec3 uProfY;
      varying float vViewDepth; varying float vInstD;
      #ifdef PX_OUTLINE
        varying float vOlK;
      #endif
      ${CUT_PARS}
      void main() {
        #include <beginnormal_vertex>
        #include <defaultnormal_vertex>
        #include <begin_vertex>
        ${CUT_VERT}
        float od = -1.0, inside = 0.0;
        vInstD = 0.0;
        #ifdef USE_INSTANCING
        {
          mat4 iM = modelMatrix * instanceMatrix;
          od = length(iM[3].xz - cameraPosition.xz);
          vInstD = od;
          transformed *= 1.0 - smoothstep(uInstFade.x, uInstFade.y, od);   // the hull shrinks with its model
          if (uProfY.y > uProfY.x) {
            // the eye in this instance's local frame (XZ width, Y height, rotation)
            vec3 lc = cameraPosition - iM[3].xyz, ax = iM[0].xyz;
            float s2 = dot(ax, ax), mg = uProfY.z * inversesqrt(s2);
            vec3 l = vec3(dot(lc, ax), dot(lc, iM[1].xyz), dot(lc, iM[2].xyz)) / vec3(s2, dot(iM[1].xyz, iM[1].xyz), s2);
            if (l.y > uProfY.x - mg && l.y < uProfY.y + mg) {
              int b = int(clamp((l.y - uProfY.x) / (uProfY.y - uProfY.x) * ${PROF_BINS}.0, 0.0, ${PROF_BINS}.0 - 0.001));
              if (length(l.xz) < uProf[b] + mg) inside = 1.0;
            }
          }
        }
        #endif
        ${SWAY_PROJECT}
        vec3 n = normalize(transformedNormal);
        #ifdef FLIP_SIDED
          n = -n; // BackSide flips normals in defaultnormal_vertex; the hull must still grow outward
        #endif
        float dist = -mvPosition.z;
        #ifdef PX_OUTLINE
          if (od < 0.0) od = dist;
          // px at 1080p (× the pass scale), thinner with distance; never under the near world width (projected), capped
          float wpx = max(uPx * uPxK * mix(1.0, uOlThin.z, smoothstep(uOlThin.x, uOlThin.y, od)), uWorldW * projectionMatrix[1][1] * uRes.y * 0.5 / max(dist, 0.05));
          wpx = min(wpx, uOlCap * uPxK);
          float k = smoothstep(uOlNear.x, uOlNear.y, dist) * (1.0 - smoothstep(uFar.x, uFar.y, od)) * (1.0 - inside);
          vec4 nc = projectionMatrix * vec4(n, 0.0);
          float nl = length(nc.xy);
          vec2 dir = nl > 1e-6 ? nc.xy / nl : vec2(0.0);
          gl_Position.xy += dir * (wpx * k * 2.0) / uRes * gl_Position.w;
          vOlK = k;
          vViewDepth = dist;
        #else
          mvPosition.xyz += n * uWidth * clamp(dist / 11.0, 0.75, 4.0);
          gl_Position = projectionMatrix * mvPosition;
          vViewDepth = -mvPosition.z;
        #endif
        #include <fog_vertex>
      }`,
    fragmentShader: defs + /* glsl */`
      #include <common>
      #include <fog_pars_fragment>
      uniform vec3 uColor; uniform float uNight; uniform vec2 uOlNear; uniform vec2 uLodBand; uniform float uLodSide;
      uniform vec2 uOccC; uniform float uOccR; uniform float uOccDepth; uniform float uOccOn;
      varying float vViewDepth; varying float vInstD;
      #ifdef PX_OUTLINE
        varying float vOlK;
      #endif
      ${CUT_PARS}
      ${BAYER}
      void main() {
        #ifdef PX_OUTLINE
          if (vViewDepth < uOlNear.x || vOlK < 0.02) discard;   // inside the near band / faded out / eye in the crown
        #endif
        ${LOD_FRAG}
        #ifdef CUTAWAY
          if (vCutK > 0.004 && vCutP.y > uCut.z && vCutK * smoothstep(uCut.x - 0.3, uCut.x - 0.02, vCutP.x) > bayer4(gl_FragCoord.xy)) discard;
        #endif
        if (uOccOn > 0.5) ${OCC_FRAG}
        // The distant ink recedes to a cool, softer line between tree crowns.
        vec3 ink = mix(uColor, vec3(0.095, 0.115, 0.13), smoothstep(6.0, 54.0, vViewDepth));
        gl_FragColor = vec4(ink * mix(vec3(1.0), vec3(0.46, 0.55, 0.84), uNight), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  m.userData.px = px; m.userData.far = uniforms.uFar; m.userData.lodBand = uniforms.uLodBand; m.userData.instFade = uniforms.uInstFade;
  m.userData.prof = uniforms.uProf; m.userData.profY = uniforms.uProfY; m.userData.cut = uniforms.uCut;
  return m;
}

// WP7: radial profile of an instanced hull (the eye-in-crown test of outlineMat)
/** max distance from the model's Y axis per height band (model units), sampled along every triangle edge (the maximum of
 *  the radius over a triangle's slice lies on its edges) → { y0, y1, r: Float32Array(PROF_BINS) } */
export function radialProfile(geo) {
  const p = geo.attributes.position, idx = geo.index;
  if (!geo.boundingBox) geo.computeBoundingBox();
  const y0 = geo.boundingBox.min.y, y1 = geo.boundingBox.max.y, bh = (y1 - y0) / PROF_BINS || 1, r = new Float32Array(PROF_BINS);
  const nTri = idx ? idx.count / 3 : p.count / 3, vi = (i) => (idx ? idx.getX(i) : i);
  for (let t = 0; t < nTri; t++) {
    for (let e = 0; e < 3; e++) {
      const a = vi(t * 3 + e), b = vi(t * 3 + ((e + 1) % 3));
      const ax = p.getX(a), ay = p.getY(a), az = p.getZ(a), bx = p.getX(b), by = p.getY(b), bz = p.getZ(b);
      const n = Math.max(1, Math.ceil(Math.abs(by - ay) / (bh * 0.25)));
      for (let s = 0; s <= n; s++) {
        const f = s / n, y = ay + (by - ay) * f, k = Math.min(PROF_BINS - 1, Math.max(0, Math.floor((y - y0) / bh)));
        const d = Math.hypot(ax + (bx - ax) * f, az + (bz - az) * f);
        if (d > r[k]) r[k] = d;
      }
    }
  }
  return { y0, y1, r };
}
/** give an instanced outline material its model's radial profile (one material per layer: the uniforms are its own) */
export function setHullProfile(mat, prof) {
  if (!mat || !mat.userData.prof || !prof) return;
  mat.userData.prof.value.set(prof.r);
  mat.userData.profY.value.set(prof.y0, prof.y1, TP.outlineInside);
}

// Cached common outline materials (WP7: pixel-width, widths and fade bands in TUNE.perf.outline).
const olCache = {};
export function sharedOutline(kind = 'char') {
  if (olCache[kind]) return olCache[kind];
  const T = TP.outline;
  const cfg = {
    char: { ...T.char },
    tiny: { ...T.tiny },   // S-077: somebody the size of a teacup
    prop: { ...T.prop },
    propOcc: { ...T.propOcc, occ: true },
    big: { ...T.big, occ: true },
    tree: { ...T.tree, occ: true, sway: 0.018, swayBase: 1.6 },
    bush: { ...T.bush, sway: 0.03, swayBase: 0.1 },
  }[kind] || { ...T.prop };
  olCache[kind] = outlineMat(cfg);
  return olCache[kind];
}
// the one glowing material of every projectile and of a lobber's held ball (C11: spores fly at the face)
let projM = null;
export const projectileMat = () => projM || (projM = toonMat({ glow: true, nearFade: true }));

// ---------------------------------------------------------------- geometry builder
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
const _c = new THREE.Color(), _c2 = new THREE.Color();

export class GB {
  constructor() { this.parts = []; this.ol = []; }
  /**
   * Add a geometry with baked colour. o: {x,y,z, rx,ry,rz, s, sx,sy,sz, glow, outline(default true), flat, colorFn(x,y,z,nx,ny,nz)->hex, jitter}
   */
  add(geo, color, o = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    if (g.attributes.uv) g.deleteAttribute('uv');
    if (g.attributes.uv1) g.deleteAttribute('uv1');
    if (o.jitter) {
      // deterministic-ish wobble per unique vertex position so faces stay closed
      const pos = g.attributes.position;
      const seed = o.seed ?? 1;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        const h = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + seed * 3.3) * 43758.5453;
        const f = 1 + (h - Math.floor(h) - 0.5) * o.jitter;
        pos.setXYZ(i, x * f, y * f, z * f);
      }
    }
    if (o.flat || o.jitter) g.computeVertexNormals();
    _e.set(o.rx || 0, o.ry || 0, o.rz || 0, o.order || 'XYZ');
    _q.setFromEuler(_e);
    _p.set(o.x || 0, o.y || 0, o.z || 0);
    const s = o.s ?? 1;
    _s.set(o.sx ?? s, o.sy ?? s, o.sz ?? s);
    _m.compose(_p, _q, _s);
    g.applyMatrix4(_m);
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    const pos = g.attributes.position, nor = g.attributes.normal;
    if (o.colorFn) {
      for (let i = 0; i < n; i++) {
        _c2.set(o.colorFn(pos.getX(i), pos.getY(i), pos.getZ(i), nor.getX(i), nor.getY(i), nor.getZ(i)));
        col[i * 3] = _c2.r; col[i * 3 + 1] = _c2.g; col[i * 3 + 2] = _c2.b;
      }
    } else {
      _c.set(color);
      for (let i = 0; i < n; i++) { col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b; }
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(n).fill(o.glow || 0), 1));
    this.parts.push(g);
    if (o.outline !== false) this.ol.push(g);
    return this;
  }
  sphere(r, color, o = {}) { return this.add(new THREE.SphereGeometry(r, o.ws || 14, o.hs || 10, 0, Math.PI * 2, o.t0 || 0, o.t1 || Math.PI), color, o); }
  ico(r, color, o = {}) { return this.add(new THREE.IcosahedronGeometry(r, o.detail ?? 1), color, { flat: true, ...o }); }
  box(w, h, d, color, o = {}) { return this.add(new THREE.BoxGeometry(w, h, d), color, o); }
  rbox(w, h, d, color, o = {}) { return this.add(roundedBox(w, h, d, o.radius ?? Math.min(w, h, d) * 0.25), color, o); }
  cyl(rt, rb, h, color, o = {}) { return this.add(new THREE.CylinderGeometry(rt, rb, h, o.seg || 14, 1, !!o.open), color, o); }
  cone(r, h, color, o = {}) { return this.add(new THREE.ConeGeometry(r, h, o.seg || 14), color, o); }
  capsule(r, l, color, o = {}) { return this.add(new THREE.CapsuleGeometry(r, l, 4, o.seg || 12), color, o); }
  torus(r, t, color, o = {}) { return this.add(new THREE.TorusGeometry(r, t, o.rs || 8, o.ts || 20, o.arc || Math.PI * 2), color, o); }
  /** a sword blade (bladeGeometry); o.olFrom: its ink line starts there (a guard's top), not inside the guard, where
   *  the hull poked out along the guard as a spur */
  blade(len, w, t, color, o = {}) {
    if (o.olFrom == null) return this.add(bladeGeometry(len, w, t, o), color, o);
    this.add(bladeGeometry(len, w, t, o), color, { ...o, outline: false });
    const { y0 = 0, tipLen = w * 1.6, taper = 0.92 } = o, cut = o.olFrom - y0, wc = w * (1 - (1 - taper) * cut / (len - tipLen));
    this.ol.push(bladeGeometry(len - cut, wc, t, { ...o, y0: o.olFrom, taper: (w * taper) / wc }));
    return this;
  }
  lathe(pts, color, o = {}) { return this.add(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), o.seg || 18), color, o); }
  tube(points, r, color, o = {}) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
    return this.add(new THREE.TubeGeometry(curve, o.tseg || 12, r, o.rs || 7, false), color, o);
  }
  shape(shape, depth, color, o = {}) {
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: o.bevel ?? depth * 0.35, bevelSize: o.bevel ?? depth * 0.35, bevelSegments: 2, curveSegments: o.curve || 8 });
    g.translate(0, 0, -depth / 2);
    return this.add(g, color, o);
  }
  merge(other, o = {}) {
    // merge another builder's parts with transform
    for (const g0 of other.parts) {
      const g = g0.clone();
      _e.set(o.rx || 0, o.ry || 0, o.rz || 0); _q.setFromEuler(_e);
      _p.set(o.x || 0, o.y || 0, o.z || 0); const s = o.s ?? 1; _s.set(o.sx ?? s, o.sy ?? s, o.sz ?? s);
      _m.compose(_p, _q, _s); g.applyMatrix4(_m);
      this.parts.push(g);
      if (other.ol.includes(g0)) this.ol.push(g);
    }
    return this;
  }
  get empty() { return this.parts.length === 0; }
  body() {
    const geo = mergeGeometries(this.parts, false);
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
    return geo;
  }
  build() { return this.parts.length ? { geo: this.body(), ol: this.ol.length ? outlineGeometry(this.ol) : null } : { geo: null, ol: null }; }
  /** S-087b: build(), a generator that lets go between the body and its ink line */
  *buildSteps() {
    if (!this.parts.length) return this.build();
    const geo = this.body();
    yield;
    return { geo, ol: this.ol.length ? outlineGeometry(this.ol) : null };
  }
}

// ---------------------------------------------------------------- fast welding (typed arrays, no string keys)
/** positions of an attribute as a plain Float32Array (xyz), read like getX/getY/getZ (interleaved / normalized ok) */
function positionsF32(a) {
  if (!a.isInterleavedBufferAttribute && a.array instanceof Float32Array && a.itemSize === 3 && !a.normalized) return a.array.subarray(0, a.count * 3);
  const out = new Float32Array(a.count * 3);
  for (let i = 0; i < a.count; i++) { out[i * 3] = a.getX(i); out[i * 3 + 1] = a.getY(i); out[i * 3 + 2] = a.getZ(i); }
  return out;
}
const pow2Above = (n) => { let c = 16; while (c < n) c *= 2; return c; };
/** three's mergeVertices(geo, tol) on a position-only stream, without its string hash: the same key per vertex
 *  (Math.trunc(v × 10^log10(1/tol) + tol/2 × that), per axis), the same first-seen order. pos: Float32Array xyz; idx:
 *  index array or null (then 0..n−1). → { src: Uint32Array (source vertex of each welded vertex), index: Uint32Array, n } */
function weldPositions(pos, idx, tol) {
  tol = Math.max(tol, Number.EPSILON);
  const mul = Math.pow(10, Math.log10(1 / tol)), add = tol * 0.5 * mul;
  const N = idx ? idx.length : pos.length / 3, cap = pow2Above(N * 2), mask = cap - 1;
  const slot = new Int32Array(cap).fill(-1), q = new Float64Array(N * 3), src = new Uint32Array(N), out = new Uint32Array(N);
  let n = 0;
  for (let i = 0; i < N; i++) {
    const v = idx ? idx[i] : i;
    const x = Math.trunc(pos[v * 3] * mul + add), y = Math.trunc(pos[v * 3 + 1] * mul + add), z = Math.trunc(pos[v * 3 + 2] * mul + add);
    let h = (Math.imul(x | 0, 0x9e3779b1) ^ Math.imul(y | 0, 0x85ebca77) ^ Math.imul(z | 0, 0xc2b2ae3d)) >>> 0;
    h = (h ^ (h >>> 15)) & mask;
    let s;
    while ((s = slot[h]) !== -1 && !(q[s * 3] === x && q[s * 3 + 1] === y && q[s * 3 + 2] === z)) h = (h + 1) & mask;
    if (s === -1) { s = n++; slot[h] = s; q[s * 3] = x; q[s * 3 + 1] = y; q[s * 3 + 2] = z; src[s] = v; }
    out[i] = s;
  }
  return { src, index: out, n };
}
/** the index as BufferGeometry.setIndex(array) would type it: Uint32 once any index ≥ 65535 (WebGL2's Uint16 restart) */
function indexAttr(index, n) {
  return new THREE.BufferAttribute(n - 1 >= 65535 ? (index instanceof Uint32Array ? index : Uint32Array.from(index)) : Uint16Array.from(index), 1);
}
/** BufferGeometry.computeVertexNormals() for an indexed geometry, bit for bit (the same float32 accumulation order and
 *  normalize), on raw arrays */
function vertexNormals(g) {
  const p = g.attributes.position.array, idx = g.index.array, nv = g.attributes.position.count, nr = new Float32Array(nv * 3);
  for (let i = 0, il = idx.length; i < il; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
    const bx = p[b], by = p[b + 1], bz = p[b + 2];
    const cbx = p[c] - bx, cby = p[c + 1] - by, cbz = p[c + 2] - bz, abx = p[a] - bx, aby = p[a + 1] - by, abz = p[a + 2] - bz;
    const x = cby * abz - cbz * aby, y = cbz * abx - cbx * abz, z = cbx * aby - cby * abx;
    // read all three, then write (a repeated vertex gets the face once, as three's does)
    const ax0 = nr[a] + x, ay0 = nr[a + 1] + y, az0 = nr[a + 2] + z, bx0 = nr[b] + x, by0 = nr[b + 1] + y, bz0 = nr[b + 2] + z;
    const cx0 = nr[c] + x, cy0 = nr[c + 1] + y, cz0 = nr[c + 2] + z;
    nr[a] = ax0; nr[a + 1] = ay0; nr[a + 2] = az0; nr[b] = bx0; nr[b + 1] = by0; nr[b + 2] = bz0; nr[c] = cx0; nr[c + 1] = cy0; nr[c + 2] = cz0;
  }
  for (let i = 0; i < nv * 3; i += 3) {
    const x = nr[i], y = nr[i + 1], z = nr[i + 2], k = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
    nr[i] = x * k; nr[i + 1] = y * k; nr[i + 2] = z * k;
  }
  g.setAttribute('normal', new THREE.BufferAttribute(nr, 3));
  return g;
}

/** Smooth-normal, position-only hull for inverted outlines: the parts merged, welded at 1 mm (exactly three's
 *  mergeVertices(…, 1e-3): same vertices, order and triangles, every source triangle kept), smooth normals */
export function outlineGeometry(parts) {
  let nv = 0, ni = 0;
  const idxd = parts.some((g) => g.index);
  for (const g of parts) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(nv * 3), idx = idxd ? new Uint32Array(ni) : null;
  let ov = 0, oi = 0;
  for (const g of parts) {
    const a = g.attributes.position, c = a.count;
    pos.set(positionsF32(a), ov * 3);
    if (idx) {
      if (g.index) { const s = g.index.array, n = g.index.count; for (let i = 0; i < n; i++) idx[oi + i] = s[i] + ov; oi += n; }
      else { for (let i = 0; i < c; i++) idx[oi + i] = ov + i; oi += c; }
    }
    ov += c;
  }
  const w = weldPositions(pos, idx, 1e-3), out = new Float32Array(w.n * 3);
  for (let s = 0; s < w.n; s++) { const v = w.src[s] * 3; out[s * 3] = pos[v]; out[s * 3 + 1] = pos[v + 1]; out[s * 3 + 2] = pos[v + 2]; }
  const m = new THREE.BufferGeometry();
  m.setAttribute('position', new THREE.BufferAttribute(out, 3));
  m.setIndex(indexAttr(w.index, w.n));
  vertexNormals(m);
  m.computeBoundingSphere();
  return m;
}

const weldCache = new WeakMap();
/** An indexed copy of a (non-indexed) GB geometry for drawing: vertices whose every attribute (position, normal,
 *  colour, glow, …) is bit-identical are shared, so flat facets keep their own vertices (crisp) while smooth spheres,
 *  cylinders and trees share theirs: the same triangles in the same order, the same shading, a fraction of the vertex
 *  work. Cached per source geometry (the source is left as it is: GB.build()'s .geo stays non-indexed) */
export function weldIndexed(geo) {
  if (!geo) return geo;
  const hit = weldCache.get(geo);
  if (hit) return hit;
  const names = Object.keys(geo.attributes), attrs = names.map((k) => geo.attributes[k]);
  const N = geo.index ? geo.index.count : geo.attributes.position.count, idx = geo.index ? geo.index.array : null;
  // every attribute as raw 32-bit words (float bits: an exact match, -0 ≠ 0 kept apart as the GPU would see them)
  const words = attrs.map((a) => {
    if (!a.isInterleavedBufferAttribute && a.array instanceof Float32Array && !a.normalized) return new Uint32Array(a.array.buffer, a.array.byteOffset, a.count * a.itemSize);
    const f = new Float32Array(a.count * a.itemSize), get = ['getX', 'getY', 'getZ', 'getW'];
    for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) f[i * a.itemSize + k] = a[get[k]](i);
    return new Uint32Array(f.buffer);
  });
  const sizes = attrs.map((a) => a.itemSize), W = sizes.reduce((x, y) => x + y, 0);
  const cap = pow2Above(N * 2), mask = cap - 1, slot = new Int32Array(cap).fill(-1), src = new Uint32Array(N), out = new Uint32Array(N);
  const key = new Uint32Array(W);
  let n = 0;
  for (let i = 0; i < N; i++) {
    const v = idx ? idx[i] : i;
    let h = 0x811c9dc5, o = 0;
    for (let j = 0; j < words.length; j++) {
      const w = words[j], s = sizes[j], b = v * s;
      for (let k = 0; k < s; k++) { const x = w[b + k]; key[o++] = x; h = Math.imul(h ^ x, 0x01000193); }
    }
    h = (h ^ (h >>> 16)) & mask;
    let s;
    for (;;) {
      s = slot[h];
      if (s === -1) break;
      const u = src[s];
      let eq = true;
      for (let j = 0, o2 = 0; eq && j < words.length; j++) {
        const w = words[j], sz = sizes[j], b = u * sz;
        for (let k = 0; k < sz; k++) if (w[b + k] !== key[o2++]) { eq = false; break; }
      }
      if (eq) break;
      h = (h + 1) & mask;
    }
    if (s === -1) { s = n++; slot[h] = s; src[s] = v; }
    out[i] = s;
  }
  const g = new THREE.BufferGeometry();
  attrs.forEach((a, j) => {
    const sz = a.itemSize, arr = new a.array.constructor(n * sz);
    if (!a.isInterleavedBufferAttribute) { const s0 = a.array; for (let s = 0; s < n; s++) { const b = src[s] * sz; for (let k = 0; k < sz; k++) arr[s * sz + k] = s0[b + k]; } }
    else { const get = ['getX', 'getY', 'getZ', 'getW']; for (let s = 0; s < n; s++) for (let k = 0; k < sz; k++) arr[s * sz + k] = a[get[k]](src[s]); }
    g.setAttribute(names[j], new THREE.BufferAttribute(arr, sz, a.normalized));
  });
  g.setIndex(indexAttr(out, n));
  for (const gr of geo.groups) g.addGroup(gr.start, gr.count, gr.materialIndex);
  if (geo.boundingSphere) g.boundingSphere = geo.boundingSphere.clone(); else g.computeBoundingSphere();
  if (geo.boundingBox) g.boundingBox = geo.boundingBox.clone();
  g.userData = { ...geo.userData, weldedFrom: N };
  weldCache.set(geo, g);
  return g;
}

/** Drop an outline hull's triangles whose centre lies in any ellipsoid [x, y, z, rx, ry, rz] (where a face folds, e.g.
 *  round painted eyes, the back-faced hull shows through as stray ink). Returns the hull. */
export function punchHull(g, holes) {
  const p = g.attributes.position, idx = g.index.array, keep = [];
  for (let t = 0; t < idx.length; t += 3) {
    let x = 0, y = 0, z = 0;
    for (let e = 0; e < 3; e++) { const i = idx[t + e]; x += p.getX(i) / 3; y += p.getY(i) / 3; z += p.getZ(i) / 3; }
    if (!holes.some(([hx, hy, hz, rx, ry, rz]) => ((x - hx) / rx) ** 2 + ((y - hy) / ry) ** 2 + ((z - hz) / rz) ** 2 < 1)) keep.push(idx[t], idx[t + 1], idx[t + 2]);
  }
  g.setIndex(keep);
  return g;
}

export function roundedBox(w, h, d, r) {
  // simple rounded box: box with spherical-ish corners via a scaled sphere blend (cheap)
  const box = new THREE.BoxGeometry(w, h, d, 4, 4, 4);
  // welded as three's mergeVertices(box without uv / normal) would (1e-4), without its string hash
  const bp = box.attributes.position.array, wd = weldPositions(bp, box.index.array, 1e-4), arr = new Float32Array(wd.n * 3);
  for (let s = 0; s < wd.n; s++) { const v = wd.src[s] * 3; arr[s * 3] = bp[v]; arr[s * 3 + 1] = bp[v + 1]; arr[s * 3 + 2] = bp[v + 2]; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  g.setIndex(indexAttr(wd.index, wd.n));
  for (const gr of box.groups) g.addGroup(gr.start, gr.count, gr.materialIndex);
  box.dispose();
  const pos = g.attributes.position;
  const hw = w / 2 - r, hh = h / 2 - r, hd = d / 2 - r;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.set(pos.getX(i), pos.getY(i), pos.getZ(i));
    const cx = Math.max(-hw, Math.min(hw, v.x)), cy = Math.max(-hh, Math.min(hh, v.y)), cz = Math.max(-hd, Math.min(hd, v.z));
    const dx = v.x - cx, dy = v.y - cy, dz = v.z - cz;
    const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    pos.setXYZ(i, cx + (dx / l) * r, cy + (dy / l) * r, cz + (dz / l) * r);
  }
  return vertexNormals(g);
}

/** A sword blade along +Y as ONE closed, flat-shaded surface: a hexagonal section (flat faces, bevelled edges) from
 *  y0 that narrows into its point at y0 + len, so there is no separate tip part to misalign. o: { y0, tipLen (the
 *  narrowing part), taper (width where the point starts / base width), bevel (bevel share of the half-width),
 *  tipSeg (rings along the point), tipThin (how much thinner it gets at the point) } */
export function bladeGeometry(len, w, t, o = {}) {
  const { y0 = 0, tipLen = w * 1.6, taper = 0.92, bevel = 0.45, tipSeg = 3, tipThin = 0.5 } = o;
  const ring = (y, hw, ht) => { const i = hw * (1 - bevel); return [[-hw, 0], [-i, ht], [i, ht], [hw, 0], [i, -ht], [-i, -ht]].map(([x, z]) => [x, y, z]); };
  const rings = [ring(y0, w / 2, t / 2)];
  for (let k = 0; k < tipSeg; k++) {
    const s = k / tipSeg;
    rings.push(ring(y0 + len - tipLen * (1 - s), (w / 2) * taper * (1 - s ** 1.5), (t / 2) * (1 - tipThin * s)));
  }
  const tip = [0, y0 + len, 0], base = [0, y0, 0], p = [], tri = (a, b, c) => p.push(...a, ...b, ...c);
  for (let r = 0; r + 1 < rings.length; r++) {
    const a = rings[r], b = rings[r + 1];
    for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; tri(a[i], a[j], b[j]); tri(a[i], b[j], b[i]); }
  }
  const last = rings[rings.length - 1];
  for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; tri(last[i], last[j], tip); tri(base, rings[0][j], rings[0][i]); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();   // non-indexed: one normal per face (crisp facets)
  return g;
}

/** A rigid mesh part with its outline child. */
export function meshWithOutline(built, mat, olMat, o = {}) {
  const grp = new THREE.Group();
  const mesh = new THREE.Mesh(built.geo, mat);
  mesh.castShadow = o.cast !== false;
  mesh.receiveShadow = !!o.receive;
  grp.add(mesh);
  if (built.ol && olMat) {
    const ol = new THREE.Mesh(built.ol, olMat);
    ol.castShadow = false;
    ol.raycast = () => {};
    grp.add(ol);
  }
  grp.userData.mesh = mesh;
  return grp;
}
