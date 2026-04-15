import { describe, expect, it } from 'vitest'
import {
  DEMO_CLOUD_WRAP_MAX_X,
  DEMO_CLOUD_WRAP_MIN_X,
  PROCEDURAL_DEMO_CLOUDS,
  sampleDemoCloudCenter,
  sampleDemoSunDirection,
} from '@/clouds/shaders/demo'

describe('PROCEDURAL_DEMO_CLOUDS', () => {
  it('defines a real cloud field for the demo', () => {
    expect(PROCEDURAL_DEMO_CLOUDS.length).toBeGreaterThanOrEqual(5)
    expect(PROCEDURAL_DEMO_CLOUDS.length).toBeLessThanOrEqual(10)
  })
})

describe('sampleDemoCloudCenter', () => {
  it('stays on the anchor when motion is disabled', () => {
    expect(sampleDemoCloudCenter(PROCEDURAL_DEMO_CLOUDS[0], 12, 0)).toEqual(
      PROCEDURAL_DEMO_CLOUDS[0].anchor
    )
  })

  it('moves over time when motion is enabled', () => {
    expect(sampleDemoCloudCenter(PROCEDURAL_DEMO_CLOUDS[1], 0, 1)).not.toEqual(
      sampleDemoCloudCenter(PROCEDURAL_DEMO_CLOUDS[1], 24, 1)
    )
  })

  it('keeps drifting inside the wrapped sky lane on long runs', () => {
    const center = sampleDemoCloudCenter(PROCEDURAL_DEMO_CLOUDS[0], 500, 1)

    expect(center[0]).toBeGreaterThanOrEqual(DEMO_CLOUD_WRAP_MIN_X)
    expect(center[0]).toBeLessThanOrEqual(DEMO_CLOUD_WRAP_MAX_X)
  })
})

describe('sampleDemoSunDirection', () => {
  it('matches the base sun direction when motion is disabled', () => {
    expect(sampleDemoSunDirection(-0.42, 0.32, 12, 0)).toEqual(
      sampleDemoSunDirection(-0.42, 0.32, 0, 0)
    )
  })

  it('stays normalized while moving', () => {
    const direction = sampleDemoSunDirection(-0.42, 0.32, 18, 1)
    const length = Math.hypot(direction[0], direction[1], direction[2])

    expect(length).toBeCloseTo(1, 5)
  })

  it('changes over time when motion is enabled', () => {
    expect(sampleDemoSunDirection(-0.42, 0.32, 0, 1)).not.toEqual(
      sampleDemoSunDirection(-0.42, 0.32, 24, 1)
    )
  })
})
