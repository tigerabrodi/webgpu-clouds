import { CLOUD_WORLD_HALF_SIZE } from '@/clouds/shaders/cloud-shape'

export interface ProceduralDemoCloud {
  anchor: [number, number, number]
  bob: [number, number]
  noiseOffset: [number, number, number]
  phase: number
  scale: number
  speed: number
  velocityX: number
  yaw: number
}

export const DEMO_CLOUD_WRAP_MIN_X = -120
export const DEMO_CLOUD_WRAP_MAX_X = 460

export const PROCEDURAL_DEMO_CLOUDS: Array<ProceduralDemoCloud> = [
  {
    anchor: [-72, 22, -28],
    bob: [2, 10],
    noiseOffset: [0, 0, 0],
    phase: 0.35,
    scale: 0.78,
    speed: 0.06,
    velocityX: 6.2,
    yaw: -0.35,
  },
  {
    anchor: [48, 30, 4],
    bob: [3, 10],
    noiseOffset: [37, 11, 19],
    phase: 1.7,
    scale: 0.88,
    speed: 0.05,
    velocityX: 5.1,
    yaw: 0.18,
  },
  {
    anchor: [170, 24, -14],
    bob: [3, 11],
    noiseOffset: [71, 23, 41],
    phase: 2.45,
    scale: 1.04,
    speed: 0.07,
    velocityX: 4.7,
    yaw: 0.72,
  },
  {
    anchor: [302, 28, 10],
    bob: [3, 10],
    noiseOffset: [19, 57, 13],
    phase: 3.2,
    scale: 0.84,
    speed: 0.06,
    velocityX: 5.4,
    yaw: -0.24,
  },
  {
    anchor: [432, 22, -6],
    bob: [2, 8],
    noiseOffset: [53, 5, 67],
    phase: 4.1,
    scale: 0.74,
    speed: 0.05,
    velocityX: 6.6,
    yaw: 0.94,
  },
  {
    anchor: [136, 66, 52],
    bob: [2, 8],
    noiseOffset: [89, 31, 11],
    phase: 5.4,
    scale: 0.58,
    speed: 0.04,
    velocityX: 3.6,
    yaw: -0.62,
  },
  {
    anchor: [338, 58, 60],
    bob: [2, 7],
    noiseOffset: [11, 73, 29],
    phase: 6.25,
    scale: 0.54,
    speed: 0.04,
    velocityX: 3.9,
    yaw: 0.44,
  },
]

export const DEMO_SUN_HORIZONTAL_SWAY = 0.18
export const DEMO_SUN_HORIZONTAL_SWELL = 0.08
export const DEMO_SUN_HEIGHT_SWAY = 0.11
export const DEMO_SUN_HEIGHT_LIFT = 0.04

export const PROCEDURAL_DEMO_BOUNDS = getProceduralDemoBounds()

export function sampleDemoCloudCenter(
  cloud: ProceduralDemoCloud,
  time: number,
  motion: number
): [number, number, number] {
  if (motion <= 0) {
    return [...cloud.anchor]
  }

  const motionTime = time * motion
  const bobTime = time * cloud.speed

  return [
    wrapRange(
      cloud.anchor[0] + motionTime * cloud.velocityX,
      DEMO_CLOUD_WRAP_MIN_X,
      DEMO_CLOUD_WRAP_MAX_X
    ),
    cloud.anchor[1] +
      Math.sin(bobTime * 0.7 + cloud.phase) * cloud.bob[0] * motion,
    cloud.anchor[2] +
      Math.cos(bobTime * 0.6 + cloud.phase * 1.17) * cloud.bob[1] * motion,
  ]
}

export function sampleDemoSunDirection(
  baseHorizontal: number,
  baseHeight: number,
  time: number,
  motion: number
): [number, number, number] {
  const horizontal =
    baseHorizontal +
    (Math.sin(time * 0.05) * DEMO_SUN_HORIZONTAL_SWAY +
      Math.cos(time * 0.019) * DEMO_SUN_HORIZONTAL_SWELL) *
      motion
  const height =
    baseHeight +
    (Math.sin(time * 0.031 + 1.2) * DEMO_SUN_HEIGHT_SWAY +
      DEMO_SUN_HEIGHT_LIFT) *
      motion

  return normalizeDirection(horizontal, height, 1)
}

export function rotateXZ(x: number, z: number, yaw: number): [number, number] {
  const cosYaw = Math.cos(yaw)
  const sinYaw = Math.sin(yaw)

  return [x * cosYaw - z * sinYaw, x * sinYaw + z * cosYaw]
}

function getProceduralDemoBounds() {
  const padding = CLOUD_WORLD_HALF_SIZE * 1.3
  const min: [number, number, number] = [Infinity, Infinity, Infinity]
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity]

  for (const cloud of PROCEDURAL_DEMO_CLOUDS) {
    const extent = padding * cloud.scale
    const maxDriftY = Math.abs(cloud.bob[0])
    const maxDriftZ = Math.abs(cloud.bob[1])

    min[0] = Math.min(min[0], DEMO_CLOUD_WRAP_MIN_X - extent)
    min[1] = Math.min(min[1], cloud.anchor[1] - maxDriftY - extent)
    min[2] = Math.min(min[2], cloud.anchor[2] - maxDriftZ - extent)
    max[0] = Math.max(max[0], DEMO_CLOUD_WRAP_MAX_X + extent)
    max[1] = Math.max(max[1], cloud.anchor[1] + maxDriftY + extent)
    max[2] = Math.max(max[2], cloud.anchor[2] + maxDriftZ + extent)
  }

  return { max, min }
}

function normalizeDirection(
  x: number,
  y: number,
  z: number
): [number, number, number] {
  const invLength = 1 / Math.hypot(x, y, z)
  return [x * invLength, y * invLength, z * invLength]
}

function wrapRange(value: number, minValue: number, maxValue: number): number {
  const range = maxValue - minValue
  return ((((value - minValue) % range) + range) % range) + minValue
}
