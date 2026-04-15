import {
  CLOUD_MAIN_CUT_HEIGHT,
  CLOUD_MAIN_RADIUS,
  CLOUD_REAR_CUT_HEIGHT,
  CLOUD_REAR_OFFSET_X,
  CLOUD_REAR_OFFSET_Y,
  CLOUD_REAR_OFFSET_Z,
  CLOUD_REAR_RADIUS,
  CLOUD_SIDE_CUT_HEIGHT,
  CLOUD_SIDE_OFFSET_X,
  CLOUD_SIDE_OFFSET_Y,
  CLOUD_SIDE_OFFSET_Z,
  CLOUD_SIDE_RADIUS,
  CLOUD_WORLD_HALF_SIZE,
} from '@/clouds/shaders/cloud-shape'
import {
  Fn,
  If,
  float,
  globalId,
  length,
  max,
  min,
  sqrt,
  textureStore,
  uvec3,
  vec2,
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

    const sdCutSphere = Fn<
      {
        cutHeight: ReturnType<typeof float>
        position: ReturnType<typeof vec3>
        radius: ReturnType<typeof float>
      },
      ReturnType<typeof float>
    >(({ cutHeight, position, radius }) => {
      const w = sqrt(radius.mul(radius).sub(cutHeight.mul(cutHeight))).toVar()
      const qx = length(vec2(position.x, position.z)).toVar()
      const qy = float(position.y).toVar()
      const s = max(
        cutHeight
          .sub(radius)
          .mul(qx)
          .mul(qx)
          .add(w.mul(w).mul(cutHeight.add(radius).sub(float(2.0).mul(qy)))),
        cutHeight.mul(qx).sub(w.mul(qy))
      ).toVar()
      const sdf = length(vec2(qx.sub(w), qy.sub(cutHeight))).toVar()

      If(s.lessThan(0.0), () => {
        sdf.assign(length(vec2(qx, qy)).sub(radius))
      }).ElseIf(qx.lessThan(w), () => {
        sdf.assign(cutHeight.sub(qy))
      })

      return sdf
    })

    const sampleCloudShape = Fn<
      {
        position: ReturnType<typeof vec3>
      },
      ReturnType<typeof float>
    >(({ position }) => {
      const center = sdCutSphere({
        cutHeight: float(CLOUD_MAIN_CUT_HEIGHT),
        position,
        radius: float(CLOUD_MAIN_RADIUS),
      }).toVar()
      const right = sdCutSphere({
        cutHeight: float(CLOUD_SIDE_CUT_HEIGHT),
        position: position.sub(
          vec3(CLOUD_SIDE_OFFSET_X, CLOUD_SIDE_OFFSET_Y, CLOUD_SIDE_OFFSET_Z)
        ),
        radius: float(CLOUD_SIDE_RADIUS),
      }).toVar()
      const left = sdCutSphere({
        cutHeight: float(CLOUD_REAR_CUT_HEIGHT),
        position: position.sub(
          vec3(CLOUD_REAR_OFFSET_X, CLOUD_REAR_OFFSET_Y, CLOUD_REAR_OFFSET_Z)
        ),
        radius: float(CLOUD_REAR_RADIUS),
      }).toVar()

      return min(center, min(right, left))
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
