# Agent Instructions

## What This Project Is

A WebGPU volumetric cloud renderer using Three.js TSL (Three Shading Language). Rebuilt from a reference WebGL implementation at `/Users/tigerabrodi/Desktop/simondev-clouds`.

Read `plan.md` for the full architecture and implementation plan.
Read `webgpu-tips.md` for TSL/WebGPU patterns and gotchas.
Read `development.md` for project structure and code style.

## After Every Batch of Work

Run all four checks:

```bash
bun tsc && bun lint && bun run format && bun run test
```

Fix any failures before moving on.

## TDD

Tests first. Write the test. See it fail. Implement. See it pass. Zero mocking ever.

Pure math functions (SDF, phase functions, Beer's law, remap, noise utilities) get TypeScript implementations tested with vitest. The WGSL shader code mirrors the same logic.

## Code Style

- No semicolons, single quotes, trailing comma es5
- Use `@/` path alias for all imports
- Booleans prefixed: `is`, `should`, `has`, `are`, `can`, `was`
- Arrays: `Array<T>` not `T[]`
- Max 800 lines per file
- Do not start the dev server. The user runs it themselves.

## Shader Code

Use `wgslFn` with raw WGSL strings for heavy math (noise, SDF, ray march). Use TSL for glue: uniforms, texture creation, dispatch orchestration, composite material.

## Reference

The original GLSL shaders at `/Users/tigerabrodi/Desktop/simondev-clouds/shaders/` are the ground truth for the math. When porting a function, read the GLSL first, understand it, then write the WGSL equivalent.

Key reference files:
- `fragment-shader.glsl`: Ray march, lighting, phase functions
- `generator-shader.glsl`: Perlin-Worley noise generation
- `sdf-generator-shader.glsl`: Cloud shape SDF field
- `noise.glsl`: Hash functions, Perlin, FBM, voronoi
- `common.glsl`: SDF primitives, AABB intersection, tonemapping
