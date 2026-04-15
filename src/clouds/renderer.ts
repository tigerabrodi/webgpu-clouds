import * as THREE from 'three/webgpu'
import { Composite } from '@/clouds/composite'
import { NoiseGenerator } from '@/clouds/compute/noise-generator'
import { type CloudUniforms, createUniforms } from '@/clouds/uniforms'

interface CloudDebugHandle {
  getState: () => {
    cloudDensity: number
    frame: number
    resolution: { height: number; width: number }
    sunHeight: number
    sunHorizontal: number
    time: number
  }
  setCloudDensity: (value: number) => void
  setSunDirection: (horizontal: number, height: number) => void
}

declare global {
  interface Window {
    __cloudsDebug?: CloudDebugHandle
  }
}

/**
 * Orchestrates the full cloud rendering pipeline:
 * 1. Compute: generate 3D Perlin-Worley noise texture (once)
 * 2. Compute: generate SDF cloud field texture (once)
 * 3. Compute: per-frame ray march through volume
 * 4. Fragment: composite clouds over sky with tonemapping
 */
export class CloudRenderer {
  private renderer: THREE.WebGPURenderer | null = null
  private container: HTMLElement
  private uniforms: CloudUniforms | null = null
  private timer = new THREE.Timer()
  private animationId: number | null = null
  private composite: Composite | null = null
  private noiseGenerator: NoiseGenerator | null = null
  private debugState = {
    cloudDensity: 0.74,
    sunHeight: 0.32,
    sunHorizontal: -0.42,
  }

  constructor(container: HTMLElement) {
    this.container = container
  }

  async init(): Promise<void> {
    this.renderer = new THREE.WebGPURenderer({ antialias: true })
    this.renderer.setSize(
      this.container.clientWidth,
      this.container.clientHeight
    )
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.0
    this.container.appendChild(this.renderer.domElement)

    await this.renderer.init()

    this.uniforms = createUniforms(
      this.container.clientWidth,
      this.container.clientHeight
    )
    this.noiseGenerator = new NoiseGenerator(this.renderer)
    await this.noiseGenerator.generate()
    this.composite = new Composite(this.uniforms, this.noiseGenerator.texture)
    this.timer.connect(document)
    this.timer.reset()
    this.setCloudDensity(this.debugState.cloudDensity)
    this.setSunDirection(
      this.debugState.sunHorizontal,
      this.debugState.sunHeight
    )
    this.attachDebugHandle()

    // TODO: Initialize compute passes and composite
    // this.noiseGenerator = new NoiseGenerator(this.renderer)
    // this.sdfGenerator = new SdfGenerator(this.renderer)
    // this.cloudMarcher = new CloudMarcher(this.renderer, this.uniforms)
    // this.composite = new Composite(this.renderer, this.uniforms)

    // TODO: Run one-time compute passes
    // await this.noiseGenerator.generate()
    // await this.sdfGenerator.generate()

    window.addEventListener('resize', this.onResize)
    this.animate()
  }

  private animate = (timestamp?: number): void => {
    this.animationId = requestAnimationFrame(this.animate)

    if (!this.renderer || !this.uniforms) return

    this.timer.update(timestamp)
    const elapsed = this.timer.getElapsed()
    this.uniforms.time.value = elapsed
    this.uniforms.frame.value += 1

    if (this.composite) {
      this.renderer.render(this.composite.scene, this.composite.camera)
    }
  }

  private onResize = (): void => {
    if (!this.renderer || !this.uniforms) return

    const width = this.container.clientWidth
    const height = this.container.clientHeight

    this.renderer.setSize(width, height)
    this.uniforms.resolution.value.set(width, height)
  }

  setCloudDensity(value: number): void {
    this.debugState.cloudDensity = THREE.MathUtils.clamp(value, 0, 1)

    if (!this.uniforms) return

    this.uniforms.cloudDensity.value = this.debugState.cloudDensity
  }

  setSunDirection(horizontal: number, height: number): void {
    this.debugState.sunHorizontal = horizontal
    this.debugState.sunHeight = height

    if (!this.uniforms) return

    this.uniforms.lightDirection.value.set(horizontal, height, 1.0).normalize()
  }

  getDebugState(): CloudDebugHandle['getState'] extends () => infer T
    ? T
    : never {
    const resolution = this.uniforms?.resolution.value

    return {
      cloudDensity: this.debugState.cloudDensity,
      frame: this.uniforms?.frame.value ?? 0,
      resolution: {
        height: resolution?.y ?? this.container.clientHeight,
        width: resolution?.x ?? this.container.clientWidth,
      },
      sunHeight: this.debugState.sunHeight,
      sunHorizontal: this.debugState.sunHorizontal,
      time: this.uniforms?.time.value ?? 0,
    }
  }

  private attachDebugHandle(): void {
    window.__cloudsDebug = {
      getState: () => this.getDebugState(),
      setCloudDensity: (value) => this.setCloudDensity(value),
      setSunDirection: (horizontal, height) =>
        this.setSunDirection(horizontal, height),
    }
  }

  dispose(): void {
    if (this.animationId !== null) {
      cancelAnimationFrame(this.animationId)
    }
    window.removeEventListener('resize', this.onResize)
    this.timer.dispose()
    if (window.__cloudsDebug?.getState === this.getDebugState) {
      delete window.__cloudsDebug
    }
    this.renderer?.dispose()

    if (this.renderer?.domElement.parentElement) {
      this.renderer.domElement.parentElement.removeChild(
        this.renderer.domElement
      )
    }
  }
}
