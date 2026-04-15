export const DEFAULT_DUAL_LOBE_WEIGHT = 0.7

export function saturate(value: number): number {
  return Math.min(Math.max(value, 0), 1)
}

export function linearstep(
  minValue: number,
  maxValue: number,
  value: number
): number {
  return saturate((value - minValue) / (maxValue - minValue))
}

export function remap(
  value: number,
  inMin: number,
  inMax: number,
  outMin: number,
  outMax: number
): number {
  const t = (value - inMin) / (inMax - inMin)
  return outMin + t * (outMax - outMin)
}

export function smootherstep(
  edge0: number,
  edge1: number,
  value: number
): number {
  const t = linearstep(edge0, edge1, value)
  return t * t * t * (t * (t * 6 - 15) + 10)
}

export function circularOut(value: number): number {
  const t = saturate(value)
  return Math.sqrt((2 - t) * t)
}

export function henyeyGreenstein(g: number, mu: number): number {
  const gg = g * g
  return (
    (1.0 / (4.0 * Math.PI)) *
    ((1.0 - gg) / Math.pow(1.0 + gg - 2.0 * g * mu, 1.5))
  )
}

export function dualHenyeyGreenstein(
  g: number,
  mu: number,
  weight = DEFAULT_DUAL_LOBE_WEIGHT
): number {
  return (
    (1 - weight) * henyeyGreenstein(-g, mu) + weight * henyeyGreenstein(g, mu)
  )
}

export function beersLaw(density: number, absorption: number): number {
  return Math.exp(-density * absorption)
}

export function beersPowder(density: number): number {
  const beers = beersLaw(density, 1.0)
  const powder = 1.0 - Math.exp(-density * 2.0)
  return beers * powder
}
