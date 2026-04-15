import {
  CLOUD_BOTTOM_FADE_END,
  CLOUD_BOTTOM_FADE_START,
  CLOUD_TOP_FADE_END,
  CLOUD_TOP_FADE_START,
  CLOUD_WORLD_HALF_SIZE,
} from '@/clouds/shaders/cloud-shape'
import {
  DEMO_CLOUD_WRAP_MAX_X,
  DEMO_CLOUD_WRAP_MIN_X,
  PROCEDURAL_DEMO_BOUNDS,
  PROCEDURAL_DEMO_CLOUDS,
} from '@/clouds/shaders/demo'
import type { CloudUniforms } from '@/clouds/uniforms'
import {
  Break,
  Continue,
  Fn,
  If,
  Loop,
  cos,
  cross,
  dot,
  exp,
  float,
  fract,
  globalId,
  int,
  length,
  max,
  min,
  mix,
  pow,
  sin,
  smoothstep,
  sqrt,
  texture3D,
  textureStore,
  uvec2,
  uvec3,
  uint,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import * as THREE from 'three/webgpu'

const CLOUD_STEPS_MIN = 16
const CLOUD_STEPS_MAX = 128
const CLOUD_LIGHT_STEPS = 12
const CLOUD_FALLOFF = 25
const CLOUD_BASE_STRENGTH = 0.8
const CLOUD_DETAIL_STRENGTH = 0.2
const GOLDEN_RATIO = 1.61803398875
const CLOUD_LIGHT_MULTIPLIER = 60
const AMBIENT_STRENGTH = 0.14

export class CloudMarcher {
  private static readonly WORKGROUP_SIZE = [8, 8, 1]

  private readonly _renderer: THREE.WebGPURenderer
  private readonly _uniforms: CloudUniforms
  private readonly _noiseTexture: THREE.Texture
  private readonly _sdfTexture: THREE.Texture
  private readonly _outputTexture: THREE.StorageTexture
  private _computeNode: THREE.ComputeNode | null = null
  private _viewportWidth: number
  private _viewportHeight: number

  constructor(
    renderer: THREE.WebGPURenderer,
    uniforms: CloudUniforms,
    noiseTexture: THREE.Texture,
    sdfTexture: THREE.Texture,
    viewportWidth: number,
    viewportHeight: number
  ) {
    this._renderer = renderer
    this._uniforms = uniforms
    this._noiseTexture = noiseTexture
    this._sdfTexture = sdfTexture
    this._viewportWidth = viewportWidth
    this._viewportHeight = viewportHeight
    this._outputTexture = new THREE.StorageTexture(
      CloudMarcher.getOutputWidth(viewportWidth),
      CloudMarcher.getOutputHeight(viewportHeight)
    )
    this._outputTexture.name = 'CloudMarchOutput'
    this._outputTexture.type = THREE.FloatType
  }

  get texture(): THREE.StorageTexture {
    return this._outputTexture
  }

  setSize(viewportWidth: number, viewportHeight: number): void {
    this._viewportWidth = viewportWidth
    this._viewportHeight = viewportHeight
    this._outputTexture.setSize(
      CloudMarcher.getOutputWidth(viewportWidth),
      CloudMarcher.getOutputHeight(viewportHeight),
      1
    )
    this._computeNode = null
  }

  compute(): void {
    if (!this._computeNode) {
      this._computeNode = this.createComputeNode()
    }

    void this._renderer.compute(this._computeNode)
  }

  private createComputeNode(): THREE.ComputeNode {
    const outputWidth = CloudMarcher.getOutputWidth(this._viewportWidth)
    const outputHeight = CloudMarcher.getOutputHeight(this._viewportHeight)
    const outputWidthNode = uint(outputWidth)
    const outputHeightNode = uint(outputHeight)
    const outputResolution = vec2(outputWidth, outputHeight)
    const cloudBoundsMin = vec3(
      PROCEDURAL_DEMO_BOUNDS.min[0],
      PROCEDURAL_DEMO_BOUNDS.min[1],
      PROCEDURAL_DEMO_BOUNDS.min[2]
    )
    const cloudBoundsMax = vec3(
      PROCEDURAL_DEMO_BOUNDS.max[0],
      PROCEDURAL_DEMO_BOUNDS.max[1],
      PROCEDURAL_DEMO_BOUNDS.max[2]
    )
    const extinctionColor = vec3(0.8, 0.8, 1.0)
    const motionAmount = float(this._uniforms.demoMotion)
    const cloudWrapSpan = DEMO_CLOUD_WRAP_MAX_X - DEMO_CLOUD_WRAP_MIN_X

    const rotateLocalPositionXZ = (
      localPosition: ReturnType<typeof vec3>,
      yaw: ReturnType<typeof float>
    ) => {
      const cosYaw = cos(yaw).toVar()
      const sinYaw = sin(yaw).toVar()

      return vec3(
        localPosition.x.mul(cosYaw).add(localPosition.z.mul(sinYaw)),
        localPosition.y,
        localPosition.z.mul(cosYaw).sub(localPosition.x.mul(sinYaw))
      )
    }

    const sampleDemoCloudCenter = (
      time: ReturnType<typeof float>,
      cloud: (typeof PROCEDURAL_DEMO_CLOUDS)[number]
    ) => {
      const motionTime = time.mul(motionAmount).toVar()
      const bobTime = time.mul(cloud.speed).toVar()
      const wrappedX = fract(
        float(cloud.anchor[0])
          .add(motionTime.mul(cloud.velocityX))
          .sub(DEMO_CLOUD_WRAP_MIN_X)
          .div(cloudWrapSpan)
      )
        .mul(cloudWrapSpan)
        .add(DEMO_CLOUD_WRAP_MIN_X)
        .toVar()

      return vec3(
        wrappedX,
        float(cloud.anchor[1]).add(
          sin(bobTime.mul(0.7).add(cloud.phase))
            .mul(cloud.bob[0])
            .mul(motionAmount)
        ),
        float(cloud.anchor[2]).add(
          cos(bobTime.mul(0.6).add(cloud.phase * 1.17))
            .mul(cloud.bob[1])
            .mul(motionAmount)
        )
      )
    }

    const samplePerlinWorleyNoise = Fn<
      {
        position: ReturnType<typeof vec3>
      },
      ReturnType<typeof vec4>
    >(({ position }) => {
      const coord = fract(
        vec3(position.x, position.z, position.y).mul(
          vec3(1.0 / 32.0, 1.0 / 32.0, 1.0 / 64.0)
        )
      ).toVar()

      return texture3D(this._noiseTexture).sample(coord)
    })

    const sampleLocalCloudSdf = Fn<
      {
        localPosition: ReturnType<typeof vec3>
      },
      ReturnType<typeof float>
    >(({ localPosition }) => {
      const uv = localPosition
        .div(CLOUD_WORLD_HALF_SIZE * 2.0)
        .add(0.5)
        .toVar()
      const sdf = float(CLOUD_WORLD_HALF_SIZE * 2.4).toVar()

      If(
        uv.x
          .greaterThanEqual(0.0)
          .and(uv.x.lessThanEqual(1.0))
          .and(uv.y.greaterThanEqual(0.0))
          .and(uv.y.lessThanEqual(1.0))
          .and(uv.z.greaterThanEqual(0.0))
          .and(uv.z.lessThanEqual(1.0)),
        () => {
          sdf.assign(texture3D(this._sdfTexture).sample(uv).r)
        }
      )

      return sdf
    })

    const sampleSceneCloudSdf = Fn<
      {
        currentTime: ReturnType<typeof float>
        worldPosition: ReturnType<typeof vec3>
      },
      ReturnType<typeof float>
    >(({ currentTime, worldPosition }) => {
      const sceneSdf = float(CLOUD_WORLD_HALF_SIZE * 3.0).toVar()

      for (const cloud of PROCEDURAL_DEMO_CLOUDS) {
        const cloudCenter = sampleDemoCloudCenter(currentTime, cloud).toVar()
        const localPosition = worldPosition
          .sub(cloudCenter)
          .div(cloud.scale)
          .toVar()
        const rotatedLocalPosition = rotateLocalPositionXZ(
          localPosition,
          float(-cloud.yaw)
        ).toVar()
        const cloudSdf = sampleLocalCloudSdf({
          localPosition: rotatedLocalPosition,
        })
          .mul(cloud.scale)
          .toVar()

        sceneSdf.assign(min(sceneSdf, cloudSdf))
      }

      return sceneSdf
    })

    const sampleSingleCloudExtinction = Fn<
      {
        cameraOrigin: ReturnType<typeof vec3>
        cloudCenter: ReturnType<typeof vec3>
        cloudNoiseOffset: ReturnType<typeof vec3>
        cloudScale: ReturnType<typeof float>
        cloudYaw: ReturnType<typeof float>
        worldPosition: ReturnType<typeof vec3>
      },
      ReturnType<typeof float>
    >(
      ({
        cameraOrigin,
        cloudCenter,
        cloudNoiseOffset,
        cloudScale,
        cloudYaw,
        worldPosition,
      }) => {
        const localPosition = worldPosition
          .sub(cloudCenter)
          .div(cloudScale)
          .toVar()
        const rotatedLocalPosition = rotateLocalPositionXZ(
          localPosition,
          cloudYaw.negate()
        ).toVar()
        const cloudSdf = sampleLocalCloudSdf({
          localPosition: rotatedLocalPosition,
        })
          .mul(cloudScale)
          .toVar()
        const cloud = float(0.0).toVar()
        const densityScale = float(this._uniforms.cloudDensity)
          .mul(0.76)
          .toVar()

        const densityT = cloudSdf.negate().div(CLOUD_FALLOFF).saturate().toVar()
        const baseShapeSaturated = sqrt(
          float(2.0).sub(densityT).mul(densityT)
        ).toVar()
        const localHeight = rotatedLocalPosition.y
          .div(CLOUD_WORLD_HALF_SIZE)
          .toVar()
        const bottomFade = smoothstep(
          CLOUD_BOTTOM_FADE_START,
          CLOUD_BOTTOM_FADE_END,
          localHeight
        ).toVar()
        const topFade = float(1.0)
          .sub(
            smoothstep(CLOUD_TOP_FADE_START, CLOUD_TOP_FADE_END, localHeight)
          )
          .toVar()
        const baseShape = baseShapeSaturated
          .mul(bottomFade)
          .mul(topFade)
          .mul(0.92)
          .toVar()

        If(baseShape.greaterThan(0.0), () => {
          const samplePos = rotatedLocalPosition.add(cloudNoiseOffset).toVar()
          const perlinWorleySample = samplePerlinWorleyNoise({
            position: samplePos.mul(0.4),
          }).toVar()
          const shapedCloud = baseShape
            .sub(float(CLOUD_BASE_STRENGTH).mul(perlinWorleySample.x))
            .div(
              float(1.0).sub(
                float(CLOUD_BASE_STRENGTH).mul(perlinWorleySample.x)
              )
            )
            .saturate()
            .toVar()

          cloud.assign(shapedCloud)

          If(cloud.greaterThan(0.0), () => {
            const distanceToSample = length(
              worldPosition.sub(cameraOrigin)
            ).toVar()
            const detailDropout = smoothstep(
              1000.0,
              800.0,
              distanceToSample
            ).toVar()

            If(detailDropout.greaterThan(0.0), () => {
              const detailNoise = samplePerlinWorleyNoise({
                position: samplePos.mul(1.8),
              }).g.toVar()
              const detailThreshold = float(CLOUD_DETAIL_STRENGTH)
                .mul(detailDropout)
                .mul(detailNoise)
                .toVar()

              cloud.assign(
                cloud
                  .sub(detailThreshold)
                  .div(float(1.0).sub(detailThreshold))
                  .saturate()
              )
            })
          })
        })

        return cloud.mul(densityScale)
      }
    )

    const sampleSceneCloudExtinction = Fn<
      {
        cameraOrigin: ReturnType<typeof vec3>
        currentTime: ReturnType<typeof float>
        worldPosition: ReturnType<typeof vec3>
      },
      ReturnType<typeof float>
    >(({ cameraOrigin, currentTime, worldPosition }) => {
      const sceneCloud = float(0.0).toVar()

      for (const cloud of PROCEDURAL_DEMO_CLOUDS) {
        const cloudCenter = sampleDemoCloudCenter(currentTime, cloud).toVar()
        const cloudExtinction = sampleSingleCloudExtinction({
          cameraOrigin,
          cloudCenter,
          cloudNoiseOffset: vec3(
            cloud.noiseOffset[0],
            cloud.noiseOffset[1],
            cloud.noiseOffset[2]
          ),
          cloudScale: float(cloud.scale),
          cloudYaw: float(cloud.yaw),
          worldPosition,
        }).toVar()

        sceneCloud.assign(
          float(1.0)
            .sub(
              float(1.0).sub(sceneCloud).mul(float(1.0).sub(cloudExtinction))
            )
            .saturate()
        )
      }

      return sceneCloud
    })

    const henyeyGreenstein = Fn<
      {
        anisotropy: ReturnType<typeof float>
        mu: ReturnType<typeof float>
      },
      ReturnType<typeof float>
    >(({ anisotropy, mu }) => {
      const gg = anisotropy.mul(anisotropy).toVar()

      return float(1.0)
        .sub(gg)
        .div(
          pow(
            float(1.0).add(gg).sub(float(2.0).mul(anisotropy).mul(mu)),
            1.5
          ).mul(4.0 * Math.PI)
        )
    })

    const dualHenyeyGreenstein = Fn<
      {
        anisotropy: ReturnType<typeof float>
        mu: ReturnType<typeof float>
      },
      ReturnType<typeof float>
    >(({ anisotropy, mu }) => {
      return mix(
        henyeyGreenstein({ anisotropy: anisotropy.negate(), mu }),
        henyeyGreenstein({ anisotropy, mu }),
        0.7
      )
    })

    const multipleOctaveScattering = Fn<
      {
        density: ReturnType<typeof float>
        mu: ReturnType<typeof float>
      },
      ReturnType<typeof vec3>
    >(({ density, mu }) => {
      const attenuation = float(0.2)
      const contribution = float(0.2)
      const phaseAttenuation = float(0.5)
      const a = float(1.0).toVar()
      const b = float(1.0).toVar()
      const c = float(1.0).toVar()
      const luminance = vec3(0.0).toVar()

      Loop({ condition: '<', end: 4, start: int(0), type: 'int' }, () => {
        const phase = dualHenyeyGreenstein({
          anisotropy: float(0.3).mul(c),
          mu,
        }).toVar()
        const beers = vec3(
          exp(extinctionColor.x.mul(density).mul(a).negate()),
          exp(extinctionColor.y.mul(density).mul(a).negate()),
          exp(extinctionColor.z.mul(density).mul(a).negate())
        ).toVar()

        luminance.addAssign(beers.mul(phase).mul(b))
        a.mulAssign(attenuation)
        b.mulAssign(contribution)
        c.mulAssign(float(1.0).sub(phaseAttenuation))
      })

      return luminance
    })

    const calculateLightEnergy = Fn<
      {
        cameraOrigin: ReturnType<typeof vec3>
        currentTime: ReturnType<typeof float>
        maxDistance: ReturnType<typeof float>
        mu: ReturnType<typeof float>
        sunDirection: ReturnType<typeof vec3>
        worldPosition: ReturnType<typeof vec3>
      },
      ReturnType<typeof vec3>
    >(
      ({
        cameraOrigin,
        currentTime,
        maxDistance,
        mu,
        sunDirection,
        worldPosition,
      }) => {
        const stepLength = maxDistance.div(CLOUD_LIGHT_STEPS).toVar()
        const lightRayDensity = float(0.0).toVar()
        const distAccumulated = float(0.0).toVar()

        Loop(
          {
            condition: '<',
            end: CLOUD_LIGHT_STEPS,
            start: int(0),
            type: 'int',
          },
          () => {
            const lightSamplePos = worldPosition
              .add(sunDirection.mul(distAccumulated))
              .toVar()

            lightRayDensity.addAssign(
              sampleSceneCloudExtinction({
                cameraOrigin,
                currentTime,
                worldPosition: lightSamplePos,
              }).mul(stepLength)
            )
            distAccumulated.addAssign(stepLength)
          }
        )

        const beersLaw = multipleOctaveScattering({
          density: lightRayDensity,
          mu,
        }).toVar()
        const powder = vec3(1.0)
          .sub(
            vec3(
              exp(lightRayDensity.mul(extinctionColor.x).mul(-2.0)),
              exp(lightRayDensity.mul(extinctionColor.y).mul(-2.0)),
              exp(lightRayDensity.mul(extinctionColor.z).mul(-2.0))
            )
          )
          .toVar()

        return beersLaw.mul(
          mix(powder.mul(2.0), vec3(1.0), mu.add(1.0).mul(0.5).saturate())
        )
      }
    )

    const marchClouds = Fn(() => {
      const coords = uvec3(globalId).toVar()

      If(
        coords.x
          .lessThan(outputWidthNode)
          .and(coords.y.lessThan(outputHeightNode)),
        () => {
          const pixelCoord = vec2(float(coords.x), float(coords.y))
            .add(0.5)
            .toVar()
          const currentTime = float(this._uniforms.time).toVar()
          const frame = float(this._uniforms.frame).toVar()
          const sunDirection = vec3(this._uniforms.lightDirection)
            .normalize()
            .toVar()
          const cameraOrigin = vec3(118.0, 96.0, -520.0).toVar()
          const rayLookAt = vec3(208.0, 34.0, 18.0).toVar()
          const forward = rayLookAt.sub(cameraOrigin).normalize().toVar()
          const right = cross(forward, vec3(0.0, 1.0, 0.0))
            .normalize()
            .toVar()
          const up = cross(right, forward).normalize().toVar()
          const rayCoord = pixelCoord
            .mul(2.0)
            .sub(outputResolution)
            .div(outputResolution.y)
            .toVar()
          const cameraDirection = right
            .mul(rayCoord.x)
            .add(up.mul(rayCoord.y))
            .add(forward.mul(1.46))
            .normalize()
            .toVar()

          const invRay = vec3(1.0).div(cameraDirection).toVar()
          const t0 = cloudBoundsMin.sub(cameraOrigin).mul(invRay).toVar()
          const t1 = cloudBoundsMax.sub(cameraOrigin).mul(invRay).toVar()
          const tMin = min(t0, t1).toVar()
          const tMax = max(t0, t1).toVar()
          const tNear = max(tMin.x, max(tMin.y, tMin.z)).toVar()
          const tFar = min(tMax.x, min(tMax.y, tMax.z)).toVar()
          const isInside = cameraOrigin.x
            .greaterThanEqual(cloudBoundsMin.x)
            .and(cameraOrigin.x.lessThanEqual(cloudBoundsMax.x))
            .and(cameraOrigin.y.greaterThanEqual(cloudBoundsMin.y))
            .and(cameraOrigin.y.lessThanEqual(cloudBoundsMax.y))
            .and(cameraOrigin.z.greaterThanEqual(cloudBoundsMin.z))
            .and(cameraOrigin.z.lessThanEqual(cloudBoundsMax.z))
          const scattering = vec3(0.0).toVar()
          const transmittance = vec3(1.0).toVar()
          const output = vec4(0.0, 0.0, 0.0, 1.0).toVar()

          If(isInside, () => {
            tNear.assign(0.0)
          })

          If(tNear.lessThan(tFar), () => {
            const jitter = fract(
              sin(
                dot(pixelCoord, vec2(12.9898, 78.233)).add(
                  frame.mul(GOLDEN_RATIO)
                )
              ).mul(43758.5453)
            ).toVar()
            const mu = dot(cameraDirection, sunDirection).toVar()
            const distNearToFar = tFar.sub(tNear).toVar()
            const lqStepLength = distNearToFar.div(CLOUD_STEPS_MIN).toVar()
            const hqStepLength = lqStepLength.div(CLOUD_STEPS_MIN).toVar()
            const ambient = vec3(AMBIENT_STRENGTH).toVar()
            const sunLight = vec3(1.0).mul(CLOUD_LIGHT_MULTIPLIER).toVar()
            const distTravelled = tNear.toVar()
            const hqMarcherCountdown = int(0).toVar()

            Loop(
              {
                condition: '<',
                end: CLOUD_STEPS_MAX,
                start: int(0),
                type: 'int',
              },
              () => {
                If(distTravelled.greaterThan(tFar), () => {
                  Break()
                })

                const samplePos = cameraOrigin
                  .add(cameraDirection.mul(distTravelled))
                  .toVar()
                const cloudMapSdfSample = sampleSceneCloudSdf({
                  currentTime,
                  worldPosition: samplePos,
                }).toVar()
                const currentStepLength = max(
                  cloudMapSdfSample,
                  hqStepLength
                ).toVar()

                If(hqMarcherCountdown.lessThanEqual(0), () => {
                  If(cloudMapSdfSample.lessThan(hqStepLength), () => {
                    hqMarcherCountdown.assign(CLOUD_STEPS_MIN)
                    distTravelled.addAssign(hqStepLength.mul(jitter))
                  }).Else(() => {
                    distTravelled.addAssign(currentStepLength)
                    Continue()
                  })
                })

                If(hqMarcherCountdown.greaterThan(0), () => {
                  hqMarcherCountdown.subAssign(1)

                  If(cloudMapSdfSample.lessThan(0.0), () => {
                    hqMarcherCountdown.assign(CLOUD_STEPS_MIN)

                    const extinction = sampleSceneCloudExtinction({
                      cameraOrigin,
                      currentTime,
                      worldPosition: samplePos,
                    }).toVar()

                    If(extinction.greaterThan(0.01), () => {
                      const lightEnergy = calculateLightEnergy({
                        cameraOrigin,
                        currentTime,
                        maxDistance: float(50.0),
                        mu,
                        sunDirection,
                        worldPosition: samplePos,
                      }).toVar()
                      const luminance = ambient
                        .add(sunLight.mul(lightEnergy))
                        .toVar()
                      const stepTransmittance = vec3(
                        exp(
                          extinctionColor.x
                            .mul(extinction)
                            .mul(hqStepLength)
                            .negate()
                        ),
                        exp(
                          extinctionColor.y
                            .mul(extinction)
                            .mul(hqStepLength)
                            .negate()
                        ),
                        exp(
                          extinctionColor.z
                            .mul(extinction)
                            .mul(hqStepLength)
                            .negate()
                        )
                      ).toVar()
                      const integratedScattering = luminance
                        .mul(vec3(1.0).sub(stepTransmittance))
                        .toVar()

                      scattering.addAssign(
                        transmittance.mul(integratedScattering)
                      )
                      transmittance.mulAssign(stepTransmittance)

                      If(length(transmittance).lessThanEqual(0.01), () => {
                        transmittance.assign(vec3(0.0))
                        Break()
                      })
                    })
                  })

                  distTravelled.addAssign(hqStepLength)
                })
              }
            )

            output.assign(
              vec4(
                scattering,
                transmittance.x
                  .add(transmittance.y)
                  .add(transmittance.z)
                  .div(3.0)
                  .saturate()
              )
            )
          })

          textureStore(
            this._outputTexture,
            uvec2(coords.x, coords.y),
            output
          ).toWriteOnly()
        }
      )
    })

    return marchClouds()
      .computeKernel(CloudMarcher.WORKGROUP_SIZE)
      .setCount([
        Math.ceil(outputWidth / CloudMarcher.WORKGROUP_SIZE[0]),
        Math.ceil(outputHeight / CloudMarcher.WORKGROUP_SIZE[1]),
        1,
      ])
  }

  private static getOutputWidth(viewportWidth: number): number {
    return Math.max(1, Math.ceil(viewportWidth * 0.5))
  }

  private static getOutputHeight(viewportHeight: number): number {
    return Math.max(1, Math.ceil(viewportHeight * 0.5))
  }
}
