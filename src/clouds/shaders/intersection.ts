export interface AabbBounds {
  min: readonly [number, number, number]
  max: readonly [number, number, number]
}

export interface IntervalHit {
  near: number
  far: number
}

export function sphereIntersections(
  origin: readonly [number, number, number],
  direction: readonly [number, number, number],
  radius: number
): IntervalHit {
  const a =
    direction[0] * direction[0] +
    direction[1] * direction[1] +
    direction[2] * direction[2]
  const b =
    2.0 *
    (direction[0] * origin[0] +
      direction[1] * origin[1] +
      direction[2] * origin[2])
  const c =
    origin[0] * origin[0] +
    origin[1] * origin[1] +
    origin[2] * origin[2] -
    radius * radius
  const discriminant = b * b - 4.0 * a * c

  if (discriminant < 0.0) {
    return { near: 1e5, far: -1e5 }
  }

  const root = Math.sqrt(discriminant)
  const inv = 1.0 / (2.0 * a)

  return {
    near: (-b - root) * inv,
    far: (-b + root) * inv,
  }
}

export function insideAabb(
  point: readonly [number, number, number],
  box: AabbBounds
): boolean {
  return (
    point[0] >= box.min[0] &&
    point[0] <= box.max[0] &&
    point[1] >= box.min[1] &&
    point[1] <= box.max[1] &&
    point[2] >= box.min[2] &&
    point[2] <= box.max[2]
  )
}

export function intersectAabb(
  origin: readonly [number, number, number],
  direction: readonly [number, number, number],
  box: AabbBounds
): IntervalHit {
  const tx1 = (box.min[0] - origin[0]) / direction[0]
  const tx2 = (box.max[0] - origin[0]) / direction[0]
  const ty1 = (box.min[1] - origin[1]) / direction[1]
  const ty2 = (box.max[1] - origin[1]) / direction[1]
  const tz1 = (box.min[2] - origin[2]) / direction[2]
  const tz2 = (box.max[2] - origin[2]) / direction[2]

  const t1x = Math.min(tx1, tx2)
  const t2x = Math.max(tx1, tx2)
  const t1y = Math.min(ty1, ty2)
  const t2y = Math.max(ty1, ty2)
  const t1z = Math.min(tz1, tz2)
  const t2z = Math.max(tz1, tz2)

  return {
    far: Math.min(t2x, Math.min(t2y, t2z)),
    near: Math.max(t1x, Math.max(t1y, t1z)),
  }
}
