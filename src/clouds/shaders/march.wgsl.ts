/**
 * WGSL ray march + lighting for per-frame cloud rendering.
 *
 * Ported from the reference fragment-shader.glsl.
 * Key functions:
 *   henyeyGreenstein: single-lobe phase function
 *   dualHenyeyGreenstein: forward + backward lobe mix (70/30)
 *   multipleOctaveScattering: multi-scatter approximation (Sony/Fewes technique)
 *   calculateLightEnergy: secondary march toward light, Beer-Powder
 *   cloudMarch: main ray march loop with SDF sphere tracing + fine steps
 *   intersectAABB: ray-box intersection for early rejection
 *
 * Constants:
 *   CLOUD_LIGHT_STEPS = 12 (secondary light march)
 *   CLOUD_STEPS_MIN = 16 (coarse steps for SDF tracing)
 *   CLOUD_STEPS_MAX = 128 (max fine steps)
 *   GOLDEN_RATIO = 1.61803398875 (temporal blue noise offset)
 *   EXTINCTION_MULT = vec3(0.8, 0.8, 1.0) (blue absorbs less)
 */

// TODO: Port AABB intersection from common.glsl
// TODO: Port phase functions (HG, dual HG)
// TODO: Port multipleOctaveScattering from fragment-shader.glsl
// TODO: Port calculateLightEnergy with Beer-Powder
// TODO: Port cloudMarch with two-phase stepping
// TODO: Port sky rendering (gradient + sun glow)

export const marchWGSL = /* wgsl */ `
  // Placeholder: implement march functions
  fn placeholder_march() -> vec4f {
    return vec4f(0.0);
  }
`
