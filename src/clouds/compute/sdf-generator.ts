import {
  CLOUD_LOBES,
  CLOUD_SHAPE_BLEND_RADIUS,
  CLOUD_WORLD_HALF_SIZE,
} from '@/clouds/shaders/cloud-shape'
import {
  Fn,
  abs,
  float,
  globalId,
  length,
  max,
  min,
  pow,
  textureStore,
  uvec3,
  vec3,
  vec4,
} from 'three/tsl'
import * as THREE from 'three/webgpu'

export class SdfGenerator {
  static readonly WIDTH = 128
  static readonly HEIGHT = 128
  static readonly DEPTH = 32
  private static readonly WORKGROUP_SIZE = [8, 8, 4]

  private readonly _renderer: THREE.WebGPURenderer
  private _computeNode: THREE.ComputeNode | null = null
  private _texture: THREE.Storage3DTexture | null = null

  constructor(renderer: THREE.WebGPURenderer) {
    this._renderer = renderer
  }

  get texture(): THREE.Storage3DTexture {
    if (!this._texture) {
      throw new Error('SDF texture accessed before generation')
    }

    return this._texture
  }

  async generate(): Promise<void> {
    if (!this._texture) {
      this._texture = new THREE.Storage3DTexture(
        SdfGenerator.WIDTH,
        SdfGenerator.HEIGHT,
        SdfGenerator.DEPTH
      )
      this._texture.name = 'CloudShapeSdf3D'
      this._texture.type = THREE.FloatType
    }

    if (!this._computeNode) {
      this._computeNode = this.createComputeNode()
    }

    await this._renderer.computeAsync(this._computeNode)
  }

  private createComputeNode(): THREE.ComputeNode {
    const width = float(SdfGenerator.WIDTH - 1)
    const height = float(SdfGenerator.HEIGHT - 1)
    const depth = float(SdfGenerator.DEPTH - 1)
    const [firstLobe, ...remainingLobes] = CLOUD_LOBES

    const smoothMinNode = Fn<
      {
        a: ReturnType<typeof float>
        b: ReturnType<typeof float>
        k: ReturnType<typeof float>
      },
      ReturnType<typeof float>
    >(({ a, b, k }) => {
      const h = max(k.sub(abs(a.sub(b))), 0.0)
        .div(k)
        .toVar()
      return min(a, b).sub(
        pow(h, 3)
          .mul(k)
          .mul(1 / 6)
      )
    })

    const sampleCloudShape = Fn<
      {
        position: ReturnType<typeof vec3>
      },
      ReturnType<typeof float>
    >(({ position }) => {
      const sdfValue = length(
        position.sub(
          vec3(firstLobe.offset[0], firstLobe.offset[1], firstLobe.offset[2])
        )
      )
        .sub(firstLobe.radius)
        .toVar()

      for (const lobe of remainingLobes) {
        const lobeSdf = length(
          position.sub(vec3(lobe.offset[0], lobe.offset[1], lobe.offset[2]))
        )
          .sub(lobe.radius)
          .toVar()

        sdfValue.assign(
          smoothMinNode({
            a: sdfValue,
            b: lobeSdf,
            k: float(CLOUD_SHAPE_BLEND_RADIUS),
          })
        )
      }

      return sdfValue
    })

    const fillTexture = Fn(() => {
      const coords = uvec3(globalId).toVar()
      const position = vec3(
        float(coords.x).div(width).mul(2.0).sub(1.0),
        float(coords.y).div(height).mul(2.0).sub(1.0),
        float(coords.z).div(depth).mul(2.0).sub(1.0)
      )
        .mul(CLOUD_WORLD_HALF_SIZE)
        .toVar()
      const sdfValue = sampleCloudShape({ position }).toVar()

      textureStore(
        this.texture,
        coords,
        vec4(sdfValue, 0.0, 0.0, 1.0)
      ).toWriteOnly()
    })

    return fillTexture()
      .computeKernel(SdfGenerator.WORKGROUP_SIZE)
      .setCount([
        SdfGenerator.WIDTH / SdfGenerator.WORKGROUP_SIZE[0],
        SdfGenerator.HEIGHT / SdfGenerator.WORKGROUP_SIZE[1],
        SdfGenerator.DEPTH / SdfGenerator.WORKGROUP_SIZE[2],
      ])
  }
}
