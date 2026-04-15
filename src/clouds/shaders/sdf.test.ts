import { describe, it, expect } from 'vitest'
import { sdCutSphere, sdfBox, sdfSphere, smoothMin } from '@/clouds/shaders/sdf'

describe('SDF primitives', () => {
  describe('sdfSphere', () => {
    it('returns negative inside the sphere', () => {
      expect(sdfSphere(0, 0, 0, 10)).toBe(-10)
    })

    it('returns zero on the surface', () => {
      expect(sdfSphere(10, 0, 0, 10)).toBe(0)
    })

    it('returns positive outside the sphere', () => {
      expect(sdfSphere(20, 0, 0, 10)).toBe(10)
    })
  })

  describe('sdfBox', () => {
    it('returns negative inside the box', () => {
      expect(sdfBox(0, 0, 0, 5, 5, 5)).toBe(-5)
    })

    it('returns zero on the face', () => {
      expect(sdfBox(5, 0, 0, 5, 5, 5)).toBe(0)
    })

    it('returns positive outside the box', () => {
      expect(sdfBox(10, 0, 0, 5, 5, 5)).toBe(5)
    })
  })

  describe('sdCutSphere', () => {
    it('returns zero on the flat cut plane center', () => {
      expect(sdCutSphere(0, -4, 0, 10, -4)).toBeCloseTo(0, 10)
    })

    it('returns positive below the cut plane', () => {
      expect(sdCutSphere(0, -8, 0, 10, -4)).toBeGreaterThan(0)
    })

    it('returns negative inside the rounded body', () => {
      expect(sdCutSphere(0, 0, 0, 10, -4)).toBeLessThan(0)
    })
  })

  describe('smoothMin', () => {
    it('matches the hard minimum when the values are far apart', () => {
      expect(smoothMin(-12, 8, 6)).toBeCloseTo(-12, 5)
    })

    it('softens the join when the values are close', () => {
      expect(smoothMin(-3.2, -2.9, 10)).toBeLessThan(Math.min(-3.2, -2.9))
    })
  })
})
