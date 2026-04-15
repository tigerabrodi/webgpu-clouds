import type { CloudUniforms } from '@/clouds/uniforms'
import {
  Fn,
  dot,
  float,
  length,
  max,
  mix,
  pow,
  screenUV,
  smoothstep,
  texture,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import * as THREE from 'three/webgpu'

export function createSkyColorNode(uniforms: CloudUniforms) {
  return Fn(() => {
    const uv = vec2(screenUV.x, float(1.0).sub(screenUV.y)).toVar()
    const lightDirection = vec3(uniforms.lightDirection).normalize().toVar()
    const centeredUv = uv.sub(0.5).toVar()
    const viewDirection = vec3(
      centeredUv.x.mul(1.65),
      centeredUv.y.mul(1.08),
      1.0
    )
      .normalize()
      .toVar()

    const skyMix = uv.y.saturate().toVar()
    const color = mix(
      vec3(0.94, 0.86, 0.72),
      vec3(0.14, 0.42, 0.84),
      skyMix
    ).toVar()

    const horizonLift = pow(float(1.0).sub(uv.y), 2.1).toVar()
    color.addAssign(vec3(0.16, 0.11, 0.04).mul(horizonLift))

    const sunAmount = max(dot(viewDirection, lightDirection), 0.0).toVar()
    const sunCore = pow(sunAmount, 1400.0).mul(5.5)
    const sunHalo = pow(sunAmount, 22.0).mul(2.4)
    const sunColor = vec3(1.0, 0.92, 0.78)
    color.addAssign(sunColor.mul(sunCore.add(sunHalo)))

    const haze = pow(float(1.0).sub(uv.y), 0.8).toVar()
    color.assign(mix(color, vec3(0.98, 0.97, 0.94), haze.mul(0.35)))

    const vignette = mix(1.0, 0.86, smoothstep(0.22, 0.92, length(centeredUv)))
    color.mulAssign(vignette)

    return color
  })()
}

export function createSkyNode(uniforms: CloudUniforms) {
  return Fn(() => vec4(createSkyColorNode(uniforms), 1.0))()
}

export class CloudComposite {
  readonly scene: THREE.Scene
  readonly camera: THREE.OrthographicCamera

  constructor(uniforms: CloudUniforms, cloudTexture: THREE.Texture) {
    this.scene = new THREE.Scene()
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)

    const material = new THREE.MeshBasicNodeMaterial()
    material.depthTest = false
    material.depthWrite = false
    material.outputNode = Fn(() => {
      const sky = createSkyColorNode(uniforms).toVar()
      const cloudSample = texture(cloudTexture).sample(screenUV.flipY()).toVar()
      const transmittance = vec3(cloudSample.a).toVar()
      const color = sky
        .mul(transmittance)
        .add(cloudSample.rgb.mul(1.18))
        .toVar()

      return vec4(color, 1.0)
    })()

    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material)
    this.scene.add(quad)
  }
}
