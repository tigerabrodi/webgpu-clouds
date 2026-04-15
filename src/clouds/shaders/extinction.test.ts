import { describe, expect, it } from 'vitest'
import { combineCloudExtinction } from '@/clouds/shaders/extinction'

describe('combineCloudExtinction', () => {
  it('keeps a single cloud contribution unchanged', () => {
    expect(combineCloudExtinction(0, 0.42)).toBeCloseTo(0.42, 5)
  })

  it('smoothly combines overlapping clouds without a hard max jump', () => {
    expect(combineCloudExtinction(0.35, 0.4)).toBeCloseTo(0.61, 5)
  })

  it('stays clamped to the valid range', () => {
    expect(combineCloudExtinction(0.9, 0.8)).toBeLessThanOrEqual(1)
  })
})
