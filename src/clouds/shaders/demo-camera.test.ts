import { describe, expect, it } from 'vitest'
import {
  getClosestProjectedCloudPairDistance,
  sampleProjectedDemoClouds,
} from '@/clouds/shaders/demo-camera'

describe('sampleProjectedDemoClouds', () => {
  it('keeps the default demo clouds separated on screen over time', () => {
    for (const time of [0, 12, 24, 36]) {
      const projectedClouds = sampleProjectedDemoClouds(time, 1)

      expect(
        getClosestProjectedCloudPairDistance(projectedClouds)
      ).toBeGreaterThan(0.16)
    }
  })
})
