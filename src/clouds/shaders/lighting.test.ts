import { describe, expect, it } from 'vitest'
import { sampleCloudLightMix } from '@/clouds/shaders/lighting'

describe('sampleCloudLightMix', () => {
  it('gets brighter when the sun hit is stronger', () => {
    const lowSun = sampleCloudLightMix(0.1, 0.15, 0.1)
    const highSun = sampleCloudLightMix(0.1, 0.85, 0.1)

    expect(highSun).toBeGreaterThan(lowSun)
  })

  it('gets darker when shadow density rises', () => {
    const clearLight = sampleCloudLightMix(0.1, 0.7, 0.05)
    const blockedLight = sampleCloudLightMix(0.1, 0.7, 0.9)

    expect(clearLight).toBeGreaterThan(blockedLight)
  })

  it('keeps the upper body brighter than the lower body', () => {
    const bottom = sampleCloudLightMix(-0.3, 0.6, 0.15)
    const top = sampleCloudLightMix(0.3, 0.6, 0.15)

    expect(top).toBeGreaterThan(bottom)
  })
})
