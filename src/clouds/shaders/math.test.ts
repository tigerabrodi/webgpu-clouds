import { describe, it, expect } from 'vitest'
import {
  beersLaw,
  beersPowder,
  circularOut,
  dualHenyeyGreenstein,
  henyeyGreenstein,
  remap,
  smootherstep,
} from '@/clouds/shaders/math'

describe('Henyey-Greenstein phase function', () => {
  it('peaks when mu equals g (forward scattering)', () => {
    const forward = henyeyGreenstein(0.8, 1.0)
    const backward = henyeyGreenstein(0.8, -1.0)
    expect(forward).toBeGreaterThan(backward)
  })

  it('is isotropic when g is 0', () => {
    const a = henyeyGreenstein(0, 0.5)
    const b = henyeyGreenstein(0, -0.5)
    expect(a).toBeCloseTo(b, 10)
  })
})

describe('Dual-lobe Henyey-Greenstein', () => {
  it('has a forward peak stronger than backward', () => {
    const forward = dualHenyeyGreenstein(0.8, 1.0)
    const backward = dualHenyeyGreenstein(0.8, -1.0)
    expect(forward).toBeGreaterThan(backward)
  })

  it('backward lobe is nonzero (back scattering exists)', () => {
    const backward = dualHenyeyGreenstein(0.8, -1.0)
    expect(backward).toBeGreaterThan(0)
  })
})

describe("Beer's law", () => {
  it('returns 1 for zero density', () => {
    expect(beersLaw(0, 1.0)).toBe(1)
  })

  it('returns ~0.37 for density 1, absorption 1', () => {
    expect(beersLaw(1, 1)).toBeCloseTo(Math.E ** -1, 5)
  })

  it('approaches 0 for high density', () => {
    expect(beersLaw(100, 1)).toBeCloseTo(0, 10)
  })
})

describe("Beer's powder approximation", () => {
  it('is zero at zero density (powder kills it)', () => {
    expect(beersPowder(0)).toBeCloseTo(0, 10)
  })

  it('peaks at some intermediate density', () => {
    const low = beersPowder(0.1)
    const mid = beersPowder(0.5)
    const high = beersPowder(5.0)
    expect(mid).toBeGreaterThan(low)
    expect(mid).toBeGreaterThan(high)
  })
})

describe('remap', () => {
  it('maps midpoint correctly', () => {
    expect(remap(0.5, 0, 1, 10, 20)).toBe(15)
  })

  it('maps min to outMin', () => {
    expect(remap(0, 0, 1, 10, 20)).toBe(10)
  })

  it('maps max to outMax', () => {
    expect(remap(1, 0, 1, 10, 20)).toBe(20)
  })
})

describe('smootherstep', () => {
  it('returns 0 at the lower edge', () => {
    expect(smootherstep(0, 1, 0)).toBe(0)
  })

  it('returns 1 at the upper edge', () => {
    expect(smootherstep(0, 1, 1)).toBe(1)
  })

  it('eases the midpoint', () => {
    expect(smootherstep(0, 1, 0.5)).toBeCloseTo(0.5, 10)
  })
})

describe('circularOut', () => {
  it('returns 0 at the start', () => {
    expect(circularOut(0)).toBe(0)
  })

  it('returns 1 at the end', () => {
    expect(circularOut(1)).toBe(1)
  })

  it('stays within the 0 to 1 range', () => {
    expect(circularOut(0.25)).toBeGreaterThan(0)
    expect(circularOut(0.25)).toBeLessThan(1)
  })
})
