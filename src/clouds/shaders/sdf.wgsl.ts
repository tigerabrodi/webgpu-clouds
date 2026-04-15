/**
 * WGSL SDF functions for cloud shape generation.
 *
 * Ported from the reference GLSL implementation.
 * Key functions:
 *   sdfSphere: basic sphere SDF
 *   sdCutSphere: sphere with flat bottom (cumulus shape)
 *   sdfBox: box SDF for bounding
 *   generateCloudCluster: places overlapping sphere clusters in voronoi cells
 *   getCloudMap: evaluates the full cloud SDF field at a position
 */

// TODO: Port SDF primitives from common.glsl
// TODO: Port cloud cluster generation from sdf-generator-shader.glsl
// TODO: Port getCloudMap with voronoi cell distribution

export const sdfWGSL = /* wgsl */ `
  fn sdf_sphere(p: vec3f, r: f32) -> f32 {
    return length(p) - r;
  }

  fn sdf_box(p: vec3f, b: vec3f) -> f32 {
    let q = abs(p) - b;
    return length(max(q, vec3f(0.0))) + min(max(q.x, max(q.y, q.z)), 0.0);
  }

  fn sd_cut_sphere(p: vec3f, r: f32, h: f32) -> f32 {
    let w = sqrt(r * r - h * h);
    let q = vec2f(length(p.xz), p.y);
    let s = max((h - r) * q.x * q.x + w * w * (h + r - 2.0 * q.y), h * q.x - w * q.y);
    if (s < 0.0) { return length(q) - r; }
    if (q.x < w) { return h - q.y; }
    return length(q - vec2f(w, h));
  }
`
