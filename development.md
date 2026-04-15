# Development

## Stack

- Bun (runtime + package manager)
- Vite 8 (bundler)
- TypeScript 6 (strict mode)
- React 19
- Three.js 0.183 (WebGPU renderer + TSL)
- Tailwind CSS v4
- Vitest (testing)
- ESLint + Prettier (formatting)

## Commands

```bash
bun run dev       # Start dev server
bun run build     # Type check + build
bun tsc           # Type check only
bun lint          # ESLint
bun run format    # Prettier
bun run test      # Vitest (run once)
```

After every batch of work, run all four checks:

```bash
bun tsc && bun lint && bun run format && bun run test
```

## TDD Workflow

Tests first. See it fail. Implement. See it pass.

The cloud math (SDF, noise, phase functions, Beer's law) is pure math. We write TypeScript versions of each function and test them with vitest. The WGSL shader code mirrors the same logic exactly. This way we catch math bugs in fast unit tests instead of staring at broken cloud renders.

Test files live next to the code they test:

```
src/clouds/shaders/sdf.test.ts      # SDF primitive math
src/clouds/shaders/math.test.ts     # Phase functions, Beer's law, remap
```

## Project Structure

```
webgpu-clouds/
  plan.md                            # Full implementation plan
  webgpu-tips.md                     # TSL/WebGPU patterns and gotchas
  development.md                     # This file
  CLAUDE.md                          # Agent instructions
  src/
    main.tsx                         # React entry point
    App.tsx                          # Mounts CloudRenderer
    index.css                        # Tailwind import + fullscreen reset
    clouds/
      renderer.ts                    # Orchestrates all passes
      uniforms.ts                    # Shared uniforms (time, resolution, light)
      composite.ts                   # Fullscreen quad, sky, tonemapping
      compute/
        noise-generator.ts           # Perlin-Worley 3D texture (compute, once)
        sdf-generator.ts             # Cloud shape SDF field (compute, once)
        cloud-march.ts               # Per-frame ray march (compute)
      shaders/
        noise.wgsl.ts                # WGSL noise functions as template literal
        sdf.wgsl.ts                  # WGSL SDF functions as template literal
        march.wgsl.ts                # WGSL ray march + lighting
        sdf.test.ts                  # Tests for SDF math
        math.test.ts                 # Tests for lighting math
```

## Path Aliases

`@/` maps to `./src/`. Use it everywhere:

```ts
import { CloudRenderer } from '@/clouds/renderer'
```

## Code Style

- No semicolons
- Single quotes
- 2 space indent
- Trailing comma es5
- Booleans prefixed: `is`, `should`, `has`, `are`, `can`, `was`
- Arrays use `Array<T>` not `T[]`
- Max 800 lines per file

## WebGPU Notes

Heavy shader math (noise, SDF, ray march) uses `wgslFn` with raw WGSL strings. TSL handles glue code: uniforms, texture binding, dispatch. See `webgpu-tips.md` for patterns.

The reference GLSL implementation lives at `/Users/tigerabrodi/Desktop/simondev-clouds`. Read those shaders when porting logic.
