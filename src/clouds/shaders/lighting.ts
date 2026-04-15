import { saturate, smootherstep } from '@/clouds/shaders/math'

export function sampleCloudLightMix(
  height: number,
  sunAmount: number,
  shadowDensity: number
): number {
  const heightLight = smootherstep(-0.28, 0.34, height)
  const sunLight = saturate(sunAmount)
  const shadow = saturate(1 - shadowDensity * 0.65)

  return saturate((0.18 + heightLight * 0.44 + sunLight * 0.38) * shadow)
}
