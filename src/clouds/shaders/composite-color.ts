export interface CloudCompositeColor {
  sky: readonly [number, number, number]
  transmittance: readonly [number, number, number]
  scattering: readonly [number, number, number]
}

export function compositeCloudColor(
  sky: readonly [number, number, number],
  transmittance: readonly [number, number, number],
  scattering: readonly [number, number, number]
): [number, number, number] {
  return [
    sky[0] * transmittance[0] + scattering[0],
    sky[1] * transmittance[1] + scattering[1],
    sky[2] * transmittance[2] + scattering[2],
  ]
}

export function compositeCloudColorFromState({
  sky,
  transmittance,
  scattering,
}: CloudCompositeColor): [number, number, number] {
  return compositeCloudColor(sky, transmittance, scattering)
}
