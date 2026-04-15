import * as THREE from 'three/webgpu'
import type { CloudUniforms } from '@/clouds/uniforms'
import {
  Fn,
  dot,
  float,
  fract,
  length,
  max,
  mix,
  mx_fractal_noise_float,
  mx_noise_float,
  pow,
  screenUV,
  smoothstep,
  texture3D,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'

/**
 * Composite pass: fullscreen quad fragment shader.
 *
 * Reads the cloud march output texture and renders it over a sky gradient.
 * Applies ACES tonemapping, vignette, gamma correction.
 *
 * Sky is a simple gradient from pale blue at horizon to deep blue at zenith,
 * with a sun glow based on the dot product of view direction and light direction.
 *
 * Cloud color = sky * transmittance + scattering * exposure.
 */
export class Composite {
  readonly scene: THREE.Scene
  readonly camera: THREE.OrthographicCamera
  private readonly _uniforms: CloudUniforms
  private readonly _noiseTexture: THREE.Texture | null

  constructor(
    uniforms: CloudUniforms,
    noiseTexture: THREE.Texture | null = null
  ) {
    this._uniforms = uniforms
    this._noiseTexture = noiseTexture
    this.scene = new THREE.Scene()
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    this.camera.position.z = 1

    const material = new THREE.MeshBasicNodeMaterial()
    material.colorNode = this.createColorNode()

    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material)
    quad.frustumCulled = false
    this.scene.add(quad)
  }

  private createColorNode() {
    return Fn(() => {
      const uv = vec2(screenUV.x, float(1.0).sub(screenUV.y)).toVar()
      const timeNode = float(this._uniforms.time)
      const densityNode = float(this._uniforms.cloudDensity)
      const lightDirection = vec3(this._uniforms.lightDirection)
        .normalize()
        .toVar()
      const centeredUv = uv.sub(0.5).toVar()
      const viewDirection = vec3(
        centeredUv.x.mul(1.7),
        centeredUv.y.mul(1.15),
        1.0
      )
        .normalize()
        .toVar()

      const skyMix = smoothstep(0.0, 0.86, uv.y)
      const color = mix(
        vec3(0.99, 0.82, 0.58),
        vec3(0.1, 0.24, 0.56),
        skyMix
      ).toVar()

      const horizonGlow = smoothstep(0.02, 0.28, uv.y)
      color.assign(mix(vec3(0.97, 0.76, 0.55), color, horizonGlow))

      const sunAmount = max(dot(viewDirection, lightDirection), 0.0).toVar()
      const sunCore = pow(sunAmount, 540.0).mul(4.5)
      const sunHalo = pow(sunAmount, 56.0).mul(1.35)
      const sunColor = vec3(1.0, 0.79, 0.55)
      color.addAssign(sunColor.mul(sunCore.add(sunHalo)))

      const cloudUv = uv
        .mul(vec2(2.9, 1.55))
        .add(vec2(timeNode.mul(0.01), timeNode.mul(0.004)))
        .toVar()

      const baseShape = float(0.0).toVar()
      const detailShape = float(0.0).toVar()
      const wisps = float(0.0).toVar()

      if (this._noiseTexture) {
        const baseSample = texture3D(this._noiseTexture)
          .sample(
            fract(
              vec3(
                cloudUv.x.mul(0.22),
                cloudUv.y.mul(0.22),
                timeNode.mul(0.015)
              )
            )
          )
          .toVar()
        const detailSample = texture3D(this._noiseTexture)
          .sample(
            fract(
              vec3(
                cloudUv.x.mul(0.4).add(timeNode.mul(0.004)),
                cloudUv.y.mul(0.34),
                timeNode.mul(0.022).add(0.37)
              )
            )
          )
          .toVar()

        baseShape.assign(baseSample.r)
        detailShape.assign(detailSample.g)
        wisps.assign(detailSample.b)
      } else {
        baseShape.assign(
          mx_fractal_noise_float(
            vec3(cloudUv.x, cloudUv.y, timeNode.mul(0.02)),
            5,
            2.0,
            0.5,
            1.0
          )
            .mul(0.5)
            .add(0.5)
        )
        detailShape.assign(
          mx_fractal_noise_float(
            vec3(cloudUv.x.mul(2.15), cloudUv.y.mul(2.15), timeNode.mul(0.035)),
            4,
            2.4,
            0.55,
            1.0
          )
            .mul(0.5)
            .add(0.5)
        )
        wisps.assign(
          mx_noise_float(
            vec3(cloudUv.x.mul(5.8), cloudUv.y.mul(5.8), timeNode.mul(0.05))
          )
            .mul(0.5)
            .add(0.5)
        )
      }

      const cloudNoise = baseShape
        .mul(0.65)
        .add(detailShape.mul(0.25))
        .add(wisps.mul(0.1))
        .toVar()

      const coverage = mix(0.68, 0.28, densityNode)
      const cloudBody = smoothstep(coverage, coverage.add(0.13), cloudNoise)
      const cloudBand = smoothstep(0.08, 0.34, uv.y).mul(
        float(1.0).sub(smoothstep(0.63, 0.9, uv.y))
      )
      const cloudMask = cloudBody
        .mul(cloudBand)
        .mul(densityNode.mul(0.95).add(0.1))
        .toVar()

      const cloudLight = pow(sunAmount, 8.0)
      const cloudColor = mix(
        vec3(0.62, 0.68, 0.78),
        vec3(1.0, 0.95, 0.88),
        cloudLight
      )
      color.assign(
        mix(color, color.mul(0.78).add(cloudColor.mul(0.94)), cloudMask)
      )

      const vignette = mix(
        1.0,
        0.72,
        smoothstep(0.24, 0.84, length(centeredUv))
      )
      color.mulAssign(vignette)

      return vec4(color, 1.0)
    })()
  }
}
