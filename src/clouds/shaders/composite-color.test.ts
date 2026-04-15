import { describe, expect, it } from 'vitest'
import { compositeCloudColor } from '@/clouds/shaders/composite-color'

describe('compositeCloudColor', () => {
  it('returns the sky when transmittance is full and scattering is zero', () => {
    expect(compositeCloudColor([0.2, 0.4, 0.6], [1, 1, 1], [0, 0, 0])).toEqual([
      0.2, 0.4, 0.6,
    ])
  })

  it('returns the scattering when transmittance is zero', () => {
    expect(
      compositeCloudColor([0.2, 0.4, 0.6], [0, 0, 0], [0.8, 0.7, 0.6])
    ).toEqual([0.8, 0.7, 0.6])
  })

  it('keeps more sky when transmittance is higher', () => {
    const lighter = compositeCloudColor(
      [0.7, 0.8, 0.9],
      [0.9, 0.9, 0.9],
      [0.05, 0.05, 0.05]
    )
    const denser = compositeCloudColor(
      [0.7, 0.8, 0.9],
      [0.2, 0.2, 0.2],
      [0.05, 0.05, 0.05]
    )

    expect(lighter[0]).toBeGreaterThan(denser[0])
    expect(lighter[1]).toBeGreaterThan(denser[1])
    expect(lighter[2]).toBeGreaterThan(denser[2])
  })
})
