export function sdfSphere(
  px: number,
  py: number,
  pz: number,
  radius: number
): number {
  return Math.sqrt(px * px + py * py + pz * pz) - radius
}

export function sdfBox(
  px: number,
  py: number,
  pz: number,
  bx: number,
  by: number,
  bz: number
): number {
  const qx = Math.abs(px) - bx
  const qy = Math.abs(py) - by
  const qz = Math.abs(pz) - bz
  const outsideDistance = Math.sqrt(
    Math.max(qx, 0) ** 2 + Math.max(qy, 0) ** 2 + Math.max(qz, 0) ** 2
  )
  const insideDistance = Math.min(Math.max(qx, Math.max(qy, qz)), 0)

  return outsideDistance + insideDistance
}

export function sdCutSphere(
  px: number,
  py: number,
  pz: number,
  radius: number,
  height: number
): number {
  const w = Math.sqrt(radius * radius - height * height)
  const qx = Math.sqrt(px * px + pz * pz)
  const qy = py
  const s = Math.max(
    (height - radius) * qx * qx + w * w * (height + radius - 2.0 * qy),
    height * qx - w * qy
  )

  if (s < 0.0) {
    return Math.sqrt(qx * qx + qy * qy) - radius
  }

  if (qx < w) {
    return height - qy
  }

  const dx = qx - w
  const dy = qy - height

  return Math.sqrt(dx * dx + dy * dy)
}

export function smoothMin(a: number, b: number, k: number): number {
  if (k <= 0) {
    return Math.min(a, b)
  }

  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - h * h * h * k * (1 / 6)
}
