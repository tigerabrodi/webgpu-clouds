import type * as THREE from 'three/webgpu'

/**
 * Generates a 3D SDF cloud field via compute shader.
 *
 * One dispatch at startup. Each thread computes one voxel of the
 * cloud shape field (128x128x32 RGBA).
 *
 * Cloud shapes are clusters of overlapping spheres placed in
 * voronoi cells. Some cells randomly empty. Each cluster is
 * a main sphere + 32 medium + 32 small spheres unioned with min().
 *
 * The SDF value at each voxel tells the ray marcher how far
 * to the nearest cloud surface (sphere tracing for free).
 */
export class SdfGenerator {
  static readonly WIDTH = 128
  static readonly HEIGHT = 128
  static readonly DEPTH = 32

  private _renderer: THREE.WebGPURenderer

  constructor(renderer: THREE.WebGPURenderer) {
    this._renderer = renderer
  }

  generate(): void {
    // TODO: Create 3D storage texture
    // TODO: Build compute shader with wgslFn for SDF math
    // TODO: Dispatch (WIDTH/8, HEIGHT/8, DEPTH/4) workgroups
    // TODO: Store resulting texture for sampling in march pass
    void this._renderer
  }
}
