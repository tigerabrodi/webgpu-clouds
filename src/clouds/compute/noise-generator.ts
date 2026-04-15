import * as THREE from 'three/webgpu'
import {
  Fn,
  float,
  globalId,
  mix,
  mx_fractal_noise_float,
  mx_worley_noise_float,
  textureStore,
  uvec3,
  vec3,
  vec4,
} from 'three/tsl'

/**
 * Generates a 3D Perlin-Worley noise texture via compute shader.
 *
 * One dispatch at startup. Each thread computes one voxel.
 * Writes to a 3D storage texture (32x32x64 RGBA).
 *
 * The noise is Perlin remapped by Worley FBM:
 *   perlinWorley = remap(perlinFBM, 0, 1, worleyFBM, 1)
 *
 * This gives the cauliflower look: Perlin provides smooth base,
 * Worley cells carve in the billowy detail.
 */
export class NoiseGenerator {
  static readonly WIDTH = 32
  static readonly HEIGHT = 32
  static readonly DEPTH = 64
  private static readonly WORKGROUP_SIZE = [8, 8, 4]

  private readonly _renderer: THREE.WebGPURenderer
  private _computeNode: THREE.ComputeNode | null = null
  private _texture: THREE.Storage3DTexture | null = null

  constructor(renderer: THREE.WebGPURenderer) {
    this._renderer = renderer
  }

  get texture(): THREE.Storage3DTexture {
    if (!this._texture) {
      throw new Error('Noise texture accessed before generation')
    }

    return this._texture
  }

  async generate(): Promise<void> {
    if (!this._texture) {
      this._texture = new THREE.Storage3DTexture(
        NoiseGenerator.WIDTH,
        NoiseGenerator.HEIGHT,
        NoiseGenerator.DEPTH
      )
      this._texture.name = 'CloudNoise3D'
      this._texture.type = THREE.FloatType
    }

    if (!this._computeNode) {
      this._computeNode = this.createComputeNode()
    }

    await this._renderer.computeAsync(this._computeNode)
  }

  private createComputeNode(): THREE.ComputeNode {
    const width = float(NoiseGenerator.WIDTH - 1)
    const height = float(NoiseGenerator.HEIGHT - 1)
    const depth = float(NoiseGenerator.DEPTH - 1)

    const fillTexture = Fn(() => {
      const coords = uvec3(globalId).toVar()
      const position = vec3(
        float(coords.x).div(width),
        float(coords.y).div(height),
        float(coords.z).div(depth)
      ).toVar()

      const base = mx_fractal_noise_float(position.mul(7.5), 5, 2.0, 0.5, 1.0)
        .mul(0.5)
        .add(0.5)
        .toVar()
      const detail = mx_worley_noise_float(position.mul(14.0), 0.9)
        .mul(0.5)
        .add(0.5)
        .toVar()
      const combined = mix(base, detail.oneMinus(), 0.35)

      textureStore(
        this.texture,
        coords,
        vec4(combined, detail, base, 1.0)
      ).toWriteOnly()
    })

    return fillTexture()
      .computeKernel(NoiseGenerator.WORKGROUP_SIZE)
      .setCount([
        NoiseGenerator.WIDTH / NoiseGenerator.WORKGROUP_SIZE[0],
        NoiseGenerator.HEIGHT / NoiseGenerator.WORKGROUP_SIZE[1],
        NoiseGenerator.DEPTH / NoiseGenerator.WORKGROUP_SIZE[2],
      ])
  }
}
