import { describe, expect, it } from 'vitest'
import { sampleCloudShapeSdf } from '@/clouds/shaders/cloud-shape'

describe('sampleCloudShapeSdf', () => {
  it('is inside the main cloud body near the center', () => {
    expect(sampleCloudShapeSdf(0, 0, 0)).toBeLessThan(0)
  })

  it('is inside the right lobe where the secondary cut sphere sits', () => {
    expect(sampleCloudShapeSdf(60, -20, 0)).toBeLessThan(0)
  })

  it('returns positive distance far away from the cloud', () => {
    expect(sampleCloudShapeSdf(220, 120, 220)).toBeGreaterThan(0)
  })
})
