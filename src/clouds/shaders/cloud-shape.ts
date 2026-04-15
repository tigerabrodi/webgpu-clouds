import { sdCutSphere } from '@/clouds/shaders/sdf'

export const CLOUD_WORLD_HALF_SIZE = 100
export const CLOUD_MAIN_RADIUS = 58
export const CLOUD_MAIN_CUT_HEIGHT = -38
export const CLOUD_SIDE_RADIUS = 38
export const CLOUD_SIDE_CUT_HEIGHT = -18
export const CLOUD_SIDE_OFFSET_X = 48
export const CLOUD_SIDE_OFFSET_Y = -14
export const CLOUD_SIDE_OFFSET_Z = 10
export const CLOUD_REAR_RADIUS = 26
export const CLOUD_REAR_CUT_HEIGHT = -16
export const CLOUD_REAR_OFFSET_X = -36
export const CLOUD_REAR_OFFSET_Y = -18
export const CLOUD_REAR_OFFSET_Z = -18

export function sampleCloudShapeSdf(x: number, y: number, z: number): number {
  let sdfValue = sdCutSphere(x, y, z, CLOUD_MAIN_RADIUS, CLOUD_MAIN_CUT_HEIGHT)

  sdfValue = Math.min(
    sdfValue,
    sdCutSphere(
      x - CLOUD_SIDE_OFFSET_X,
      y - CLOUD_SIDE_OFFSET_Y,
      z - CLOUD_SIDE_OFFSET_Z,
      CLOUD_SIDE_RADIUS,
      CLOUD_SIDE_CUT_HEIGHT
    )
  )
  sdfValue = Math.min(
    sdfValue,
    sdCutSphere(
      x - CLOUD_REAR_OFFSET_X,
      y - CLOUD_REAR_OFFSET_Y,
      z - CLOUD_REAR_OFFSET_Z,
      CLOUD_REAR_RADIUS,
      CLOUD_REAR_CUT_HEIGHT
    )
  )

  return sdfValue
}
