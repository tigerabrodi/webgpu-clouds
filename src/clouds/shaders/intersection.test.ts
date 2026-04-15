import { describe, expect, it } from 'vitest'
import {
  insideAabb,
  intersectAabb,
  sphereIntersections,
} from '@/clouds/shaders/intersection'

describe('sphereIntersections', () => {
  it('finds near and far hits for a forward ray', () => {
    const hit = sphereIntersections([0, 0, -5], [0, 0, 1], 1)

    expect(hit.near).toBeCloseTo(4, 10)
    expect(hit.far).toBeCloseTo(6, 10)
  })

  it('returns no hit range when the ray misses', () => {
    const hit = sphereIntersections([0, 3, -5], [0, 0, 1], 1)

    expect(hit.near).toBeGreaterThan(hit.far)
  })
})

describe('insideAabb', () => {
  const box = {
    max: [1, 1, 1] as const,
    min: [-1, -1, -1] as const,
  }

  it('returns true for points inside the bounds', () => {
    expect(insideAabb([0, 0, 0], box)).toBe(true)
  })

  it('returns false for points outside the bounds', () => {
    expect(insideAabb([2, 0, 0], box)).toBe(false)
  })
})

describe('intersectAabb', () => {
  const box = {
    max: [1, 1, 1] as const,
    min: [-1, -1, -1] as const,
  }

  it('finds near and far distances for a simple hit', () => {
    const hit = intersectAabb([0, 0, -3], [0, 0, 1], box)

    expect(hit.near).toBeCloseTo(2, 10)
    expect(hit.far).toBeCloseTo(4, 10)
  })

  it('finds a miss when the slabs do not overlap', () => {
    const hit = intersectAabb([3, 3, -3], [0, 0, 1], box)

    expect(hit.near).toBeGreaterThan(hit.far)
  })

  it('allows starting inside the box', () => {
    const hit = intersectAabb([0, 0, 0], [1, 0, 0], box)

    expect(hit.far).toBeCloseTo(1, 10)
  })
})
