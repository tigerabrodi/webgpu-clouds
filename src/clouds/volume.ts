import { createSkyNode } from '@/clouds/composite'
import {
  CLOUD_BOTTOM_FADE_END,
  CLOUD_BOTTOM_FADE_START,
  CLOUD_BOUNDS_FADE_END,
  CLOUD_BOUNDS_FADE_START,
  CLOUD_COVERAGE_MAX,
  CLOUD_COVERAGE_MIN,
  CLOUD_DENSITY_SCALE_MAX,
  CLOUD_DENSITY_SCALE_MIN,
  CLOUD_EDGE_FADE_END,
  CLOUD_EDGE_FADE_START,
  CLOUD_EROSION_MAX,
  CLOUD_EROSION_MIN,
  CLOUD_SOFTNESS,
  CLOUD_TOP_FADE_END,
  CLOUD_TOP_FADE_START,
} from '@/clouds/shaders/density'
import type { CloudUniforms } from '@/clouds/uniforms'
import { RaymarchingBox } from 'three/addons/tsl/utils/Raymarching.js'
import {
  Fn,
  dot,
  exp,
  float,
  length,
  max,
  mix,
  pow,
  smoothstep,
  texture3D,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import * as THREE from 'three/webgpu'

export class CloudVolume {
  readonly scene: THREE.Scene
  readonly camera: THREE.PerspectiveCamera
  private readonly uniforms: CloudUniforms
  private readonly cloudMesh: THREE.Mesh

  constructor(
    uniforms: CloudUniforms,
    noiseTexture: THREE.Texture,
    width: number,
    height: number
  ) {
    this.uniforms = uniforms
    this.scene = new THREE.Scene()
    this.scene.backgroundNode = createSkyNode(uniforms)

    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 80)
    this.camera.position.set(0, 0.2, 4.55)
    this.camera.lookAt(0, 0.1, 0)

    const sampleDensity = Fn<
      {
        localPosition: ReturnType<typeof vec3>
      },
      ReturnType<typeof float>
    >(({ localPosition }) => {
      const sampleUv = localPosition.add(0.5).toVar()
      const densityNode = float(this.uniforms.cloudDensity)

      const boundsMask = float(1.0)
        .sub(
          smoothstep(
            CLOUD_BOUNDS_FADE_START,
            CLOUD_BOUNDS_FADE_END,
            localPosition.x.abs()
          )
        )
        .mul(
          float(1.0).sub(
            smoothstep(
              CLOUD_BOUNDS_FADE_START,
              CLOUD_BOUNDS_FADE_END,
              localPosition.y.abs()
            )
          )
        )
        .mul(
          float(1.0).sub(
            smoothstep(
              CLOUD_BOUNDS_FADE_START,
              CLOUD_BOUNDS_FADE_END,
              localPosition.z.abs()
            )
          )
        )
        .toVar()

      const baseSample = texture3D(noiseTexture)
        .sample(
          sampleUv.mul(vec3(0.82, 0.56, 0.62)).add(vec3(0.08, 0.16, 0.22))
        )
        .toVar()
      const detailSample = texture3D(noiseTexture)
        .sample(
          vec3(sampleUv.y, sampleUv.z, sampleUv.x)
            .mul(vec3(0.94, 0.72, 0.9))
            .add(vec3(0.29, 0.11, 0.17))
        )
        .toVar()

      const radialDistance = length(
        vec2(localPosition.x.mul(0.8), localPosition.z)
      )
      const edgeFade = float(1.0)
        .sub(
          smoothstep(CLOUD_EDGE_FADE_START, CLOUD_EDGE_FADE_END, radialDistance)
        )
        .toVar()
      const depthFade = float(1.0)
        .sub(smoothstep(0.12, 0.42, localPosition.z.abs()))
        .toVar()
      const bottomFade = smoothstep(
        CLOUD_BOTTOM_FADE_START,
        CLOUD_BOTTOM_FADE_END,
        localPosition.y
      )
      const topFade = float(1.0)
        .sub(
          smoothstep(CLOUD_TOP_FADE_START, CLOUD_TOP_FADE_END, localPosition.y)
        )
        .toVar()

      const lobeA = float(1.0)
        .sub(
          smoothstep(
            0.48,
            1.0,
            length(
              localPosition
                .sub(vec3(-0.36, -0.04, 0.0))
                .mul(vec3(1.9, 2.7, 2.2))
            )
          )
        )
        .toVar()
      const lobeB = float(1.0)
        .sub(
          smoothstep(
            0.48,
            1.0,
            length(
              localPosition
                .sub(vec3(-0.08, 0.08, -0.02))
                .mul(vec3(1.8, 2.6, 2.1))
            )
          )
        )
        .toVar()
      const lobeC = float(1.0)
        .sub(
          smoothstep(
            0.48,
            1.0,
            length(
              localPosition.sub(vec3(0.24, 0.04, 0.0)).mul(vec3(1.85, 2.6, 2.1))
            )
          )
        )
        .toVar()
      const bridge = float(1.0)
        .sub(
          smoothstep(
            0.52,
            1.0,
            length(
              localPosition
                .sub(vec3(0.02, -0.14, 0.04))
                .mul(vec3(1.2, 3.4, 1.9))
            )
          )
        )
        .toVar()

      const lobeMask = max(lobeA, max(lobeB, max(lobeC, bridge))).toVar()

      const cloudShape = baseSample.r
        .mul(0.82)
        .add(baseSample.g.mul(0.18))
        .mul(edgeFade)
        .mul(depthFade)
        .mul(bottomFade)
        .mul(topFade)
        .mul(lobeMask)
        .mul(boundsMask)
        .toVar()

      const coverage = mix(CLOUD_COVERAGE_MIN, CLOUD_COVERAGE_MAX, densityNode)
      const body = smoothstep(
        coverage.sub(0.08),
        coverage.add(CLOUD_SOFTNESS),
        cloudShape
      )
      const erosion = smoothstep(0.26, 0.88, detailSample.g).mul(
        mix(CLOUD_EROSION_MIN, CLOUD_EROSION_MAX, densityNode)
      )

      return max(
        body
          .sub(erosion)
          .mul(
            mix(CLOUD_DENSITY_SCALE_MIN, CLOUD_DENSITY_SCALE_MAX, densityNode)
          ),
        0.0
      )
        .mul(boundsMask)
        .mul(lobeMask)
        .toVar()
    })

    const material = new THREE.MeshBasicNodeMaterial({
      side: THREE.BackSide,
      transparent: true,
    })
    material.depthWrite = false
    material.depthTest = false
    material.outputNode = Fn(() => {
      const scattering = vec3(0.0).toVar()
      const transmittance = vec3(1.0).toVar()
      const viewDirection = vec3(0.0, 0.0, -1.0)
      const extinctionColor = vec3(0.8, 0.8, 1.0)
      const sunDirection = vec3(this.uniforms.lightDirection)
        .normalize()
        .toVar()
      const mu = dot(viewDirection, sunDirection).toVar()
      const g = float(0.3).toVar()
      const gg = g.mul(g).toVar()
      const forwardPhase = float(1.0)
        .sub(gg)
        .div(
          pow(float(1.0).add(gg).sub(float(2.0).mul(g).mul(mu)), 1.5).mul(
            4.0 * Math.PI
          )
        )
        .toVar()
      const backwardPhase = float(1.0)
        .sub(gg)
        .div(
          pow(float(1.0).add(gg).add(float(2.0).mul(g).mul(mu)), 1.5).mul(
            4.0 * Math.PI
          )
        )
        .toVar()
      const phase = mix(backwardPhase, forwardPhase, 0.7).toVar()

      RaymarchingBox(84, ({ positionRay }) => {
        const localPosition = vec3(positionRay).toVar()
        const density = sampleDensity({ localPosition }).toVar()
        const stepLength = float(0.065)
        const lightDensity = sampleDensity({
          localPosition: localPosition.add(sunDirection.mul(0.08)),
        })
          .mul(0.35)
          .add(
            sampleDensity({
              localPosition: localPosition.add(sunDirection.mul(0.16)),
            }).mul(0.28)
          )
          .add(
            sampleDensity({
              localPosition: localPosition.add(sunDirection.mul(0.24)),
            }).mul(0.22)
          )
          .add(
            sampleDensity({
              localPosition: localPosition.add(sunDirection.mul(0.34)),
            }).mul(0.15)
          )
          .toVar()

        const beers0 = extinctionColor.mul(exp(lightDensity.negate().mul(1.0)))
        const beers2 = extinctionColor.mul(
          exp(lightDensity.negate().mul(0.04)).mul(0.08)
        )
        const beers1 = extinctionColor.mul(
          exp(lightDensity.negate().mul(0.2)).mul(0.2)
        )
        const powder = vec3(1.0)
          .sub(
            vec3(
              exp(lightDensity.mul(extinctionColor.x).mul(-2.0)),
              exp(lightDensity.mul(extinctionColor.y).mul(-2.0)),
              exp(lightDensity.mul(extinctionColor.z).mul(-2.0))
            )
          )
          .toVar()

        const lightEnergy = beers0
          .add(beers1)
          .add(beers2)
          .mul(mix(powder.mul(2.0), vec3(1.0), mu.add(1.0).mul(0.5).saturate()))
          .toVar()

        const heightAmbient = mix(
          vec3(0.12, 0.13, 0.16),
          vec3(0.3, 0.32, 0.36),
          smoothstep(-0.3, 0.34, localPosition.y)
        ).toVar()
        const luminance = heightAmbient
          .add(lightEnergy.mul(vec3(1.45, 1.42, 1.36)))
          .mul(phase.mul(22.0))
          .toVar()

        const extinction = density.mul(1.5).toVar()
        const stepTransmittanceExp = vec3(
          exp(extinctionColor.x.mul(extinction).mul(stepLength).negate()),
          exp(extinctionColor.y.mul(extinction).mul(stepLength).negate()),
          exp(extinctionColor.z.mul(extinction).mul(stepLength).negate())
        ).toVar()
        const stepScatter = luminance
          .mul(vec3(1.0).sub(stepTransmittanceExp))
          .mul(extinction)
          .mul(stepLength)
          .toVar()

        scattering.addAssign(transmittance.mul(stepScatter))
        transmittance.mulAssign(stepTransmittanceExp)
      })

      const alpha = float(1.0)
        .sub(transmittance.x.add(transmittance.y).add(transmittance.z).div(3.0))
        .saturate()
      const compositeColor = scattering.div(max(alpha, 0.0001)).toVar()

      return vec4(compositeColor, alpha)
    })()

    this.cloudMesh = new THREE.Mesh(
      new THREE.BoxGeometry(10.4, 3.8, 5.6),
      material
    )
    this.cloudMesh.position.set(0, -0.02, 0.18)
    this.cloudMesh.rotation.y = 0.06
    this.scene.add(this.cloudMesh)

    this.syncFromUniforms(0)
  }

  syncFromUniforms(time: number): void {
    const densityScale = THREE.MathUtils.lerp(
      0.96,
      1.16,
      this.uniforms.cloudDensity.value
    )

    this.cloudMesh.scale.set(
      densityScale,
      0.98 + densityScale * 0.1,
      0.96 + densityScale * 0.14
    )
    this.cloudMesh.position.x = Math.sin(time * 0.035) * 0.12
    this.cloudMesh.position.y = -0.02 + Math.sin(time * 0.02) * 0.04
    this.cloudMesh.rotation.y = 0.06 + Math.sin(time * 0.018) * 0.04
  }

  updateViewport(width: number, height: number): void {
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
  }
}
