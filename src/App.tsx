import { type ChangeEvent, useEffect, useRef, useState } from 'react'
import { CloudRenderer } from '@/clouds/renderer'

const INITIAL_CONTROLS = {
  cloudDensity: 0.74,
  demoMotion: 1,
  sunHeight: 0.32,
  sunHorizontal: -0.42,
}

export function App() {
  const containerRef = useRef<HTMLDivElement>(null)
  const rendererRef = useRef<CloudRenderer | null>(null)
  const [controls, setControls] = useState(INITIAL_CONTROLS)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const renderer = new CloudRenderer(container)
    rendererRef.current = renderer
    void renderer.init()

    return () => {
      renderer.dispose()
    }
  }, [])

  useEffect(() => {
    const renderer = rendererRef.current

    if (!renderer) return

    renderer.setCloudDensity(controls.cloudDensity)
    renderer.setDemoMotion(controls.demoMotion)
    renderer.setSunDirection(controls.sunHorizontal, controls.sunHeight)
  }, [controls])

  const updateControl =
    (key: keyof typeof INITIAL_CONTROLS) =>
    (event: ChangeEvent<HTMLInputElement>) => {
      const value = Number(event.target.value)

      setControls((current) => ({
        ...current,
        [key]: value,
      }))
    }

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#04060c] text-white">
      <div ref={containerRef} className="absolute inset-0" />

      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,214,139,0.18),transparent_42%),linear-gradient(180deg,rgba(2,5,14,0.05),rgba(2,5,14,0.45))]" />

      <aside className="absolute top-4 left-4 z-10 w-[22rem] rounded-[1.75rem] border border-white/12 bg-slate-950/35 p-5 shadow-2xl shadow-black/40 backdrop-blur-xl">
        <p className="text-[0.68rem] tracking-[0.35em] text-white/45 uppercase">
          Cloud lab.
        </p>

        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-white/95">
          Procedural cloud demo.
        </h1>

        <p className="mt-2 text-sm leading-6 text-white/70">
          This panel drives the live cloud march. drifting cloud cluster. and
          moving sun.
        </p>

        <div className="mt-5 space-y-4">
          <label className="block">
            <div className="mb-2 flex items-center justify-between text-sm text-white/75">
              <span>Cloud density.</span>
              <span className="text-white/45">
                {controls.cloudDensity.toFixed(2)}
              </span>
            </div>

            <input
              className="w-full accent-amber-300"
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={controls.cloudDensity}
              onChange={updateControl('cloudDensity')}
            />
          </label>

          <label className="block">
            <div className="mb-2 flex items-center justify-between text-sm text-white/75">
              <span>Demo motion.</span>
              <span className="text-white/45">
                {controls.demoMotion.toFixed(2)}
              </span>
            </div>

            <input
              className="w-full accent-emerald-300"
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={controls.demoMotion}
              onChange={updateControl('demoMotion')}
            />
          </label>

          <label className="block">
            <div className="mb-2 flex items-center justify-between text-sm text-white/75">
              <span>Sun horizontal.</span>
              <span className="text-white/45">
                {controls.sunHorizontal.toFixed(2)}
              </span>
            </div>

            <input
              className="w-full accent-sky-300"
              type="range"
              min="-1.2"
              max="1.2"
              step="0.01"
              value={controls.sunHorizontal}
              onChange={updateControl('sunHorizontal')}
            />
          </label>

          <label className="block">
            <div className="mb-2 flex items-center justify-between text-sm text-white/75">
              <span>Sun height.</span>
              <span className="text-white/45">
                {controls.sunHeight.toFixed(2)}
              </span>
            </div>

            <input
              className="w-full accent-orange-300"
              type="range"
              min="-0.15"
              max="1.1"
              step="0.01"
              value={controls.sunHeight}
              onChange={updateControl('sunHeight')}
            />
          </label>
        </div>

        <p className="mt-5 text-xs leading-5 text-white/45">
          Browser debug handle on `window.__cloudsDebug`.
        </p>
      </aside>
    </div>
  )
}
