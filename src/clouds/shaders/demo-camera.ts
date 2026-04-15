import { CLOUD_WORLD_HALF_SIZE } from '@/clouds/shaders/cloud-shape'
import {
  PROCEDURAL_DEMO_CLOUDS,
  sampleDemoCloudCenter,
} from '@/clouds/shaders/demo'

export const DEMO_CAMERA_ORIGIN = [244, 102, -760] as const
export const DEMO_CAMERA_LOOK_AT = [252, 34, 18] as const
export const DEMO_CAMERA_FORWARD_SCALE = 1.28
export const DEMO_CLOUD_SCREEN_RADIUS_PADDING = CLOUD_WORLD_HALF_SIZE * 1.3

export interface ProjectedDemoCloud {
  index: number
  projectedRadius: number
  screenX: number
  screenY: number
}

export function sampleProjectedDemoClouds(
  time: number,
  motion: number
): Array<ProjectedDemoCloud> {
  const forward = normalize(subtract(DEMO_CAMERA_LOOK_AT, DEMO_CAMERA_ORIGIN))
  const right = normalize(cross(forward, [0, 1, 0]))
  const up = normalize(cross(right, forward))

  return PROCEDURAL_DEMO_CLOUDS.map((cloud, index) => {
    const center = sampleDemoCloudCenter(cloud, time, motion)
    const relativeCenter = subtract(center, DEMO_CAMERA_ORIGIN)
    const depth = dot(relativeCenter, forward)
    const perspectiveScale = DEMO_CAMERA_FORWARD_SCALE / depth

    return {
      index,
      projectedRadius:
        DEMO_CLOUD_SCREEN_RADIUS_PADDING * cloud.scale * perspectiveScale,
      screenX: dot(relativeCenter, right) * perspectiveScale,
      screenY: dot(relativeCenter, up) * perspectiveScale,
    }
  })
}

export function getClosestProjectedCloudPairDistance(
  clouds: Array<ProjectedDemoCloud>
): number {
  let closestDistance = Infinity

  for (let index = 0; index < clouds.length; index += 1) {
    const cloud = clouds[index]

    for (
      let comparisonIndex = index + 1;
      comparisonIndex < clouds.length;
      comparisonIndex += 1
    ) {
      const comparisonCloud = clouds[comparisonIndex]
      const distance = Math.hypot(
        cloud.screenX - comparisonCloud.screenX,
        cloud.screenY - comparisonCloud.screenY
      )

      closestDistance = Math.min(closestDistance, distance)
    }
  }

  return closestDistance
}

function subtract(
  left: readonly [number, number, number],
  right: readonly [number, number, number]
): [number, number, number] {
  return [left[0] - right[0], left[1] - right[1], left[2] - right[2]]
}

function dot(
  left: readonly [number, number, number],
  right: readonly [number, number, number]
): number {
  return left[0] * right[0] + left[1] * right[1] + left[2] * right[2]
}

function cross(
  left: readonly [number, number, number],
  right: readonly [number, number, number]
): [number, number, number] {
  return [
    left[1] * right[2] - left[2] * right[1],
    left[2] * right[0] - left[0] * right[2],
    left[0] * right[1] - left[1] * right[0],
  ]
}

function normalize(
  vector: readonly [number, number, number]
): [number, number, number] {
  const length = Math.hypot(vector[0], vector[1], vector[2])

  return [vector[0] / length, vector[1] / length, vector[2] / length]
}
