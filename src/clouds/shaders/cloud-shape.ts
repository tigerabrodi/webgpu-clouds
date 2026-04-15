import { sdfSphere, smoothMin } from '@/clouds/shaders/sdf'

export const CLOUD_WORLD_HALF_SIZE = 100
export const CLOUD_SHAPE_BLEND_RADIUS = 18
export const CLOUD_BOTTOM_FADE_START = -0.5
export const CLOUD_BOTTOM_FADE_END = -0.08
export const CLOUD_TOP_FADE_START = 0.16
export const CLOUD_TOP_FADE_END = 0.7

export const CLOUD_LOBES = [
  { offset: [0, 8, 0], radius: 54 },
  { offset: [42, -8, 10], radius: 34 },
  { offset: [-34, -10, -18], radius: 30 },
  { offset: [8, 26, -10], radius: 38 },
  { offset: [-18, 22, 20], radius: 28 },
  { offset: [34, 18, -14], radius: 26 },
] as const

export function sampleCloudShapeSdf(x: number, y: number, z: number): number {
  let sdfValue = Infinity

  for (const lobe of CLOUD_LOBES) {
    const lobeSdf = sdfSphere(
      x - lobe.offset[0],
      y - lobe.offset[1],
      z - lobe.offset[2],
      lobe.radius
    )

    sdfValue =
      sdfValue === Infinity
        ? lobeSdf
        : smoothMin(sdfValue, lobeSdf, CLOUD_SHAPE_BLEND_RADIUS)
  }

  return sdfValue
}
