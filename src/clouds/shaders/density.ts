import { remap, saturate, smootherstep } from '@/clouds/shaders/math'

export const CLOUD_BOUNDS_FADE_START = 0.46
export const CLOUD_BOUNDS_FADE_END = 0.5
export const CLOUD_EDGE_FADE_START = 0.24
export const CLOUD_EDGE_FADE_END = 0.52
export const CLOUD_BOTTOM_FADE_START = -0.46
export const CLOUD_BOTTOM_FADE_END = -0.1
export const CLOUD_TOP_FADE_START = 0.02
export const CLOUD_TOP_FADE_END = 0.46
export const CLOUD_COVERAGE_MIN = 0.62
export const CLOUD_COVERAGE_MAX = 0.2
export const CLOUD_SOFTNESS = 0.18
export const CLOUD_EROSION_MIN = 0.3
export const CLOUD_EROSION_MAX = 0.16
export const CLOUD_DENSITY_SCALE_MIN = 0.55
export const CLOUD_DENSITY_SCALE_MAX = 1.35

export function sampleCloudDensity(
  x: number,
  y: number,
  z: number,
  baseNoise: number,
  detailNoise: number,
  cloudDensity: number
): number {
  const boundsMask =
    (1 -
      smootherstep(
        CLOUD_BOUNDS_FADE_START,
        CLOUD_BOUNDS_FADE_END,
        Math.abs(x)
      )) *
    (1 -
      smootherstep(
        CLOUD_BOUNDS_FADE_START,
        CLOUD_BOUNDS_FADE_END,
        Math.abs(y)
      )) *
    (1 -
      smootherstep(CLOUD_BOUNDS_FADE_START, CLOUD_BOUNDS_FADE_END, Math.abs(z)))

  if (boundsMask <= 0) {
    return 0
  }

  const radialDistance = Math.hypot(x, z)
  const edgeFade =
    1 - smootherstep(CLOUD_EDGE_FADE_START, CLOUD_EDGE_FADE_END, radialDistance)
  const bottomFade = smootherstep(
    CLOUD_BOTTOM_FADE_START,
    CLOUD_BOTTOM_FADE_END,
    y
  )
  const topFade = 1 - smootherstep(CLOUD_TOP_FADE_START, CLOUD_TOP_FADE_END, y)

  const coverage = remap(
    cloudDensity,
    0,
    1,
    CLOUD_COVERAGE_MIN,
    CLOUD_COVERAGE_MAX
  )
  const cloudShape = baseNoise * edgeFade * bottomFade * topFade * boundsMask
  const body = smootherstep(coverage, coverage + CLOUD_SOFTNESS, cloudShape)

  const erosionStrength = remap(
    cloudDensity,
    0,
    1,
    CLOUD_EROSION_MIN,
    CLOUD_EROSION_MAX
  )
  const erosion = smootherstep(0.34, 0.92, detailNoise) * erosionStrength

  const densityScale = remap(
    cloudDensity,
    0,
    1,
    CLOUD_DENSITY_SCALE_MIN,
    CLOUD_DENSITY_SCALE_MAX
  )

  return saturate((body - erosion) * densityScale)
}
