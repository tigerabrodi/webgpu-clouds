import { saturate } from '@/clouds/shaders/math'

export function combineCloudExtinction(
  accumulated: number,
  nextExtinction: number
): number {
  return saturate(1 - (1 - accumulated) * (1 - nextExtinction))
}
