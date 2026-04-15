import { CloudComposite } from '@/clouds/composite'
import { CloudMarcher } from '@/clouds/compute/cloud-march'
import { NoiseGenerator } from '@/clouds/compute/noise-generator'
import { SdfGenerator } from '@/clouds/compute/sdf-generator'
import {
  PROCEDURAL_DEMO_CLOUDS,
  sampleDemoCloudCenter,
  sampleDemoSunDirection,
} from '@/clouds/shaders/demo'
import { type CloudUniforms, createUniforms } from '@/clouds/uniforms'
import * as THREE from 'three/webgpu'

interface CloudDebugHandle {
  getState: () => {
    cloudDensity: number
    cloudCenters: Array<{
      index: number
      scale: number
      x: number
      y: number
      z: number
    }>
    demoMotion: number
    soloCloudIndex: number
    frame: number
    resolution: { height: number; width: number }
    sunHeight: number
    sunHorizontal: number
    time: number
  }
  setCloudDensity: (value: number) => void
  setDemoMotion: (value: number) => void
  setSoloCloudIndex: (value: number) => void
  setSunDirection: (horizontal: number, height: number) => void
}

declare global {
  interface Window {
    __cloudsDebug?: CloudDebugHandle
  }
}

export class CloudRenderer {
  private renderer: THREE.WebGPURenderer | null = null
  private readonly container: HTMLElement
  private uniforms: CloudUniforms | null = null
  private readonly timer = new THREE.Timer()
  private animationId: number | null = null
  private noiseGenerator: NoiseGenerator | null = null
  private sdfGenerator: SdfGenerator | null = null
  private cloudMarcher: CloudMarcher | null = null
  private composite: CloudComposite | null = null
  private debugHandle: CloudDebugHandle | null = null
  private readonly debugState = {
    cloudDensity: 0.74,
    demoMotion: 1,
    soloCloudIndex: -1,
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
    this.sdfGenerator = new SdfGenerator(this.renderer)

    await this.noiseGenerator.generate()
    await this.sdfGenerator.generate()

    this.cloudMarcher = new CloudMarcher(
      this.renderer,
      this.uniforms,
      this.noiseGenerator.texture,
      this.sdfGenerator.texture,
      this.container.clientWidth,
      this.container.clientHeight
    )
    this.composite = new CloudComposite(
      this.uniforms,
      this.cloudMarcher.texture
    )

    this.timer.connect(document)
    this.timer.reset()
    this.setCloudDensity(this.debugState.cloudDensity)
    this.setDemoMotion(this.debugState.demoMotion)
    this.setSoloCloudIndex(this.debugState.soloCloudIndex)
    this.applySunDirection(0)
    await this.cloudMarcher.computeAsync()
    this.renderer.render(this.composite.scene, this.composite.camera)
    this.attachDebugHandle()

    window.addEventListener('resize', this.onResize)
    this.animate()
  }

  private animate = (timestamp?: number): void => {
    this.animationId = requestAnimationFrame(this.animate)

    if (
      !this.renderer ||
      !this.uniforms ||
      !this.cloudMarcher ||
      !this.composite
    ) {
      return
    }

    this.timer.update(timestamp)
    this.uniforms.time.value = this.timer.getElapsed()
    this.uniforms.frame.value += 1
    this.applySunDirection(this.uniforms.time.value)

    this.cloudMarcher.compute()
    this.renderer.render(this.composite.scene, this.composite.camera)
  }

  private onResize = (): void => {
    if (!this.renderer || !this.uniforms || !this.cloudMarcher) return

    const width = this.container.clientWidth
    const height = this.container.clientHeight

    this.renderer.setSize(width, height)
    this.uniforms.resolution.value.set(width, height)
    this.cloudMarcher.setSize(width, height)
  }

  setCloudDensity(value: number): void {
    this.debugState.cloudDensity = THREE.MathUtils.clamp(value, 0, 1)

    if (!this.uniforms) return

    this.uniforms.cloudDensity.value = this.debugState.cloudDensity
  }

  setDemoMotion(value: number): void {
    this.debugState.demoMotion = THREE.MathUtils.clamp(value, 0, 1)

    if (!this.uniforms) return

    this.uniforms.demoMotion.value = this.debugState.demoMotion
    this.applySunDirection(this.uniforms.time.value)
  }

  setSunDirection(horizontal: number, height: number): void {
    this.debugState.sunHorizontal = horizontal
    this.debugState.sunHeight = height

    this.applySunDirection(this.uniforms?.time.value ?? 0)
  }

  setSoloCloudIndex(value: number): void {
    this.debugState.soloCloudIndex = Math.max(-1, Math.floor(value))

    if (!this.uniforms) return

    this.uniforms.debugCloudIndex.value = this.debugState.soloCloudIndex
  }

  getDebugState(): CloudDebugHandle['getState'] extends () => infer T
    ? T
    : never {
    const resolution = this.uniforms?.resolution.value

    return {
      cloudDensity: this.debugState.cloudDensity,
      cloudCenters: PROCEDURAL_DEMO_CLOUDS.map((cloud, index) => {
        const center = sampleDemoCloudCenter(
          cloud,
          this.uniforms?.time.value ?? 0,
          this.debugState.demoMotion
        )

        return {
          index,
          scale: cloud.scale,
          x: center[0],
          y: center[1],
          z: center[2],
        }
      }),
      demoMotion: this.debugState.demoMotion,
      soloCloudIndex: this.debugState.soloCloudIndex,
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
    this.debugHandle = {
      getState: () => this.getDebugState(),
      setCloudDensity: (value) => this.setCloudDensity(value),
      setDemoMotion: (value) => this.setDemoMotion(value),
      setSoloCloudIndex: (value) => this.setSoloCloudIndex(value),
      setSunDirection: (horizontal, height) =>
        this.setSunDirection(horizontal, height),
    }
    window.__cloudsDebug = this.debugHandle
  }

  private applySunDirection(time: number): void {
    if (!this.uniforms) return

    const direction = sampleDemoSunDirection(
      this.debugState.sunHorizontal,
      this.debugState.sunHeight,
      time,
      this.debugState.demoMotion
    )

    this.uniforms.lightDirection.value.set(
      direction[0],
      direction[1],
      direction[2]
    )
  }

  dispose(): void {
    if (this.animationId !== null) {
      cancelAnimationFrame(this.animationId)
    }
    window.removeEventListener('resize', this.onResize)
    this.timer.dispose()

    if (window.__cloudsDebug === this.debugHandle) {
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
