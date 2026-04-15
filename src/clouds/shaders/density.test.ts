import { describe, expect, it } from 'vitest'
import { sampleCloudDensity } from '@/clouds/shaders/density'

describe('sampleCloudDensity', () => {
  it('keeps the cloud core denser than the edge', () => {
    const center = sampleCloudDensity(0, 0, 0, 0.92, 0.18, 0.74)
    const edge = sampleCloudDensity(0.49, 0, 0, 0.92, 0.18, 0.74)

    expect(center).toBeGreaterThan(edge)
  })

  it('fades density near the floor and ceiling', () => {
    const middle = sampleCloudDensity(0, 0, 0, 0.88, 0.2, 0.74)
    const floor = sampleCloudDensity(0, -0.48, 0, 0.88, 0.2, 0.74)
    const ceiling = sampleCloudDensity(0, 0.48, 0, 0.88, 0.2, 0.74)

    expect(middle).toBeGreaterThan(floor)
    expect(middle).toBeGreaterThan(ceiling)
  })

  it('lets detail noise erode the cloud body', () => {
    const smoother = sampleCloudDensity(0, 0, 0, 0.88, 0.1, 0.74)
    const eroded = sampleCloudDensity(0, 0, 0, 0.88, 0.92, 0.74)

    expect(smoother).toBeGreaterThan(eroded)
  })

  it('increases density when the coverage control goes up', () => {
    const lighter = sampleCloudDensity(0, 0, 0, 0.82, 0.2, 0.2)
    const heavier = sampleCloudDensity(0, 0, 0, 0.82, 0.2, 0.9)

    expect(heavier).toBeGreaterThan(lighter)
  })
})
